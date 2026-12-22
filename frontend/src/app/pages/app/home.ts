import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { copyFor } from '../../core/assistant-copy';
import { AssistantsService } from '../../core/assistants';
import { AuthService } from '../../core/auth';
import { ChatService, Conversation } from '../../core/chat';
import { errorKey } from '../../core/errors';
import { formatWhen } from '../../core/format';
import { I18n } from '../../core/i18n';
import { AssistantIcon } from '../../ui/assistant-icon';

const PINNED = ['general', 'writing', 'documents', 'research'];

@Component({
  selector: 'app-home',
  imports: [RouterLink, AssistantIcon],
  template: `
    <h1>{{ i18n.t('home.greeting', { name: name() }) }}</h1>

    <form class="field prompt" (submit)="$event.preventDefault(); start()">
      <label for="prompt">{{ i18n.t('home.prompt') }}</label>
      <textarea
        id="prompt" rows="3" [placeholder]="i18n.t('home.placeholder')" [value]="text()"
        (input)="text.set($any($event.target).value)" (keydown)="onKey($event)"
      ></textarea>
      @if (error()) { <p class="field-error" role="alert">{{ i18n.t(error()!) }}</p> }
      <div class="actions">
        <button type="submit" class="btn btn-primary" [disabled]="!text().trim() || starting()">{{ i18n.t('home.send') }}</button>
        <span class="muted hint">{{ i18n.t('chat.hint') }}</span>
      </div>
    </form>

    <div class="cols">
      <section>
        <h2>{{ i18n.t('home.assistants') }}</h2>
        <ul class="list">
          @for (a of pinned(); track a.slug) {
            <li>
              <a [routerLink]="['/assistants', a.slug]">
                <app-assistant-icon [slug]="a.slug" [accent]="a.accent" [size]="2.4" />
                <span>
                  <span class="name">{{ copyFor(a.slug)?.name ?? a.name }}</span>
                  <span class="muted line">{{ copyFor(a.slug)?.description ?? a.description }}</span>
                </span>
              </a>
            </li>
          }
        </ul>
        <a class="more" routerLink="/assistants">{{ i18n.t('home.all') }} →</a>
      </section>

      <div class="side">
        <section>
          <h2>{{ i18n.t('home.resume') }}</h2>
          @if (recent().length) {
            <ul class="recent">
              @for (c of recent(); track c.id) {
                <li>
                  <a [routerLink]="['/chat', c.id]">
                    <span class="rtitle">{{ c.title || i18n.t('chat.new') }}</span>
                    <span class="muted when">{{ when(c) }}</span>
                  </a>
                </li>
              }
            </ul>
          } @else {
            <p class="empty">{{ i18n.t('home.resumeEmpty') }}</p>
          }
        </section>
        <section>
          <h2>{{ i18n.t('home.space') }}</h2>
          <p class="empty">{{ i18n.t('home.spaceEmpty') }}</p>
        </section>
      </div>
    </div>
  `,
  styles: `
    .prompt { max-width: 46rem; margin: 2rem 0 2.5rem; }
    .prompt label { font-family: var(--font-display); font-size: 1.25rem; font-weight: 600; margin-bottom: 0.6rem; }
    .prompt textarea { resize: none; }
    .actions { display: flex; align-items: center; gap: 1rem; margin-top: 0.7rem; flex-wrap: wrap; }
    .hint { font-size: 0.85rem; }
    .cols { display: grid; gap: 2.5rem; }
    h2 { font-size: 1.1rem; }
    .list, .recent { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; }
    .list a {
      display: flex; gap: 0.85rem; align-items: center; padding: 0.7rem 0.4rem; color: inherit; text-decoration: none;
      border-bottom: 1px solid var(--border);
    }
    .list li:first-child a { border-top: 1px solid var(--border); }
    .list a:hover, .recent a:hover { background: color-mix(in srgb, var(--text) 4%, transparent); }
    .name { display: block; font-weight: 600; }
    .line { display: block; font-size: 0.9rem; }
    .more { font-size: 0.95rem; }
    .side { display: grid; gap: 2rem; align-content: start; }
    .recent a { display: flex; justify-content: space-between; gap: 1rem; padding: 0.6rem 0.4rem; color: inherit; text-decoration: none; border-bottom: 1px solid var(--border); }
    .rtitle { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .when { flex: none; font-size: 0.85rem; }
    .empty { margin: 0; padding: 1rem; border: 1px dashed var(--border); border-radius: var(--radius-m); color: var(--muted); font-size: 0.95rem; }
    @media (min-width: 64rem) { .cols { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 3.5rem; } }
  `,
})
export class Home {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly assistants = inject(AssistantsService);
  private readonly chat = inject(ChatService);
  private readonly router = inject(Router);

  protected readonly text = signal('');
  protected readonly starting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly recent = signal<Conversation[]>([]);

  protected readonly name = computed(() => {
    const u = this.auth.user();
    return u?.display_name || u?.email.split('@')[0] || '';
  });

  protected readonly pinned = computed(() =>
    PINNED.map((slug) => this.assistants.bySlug(slug)).filter((a) => a !== undefined),
  );

  constructor() {
    void this.assistants.load();
    this.chat.list({ limit: 5 }).then((c) => this.recent.set(c)).catch(() => this.recent.set([]));
  }

  protected copyFor(slug: string) {
    return copyFor(this.i18n.locale(), slug);
  }

  protected when(c: Conversation): string {
    return formatWhen(c.updated_at, this.i18n.locale());
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      void this.start();
    }
  }

  /** Crée une conversation avec l'assistant général puis ouvre le chat avec ce premier message. */
  protected async start(): Promise<void> {
    const first = this.text().trim();
    if (!first || this.starting()) return;
    this.starting.set(true);
    this.error.set(null);
    try {
      const conv = await this.chat.create('general');
      await this.router.navigate(['/chat', conv.id], { state: { first } });
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.starting.set(false);
    }
  }
}
