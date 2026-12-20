import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API, AuthService } from './auth';

export interface Conversation {
  id: string;
  assistant_slug: string;
  title: string;
  status: 'active' | 'archived';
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

export interface ChatEvent {
  type: 'start' | 'delta' | 'done' | 'error';
  text?: string;
  code?: string;
  message_id?: string | null;
}

/** Erreur de chat portant une clé de traduction. */
export class ChatError extends Error {
  constructor(readonly key: string) {
    super(key);
  }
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
    case 409: return 'err.archived';
    case 429: return 'err.rate';
    case 503: return 'err.ai.unconfigured';
    default: return 'err.generic';
  }
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  list(limit = 50, status: 'active' | 'archived' | 'all' = 'active'): Promise<Conversation[]> {
    return firstValueFrom(
      this.http.get<Conversation[]>(`${API}/conversations`, { params: { limit, status } }),
    );
  }

  create(assistantSlug = 'general'): Promise<Conversation> {
    return firstValueFrom(
      this.http.post<Conversation>(`${API}/conversations`, { assistant_slug: assistantSlug }),
    );
  }

  get(id: string): Promise<ConversationDetail> {
    return firstValueFrom(this.http.get<ConversationDetail>(`${API}/conversations/${id}`));
  }

  /**
   * Envoie un message et lit la réponse en flux.
   * `signal` permet d'annuler : le serveur conserve le texte déjà reçu.
   */
  async send(id: string, content: string, signal: AbortSignal, onDelta: (text: string) => void): Promise<void> {
    let res: Response;
    try {
      res = await fetch(`${API}/conversations/${id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.auth.token() ?? ''}` },
        body: JSON.stringify({ content }),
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
          if (ev.type === 'delta' && ev.text) onDelta(ev.text);
          else if (ev.type === 'error') throw new ChatError(aiErrorKey(ev.code));
          else if (ev.type === 'done') return;
        }
      }
    } catch (e) {
      if (e instanceof ChatError || signal.aborted) throw e;
      throw new ChatError('err.network'); // connexion coupée en cours de route
    }
  }
}
