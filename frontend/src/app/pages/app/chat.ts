import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { copyFor } from '../../core/assistant-copy';
import { AssistantsService } from '../../core/assistants';
import { ChatError, ChatMessage, ChatService } from '../../core/chat';
import { errorKey } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { AuthService } from '../../core/auth';
import { AssistantIcon } from '../../ui/assistant-icon';

@Component({
  selector: 'app-chat',
  imports: [RouterLink, AssistantIcon],
  template: `
    <div class="chat">
      <header class="head">
        <a routerLink="/">← {{ i18n.t('nav.home') }}</a>
        @if (assistant(); as a) {
          <span class="who"><app-assistant-icon [slug]="a.slug" [accent]="a.accent" [size]="1.6" /> {{ assistantName() }}</span>
        }
      </header>
      <h1 class="title">{{ title() || i18n.t('chat.new') }}</h1>

      @if (loadError()) {
        <div class="notice notice-error" role="alert"><p>{{ i18n.t(loadError()!) }}</p></div>
      } @else {
        <ol class="messages" [attr.aria-label]="i18n.t('chat.messages')" [attr.aria-busy]="streaming()">
          @for (m of messages(); track $index) {
            <li class="msg" [class.user]="m.role === 'user'">
              @if (m.role === 'user') {
                <div class="bubble">{{ m.content }}</div>
              } @else {
                <div class="reply">
                  <div class="text">{{ m.content }}@if (m.status === 'streaming') {<span class="caret" aria-hidden="true"></span>}</div>
                  @if (m.status === 'cancelled') { <p class="flag">{{ i18n.t('chat.cancelled') }}</p> }
                  @if (m.status === 'error') { <p class="flag">{{ i18n.t('chat.failed') }}</p> }
                  @if (m.status !== 'streaming' && m.content) {
                    <button type="button" class="copy" (click)="copy(m, $index)">
                      {{ copiedIndex() === $index ? i18n.t('chat.copied') : i18n.t('chat.copy') }}
                    </button>
                  }
                </div>
              }
            </li>
          } @empty {
            @if (!loading()) { <p class="muted">{{ i18n.t('chat.empty') }}</p> }
          }
        </ol>

        @if (error()) {
          <div class="notice notice-error" role="alert"><p>{{ i18n.t(error()!) }}</p></div>
        }
        <p class="sr-only" role="status">{{ streaming() ? i18n.t('chat.thinking') : '' }}</p>

        <form class="composer" (submit)="$event.preventDefault(); send()">
          <label class="sr-only" for="msg">{{ i18n.t('chat.placeholder') }}</label>
          <textarea
            #box id="msg" rows="2" [placeholder]="i18n.t('chat.placeholder')" [value]="draft()"
            (input)="draft.set($any($event.target).value)" (keydown)="onKey($event)" [disabled]="loading()"
          ></textarea>
          @if (streaming()) {
            <button type="button" class="btn btn-quiet" (click)="stop()">{{ i18n.t('chat.stop') }}</button>
          } @else {
            <button type="submit" class="btn btn-primary" [disabled]="!draft().trim() || loading()">{{ i18n.t('chat.send') }}</button>
          }
        </form>
        <p class="muted hint">{{ i18n.t('chat.hint') }}</p>
      }
    </div>
  `,
  styles: `
    .chat { max-width: 46rem; }
    .head { display: flex; justify-content: space-between; align-items: center; font-size: 0.95rem; margin-bottom: 0.75rem; }
    .who { display: inline-flex; align-items: center; gap: 0.5rem; color: var(--muted); }
    .title { font-size: 1.5rem; margin-bottom: 1.5rem; }
    .messages { list-style: none; margin: 0 0 1.5rem; padding: 0; display: grid; gap: 1.5rem; }
    .msg.user { display: flex; justify-content: flex-end; }
    .bubble {
      max-width: 85%; white-space: pre-wrap; overflow-wrap: anywhere; padding: 0.7rem 1rem;
      background: color-mix(in srgb, var(--violet) 14%, var(--surface)); border: 1px solid var(--border);
      border-radius: 16px 16px 4px 16px;
    }
    .reply { max-width: 100%; }
    .text { white-space: pre-wrap; overflow-wrap: anywhere; }
    .caret { display: inline-block; width: 0.55em; height: 1em; margin-left: 2px; vertical-align: text-bottom; background: var(--turquoise); animation: blink 1s steps(2) infinite; }
    @keyframes blink { 50% { opacity: 0; } }
    .flag { color: var(--muted); font-size: 0.875rem; margin: 0.4rem 0 0; }
    .copy { background: none; border: 0; padding: 0.2rem 0; margin-top: 0.3rem; font: inherit; font-size: 0.85rem; color: var(--muted); cursor: pointer; }
    .copy:hover { color: var(--text); text-decoration: underline; }
    .composer {
      position: sticky; bottom: 0; display: flex; gap: 0.6rem; align-items: flex-end;
      padding: 0.9rem 0 0.4rem; background: linear-gradient(to top, var(--bg) 82%, transparent);
    }
    .composer textarea {
      flex: 1; resize: none; font: inherit; color: var(--text); background: var(--surface);
      border: 1px solid var(--border); border-radius: var(--radius-m); padding: 0.7rem 0.85rem; max-height: 12rem;
    }
    .composer textarea:focus { outline: none; border-color: var(--violet); box-shadow: 0 0 0 3px color-mix(in srgb, var(--violet) 28%, transparent); }
    .hint { font-size: 0.8rem; margin: 0.2rem 0 0; }
  `,
})
export class Chat {
  protected readonly i18n = inject(I18n);
  private readonly chat = inject(ChatService);
  private readonly auth = inject(AuthService);
  private readonly assistants = inject(AssistantsService);
  private readonly router = inject(Router);
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly title = signal('');
  protected readonly slug = signal('general');
  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly draft = signal('');
  protected readonly loading = signal(true);
  protected readonly streaming = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly copiedIndex = signal<number | null>(null);

  protected readonly assistant = () => this.assistants.bySlug(this.slug());
  protected readonly assistantName = () => copyFor(this.i18n.locale(), this.slug())?.name ?? this.assistant()?.name ?? '';

  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');
  private abort: AbortController | null = null;

  constructor() {
    // Message saisi sur l'accueil, transmis lors de la navigation
    const first = (this.router.getCurrentNavigation()?.extras.state?.['first'] as string | undefined) ?? '';
    inject(DestroyRef).onDestroy(() => this.abort?.abort());
    void this.assistants.load();
    void this.init(first);
  }

  private async init(first: string): Promise<void> {
    try {
      const conv = await this.chat.get(this.id);
      this.title.set(conv.title);
      this.slug.set(conv.assistant_slug);
      this.messages.set(conv.messages);
    } catch (e) {
      this.loadError.set(errorKey(e) === 'err.generic' ? 'chat.loadError' : errorKey(e));
      return;
    } finally {
      this.loading.set(false);
    }
    if (first && !this.messages().length) await this.send(first);
    else this.box()?.nativeElement.focus();
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      void this.send();
    }
  }

  protected async send(text = this.draft()): Promise<void> {
    const content = text.trim();
    if (!content || this.streaming()) return;
    this.error.set(null);
    this.draft.set('');
    this.messages.update((l) => [...l, { role: 'user', content, status: 'complete' }, { role: 'assistant', content: '', status: 'streaming' }]);
    this.streaming.set(true);
    this.scrollDown(true);
    this.abort = new AbortController();

    try {
      await this.chat.send(this.id, content, this.abort.signal, (delta) => {
        const stick = this.nearBottom();
        this.patchLast((m) => ({ ...m, content: m.content + delta }));
        this.scrollDown(stick);
      });
      this.patchLast((m) => ({ ...m, status: 'complete' }));
    } catch (e) {
      if (this.abort.signal.aborted) {
        this.finishLast('cancelled'); // le serveur garde le texte déjà reçu
      } else {
        this.finishLast('error');
        this.error.set(e instanceof ChatError ? e.key : 'err.generic');
        if (e instanceof ChatError && e.key === 'err.session') {
          this.auth.clear();
          await this.router.navigateByUrl('/login');
        }
        this.draft.set(content); // le message n'est pas perdu : on le remet dans la zone de saisie
      }
    } finally {
      this.streaming.set(false);
      this.abort = null;
      void this.refreshTitle();
    }
  }

  protected stop(): void {
    this.abort?.abort();
  }

  protected async copy(m: ChatMessage, index: number): Promise<void> {
    try {
      await navigator.clipboard.writeText(m.content);
      this.copiedIndex.set(index);
      setTimeout(() => this.copiedIndex.set(null), 1500);
    } catch { /* presse-papiers indisponible */ }
  }

  private patchLast(fn: (m: ChatMessage) => ChatMessage): void {
    this.messages.update((l) => (l.length ? [...l.slice(0, -1), fn(l[l.length - 1])] : l));
  }

  /** Termine le message en cours ; s'il est vide, le retire. */
  private finishLast(status: 'cancelled' | 'error'): void {
    this.messages.update((l) => {
      const last = l[l.length - 1];
      if (!last || last.role !== 'assistant') return l;
      return last.content ? [...l.slice(0, -1), { ...last, status }] : l.slice(0, -1);
    });
  }

  private async refreshTitle(): Promise<void> {
    if (this.title()) return;
    try {
      this.title.set((await this.chat.get(this.id)).title);
    } catch { /* le titre se mettra à jour au prochain chargement */ }
  }

  private nearBottom(): boolean {
    return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
  }

  private scrollDown(stick: boolean): void {
    if (!stick) return;
    setTimeout(() => window.scrollTo({ top: document.documentElement.scrollHeight }));
  }
}
