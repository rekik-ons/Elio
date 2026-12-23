import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API, AuthService } from './auth';

export interface Conversation {
  id: string;
  assistant_slug: string;
  title: string;
  status: 'active' | 'archived';
  pinned: boolean;
  preview: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'complete' | 'cancelled' | 'error' | 'streaming';
}

export interface ConversationDetail extends Conversation {
  messages: ChatMessage[];
}

export interface Usage {
  plan: 'free' | 'premium';
  messages_today: number;
  messages_limit: number;
  tokens_today: number;
  tokens_limit: number;
  warning: boolean;
  exceeded: boolean;
  resets_at: string;
}

export interface Suggestion {
  assistant_slug: string;
  confidence: number;
  available: boolean;
}

export interface ChatEvent {
  type: 'start' | 'delta' | 'suggestion' | 'done' | 'error';
  text?: string;
  code?: string;
  message_id?: string | null;
  usage?: Usage;
  assistant_slug?: string;
  confidence?: number;
  available?: boolean;
}

export interface StreamHandlers {
  /** Le serveur a enregistré le message : il ne sera pas perdu même en cas d'erreur. */
  start?: () => void;
  delta: (text: string) => void;
  suggestion?: (s: Suggestion) => void;
  done?: (usage: Usage | undefined) => void;
}

/** Erreur de chat portant une clé de traduction. */
export class ChatError extends Error {
  constructor(readonly key: string) {
    super(key);
  }
}

/** Part de la limite la plus avancée (0 à 1 ou plus). */
export function usageRatio(u: Usage): number {
  return Math.max(u.messages_today / u.messages_limit, u.tokens_today / u.tokens_limit);
}

/** Découpe un tampon de flux SSE en évènements complets ; `rest` est la fin non terminée. */
export function parseSse(buffer: string): { events: ChatEvent[]; rest: string } {
  const events: ChatEvent[] = [];
  let rest = buffer;
  let i: number;
  while ((i = rest.indexOf('\n\n')) !== -1) {
    const block = rest.slice(0, i);
    rest = rest.slice(i + 2);
    for (const line of block.split('\n')) {
      if (!line.startsWith('data: ')) continue;
      try {
        events.push(JSON.parse(line.slice(6)) as ChatEvent);
      } catch { /* évènement illisible : ignoré */ }
    }
  }
  return { events, rest };
}

const AI_ERRORS = ['timeout', 'rate_limited', 'auth'];

export function aiErrorKey(code: string | undefined): string {
  return code && AI_ERRORS.includes(code) ? `err.ai.${code}` : 'err.ai.generic';
}

function httpErrorKey(status: number): string {
  switch (status) {
    case 401: return 'err.session';
    case 404: return 'chat.loadError';
    case 409: return 'err.archived';
    case 429: return 'err.quota';
    case 503: return 'err.ai.unconfigured';
    default: return 'err.generic';
  }
}

export interface ListOptions {
  limit?: number;
  status?: 'active' | 'archived' | 'all';
  q?: string;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  list(opts: ListOptions = {}): Promise<Conversation[]> {
    const params: Record<string, string | number> = { limit: opts.limit ?? 50, status: opts.status ?? 'active' };
    if (opts.q?.trim()) params['q'] = opts.q.trim();
    return firstValueFrom(this.http.get<Conversation[]>(`${API}/conversations`, { params }));
  }

  create(assistantSlug = 'general'): Promise<Conversation> {
    return firstValueFrom(this.http.post<Conversation>(`${API}/conversations`, { assistant_slug: assistantSlug }));
  }

  get(id: string): Promise<ConversationDetail> {
    return firstValueFrom(this.http.get<ConversationDetail>(`${API}/conversations/${id}`));
  }

  update(id: string, patch: Partial<Pick<Conversation, 'title' | 'status' | 'pinned'>>): Promise<Conversation> {
    return firstValueFrom(this.http.patch<Conversation>(`${API}/conversations/${id}`, patch));
  }

  remove(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${API}/conversations/${id}`));
  }

  exportMarkdown(id: string): Promise<Blob> {
    return firstValueFrom(this.http.get(`${API}/conversations/${id}/export`, { responseType: 'blob' }));
  }

  usage(): Promise<Usage> {
    return firstValueFrom(this.http.get<Usage>(`${API}/usage/summary`));
  }

  /** Envoie un message et lit la réponse en flux. `signal` permet d'annuler : le serveur garde le texte déjà reçu. */
  send(id: string, content: string, signal: AbortSignal, handlers: StreamHandlers): Promise<void> {
    return this.stream(`${API}/conversations/${id}/messages`, { content }, signal, handlers);
  }

  /** Régénère la dernière réponse (sert aussi de « réessayer » après un échec). */
  regenerate(id: string, signal: AbortSignal, handlers: StreamHandlers): Promise<void> {
    return this.stream(`${API}/conversations/${id}/regenerate`, null, signal, handlers);
  }

  private async stream(url: string, body: unknown, signal: AbortSignal, h: StreamHandlers): Promise<void> {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.auth.token() ?? ''}` },
        body: body === null ? undefined : JSON.stringify(body),
        signal,
      });
    } catch (e) {
      if (signal.aborted) throw e;
      throw new ChatError('err.network');
    }
    if (!res.ok || !res.body) throw new ChatError(httpErrorKey(res.ok ? 0 : res.status));

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSse(buffer);
        buffer = parsed.rest;
        for (const ev of parsed.events) {
          if (ev.type === 'start') h.start?.();
          else if (ev.type === 'delta' && ev.text) h.delta(ev.text);
          else if (ev.type === 'suggestion' && ev.assistant_slug) {
            h.suggestion?.({ assistant_slug: ev.assistant_slug, confidence: ev.confidence ?? 0, available: !!ev.available });
          } else if (ev.type === 'error') throw new ChatError(aiErrorKey(ev.code));
          else if (ev.type === 'done') {
            h.done?.(ev.usage);
            return;
          }
        }
      }
    } catch (e) {
      if (e instanceof ChatError || signal.aborted) throw e;
      throw new ChatError('err.network'); // connexion coupée en cours de route
    }
  }
}
