import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';

import { AuthService } from './auth';
import { ChatError, ChatService, Usage, aiErrorKey, parseSse, usageRatio } from './chat';
import { formatWhen } from './format';

const ev = (o: object) => `data: ${JSON.stringify(o)}\n\n`;

function streamOf(...chunks: string[]): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      chunks.forEach((x) => c.enqueue(enc.encode(x)));
      c.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

describe('parseSse', () => {
  it('lit plusieurs évènements et garde la fin incomplète', () => {
    const { events, rest } = parseSse(ev({ type: 'start' }) + ev({ type: 'delta', text: 'a' }) + 'data: {"type":"del');
    expect(events.map((e) => e.type)).toEqual(['start', 'delta']);
    expect(rest).toBe('data: {"type":"del');
  });

  it('reconstitue un évènement coupé en deux morceaux', () => {
    const first = parseSse('data: {"type":"delta","te');
    expect(first.events).toEqual([]);
    const second = parseSse(first.rest + 'xt":"é"}\n\n');
    expect(second.events[0].text).toBe('é');
  });

  it('ignore les lignes illisibles', () => {
    expect(parseSse('data: pas du json\n\n' + ev({ type: 'done' })).events.map((e) => e.type)).toEqual(['done']);
  });
});

describe('aiErrorKey', () => {
  it('associe les codes connus et retombe sur un message générique', () => {
    expect(aiErrorKey('timeout')).toBe('err.ai.timeout');
    expect(aiErrorKey('rate_limited')).toBe('err.ai.rate_limited');
    expect(aiErrorKey('provider_error')).toBe('err.ai.generic');
    expect(aiErrorKey(undefined)).toBe('err.ai.generic');
  });
});

describe('ChatService.send', () => {
  let chat: ChatService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(AuthService).token.set('tok');
    chat = TestBed.inject(ChatService);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('transmet chaque morceau, avec le jeton, même découpé en plein milieu', async () => {
    const whole = ev({ type: 'start' }) + ev({ type: 'delta', text: 'Bon' }) + ev({ type: 'delta', text: 'jour' }) + ev({ type: 'done', message_id: 'm' });
    const cut = 25;
    const fetchMock = vi.fn().mockResolvedValue(streamOf(whole.slice(0, cut), whole.slice(cut)));
    vi.stubGlobal('fetch', fetchMock);

    const got: string[] = [];
    await chat.send('c1', 'salut', new AbortController().signal, { delta: (t) => got.push(t) });

    expect(got.join('')).toBe('Bonjour');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/conversations/c1/messages');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({ content: 'salut' });
  });

  it('lève une erreur traduisible quand le fournisseur échoue', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streamOf(ev({ type: 'start' }), ev({ type: 'error', code: 'timeout' }))));
    await expect(chat.send('c1', 'x', new AbortController().signal, { delta: () => {} })).rejects.toMatchObject({ key: 'err.ai.timeout' });
  });

  it('traduit les statuts HTTP', async () => {
    const cases: [number, string][] = [[401, 'err.session'], [409, 'err.archived'], [429, 'err.quota'], [503, 'err.ai.unconfigured'], [500, 'err.generic']];
    for (const [status, key] of cases) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status })));
      await expect(chat.send('c', 'x', new AbortController().signal, { delta: () => {} })).rejects.toMatchObject({ key });
    }
  });

  it('signale une erreur réseau', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const err = await chat.send('c', 'x', new AbortController().signal, { delta: () => {} }).catch((e) => e);
    expect(err).toBeInstanceOf(ChatError);
    expect(err.key).toBe('err.network');
  });

  it('laisse passer l’annulation sans la transformer en erreur réseau', async () => {
    const ctrl = new AbortController();
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => {
      ctrl.abort();
      return Promise.reject(new DOMException('aborted', 'AbortError'));
    }));
    const err = await chat.send('c', 'x', ctrl.signal, { delta: () => {} }).catch((e) => e);
    expect(err).not.toBeInstanceOf(ChatError);
    expect(err.name).toBe('AbortError');
  });
});

describe('formatWhen', () => {
  it('affiche l’heure aujourd’hui et la date sinon', () => {
    const now = new Date('2026-12-20T15:00:00Z');
    expect(formatWhen('2026-12-20T09:30:00Z', 'fr', now)).toMatch(/\d{2}:\d{2}/);
    expect(formatWhen('2026-12-01T09:30:00Z', 'fr', now)).toMatch(/1/);
    expect(formatWhen('nope', 'fr', now)).toBe('');
  });
});

describe('ChatService : régénération, suggestion et historique', () => {
  let chat: ChatService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(AuthService).token.set('tok');
    chat = TestBed.inject(ChatService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('appelle la route de régénération sans corps, et signale que le message est enregistré', async () => {
    const fetchMock = vi.fn().mockResolvedValue(streamOf(ev({ type: 'start' }), ev({ type: 'delta', text: 'ok' }), ev({ type: 'done', message_id: 'm' })));
    vi.stubGlobal('fetch', fetchMock);
    const calls: string[] = [];
    await chat.regenerate('c9', new AbortController().signal, { start: () => calls.push('start'), delta: (t) => calls.push(t), done: () => calls.push('done') });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/conversations/c9/regenerate');
    expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
    expect(calls).toEqual(['start', 'ok', 'done']);
  });

  it('transmet la suggestion d’assistant et la consommation', async () => {
    const usage = { plan: 'free', messages_today: 4, messages_limit: 50, tokens_today: 10, tokens_limit: 100, warning: false, exceeded: false, resets_at: 'x' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streamOf(
      ev({ type: 'start' }),
      ev({ type: 'suggestion', assistant_slug: 'writing', confidence: 0.85, available: false }),
      ev({ type: 'done', message_id: null, usage }),
    )));
    let suggestion: unknown;
    let got: Usage | undefined;
    await chat.send('c', 'x', new AbortController().signal, { delta: () => {}, suggestion: (s) => (suggestion = s), done: (u) => (got = u) });
    expect(suggestion).toEqual({ assistant_slug: 'writing', confidence: 0.85, available: false });
    expect(got?.messages_today).toBe(4);
  });

  it('un refus avant enregistrement n’appelle jamais start', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 429 })));
    let started = false;
    await expect(chat.send('c', 'x', new AbortController().signal, { start: () => (started = true), delta: () => {} })).rejects.toMatchObject({ key: 'err.quota' });
    expect(started).toBe(false);
  });

  it('liste avec recherche et statut, en ignorant une recherche vide', async () => {
    const p = chat.list({ status: 'archived', q: '  voyage ' });
    const req = http.expectOne((r) => r.url === '/api/v1/conversations');
    expect(req.request.params.get('q')).toBe('voyage');
    expect(req.request.params.get('status')).toBe('archived');
    req.flush([]);
    await p;

    const p2 = chat.list({ q: '   ' });
    const req2 = http.expectOne((r) => r.url === '/api/v1/conversations');
    expect(req2.request.params.has('q')).toBe(false);
    expect(req2.request.params.get('status')).toBe('active');
    req2.flush([]);
    await p2;
  });

  it('modifie, exporte et supprime via les bonnes routes', async () => {
    const u = chat.update('c1', { pinned: true });
    const patch = http.expectOne('/api/v1/conversations/c1');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ pinned: true });
    patch.flush({});
    await u;

    const e = chat.exportMarkdown('c1');
    const exp = http.expectOne('/api/v1/conversations/c1/export');
    expect(exp.request.responseType).toBe('blob');
    exp.flush(new Blob(['# x']));
    expect((await e).size).toBeGreaterThan(0);

    const d = chat.remove('c1');
    const del = http.expectOne('/api/v1/conversations/c1');
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
    await d;
  });
});

describe('usageRatio', () => {
  const base: Usage = { plan: 'free', messages_today: 0, messages_limit: 50, tokens_today: 0, tokens_limit: 100_000, warning: false, exceeded: false, resets_at: '' };
  it('retient la limite la plus avancée', () => {
    expect(usageRatio({ ...base, messages_today: 10 })).toBeCloseTo(0.2);
    expect(usageRatio({ ...base, messages_today: 10, tokens_today: 90_000 })).toBeCloseTo(0.9);
  });
});
