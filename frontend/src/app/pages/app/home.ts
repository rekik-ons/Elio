import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { copyFor } from '../../core/assistant-copy';
import { AssistantsService } from '../../core/assistants';
import { AuthService } from '../../core/auth';
import { I18n } from '../../core/i18n';
import { AssistantIcon } from '../../ui/assistant-icon';

const PINNED = ['general', 'writing', 'documents', 'research'];

@Component({
  selector: 'app-home',
  imports: [RouterLink, AssistantIcon],
  template: `
    <h1>{{ i18n.t('home.greeting', { name: name() }) }}</h1>

    <div class="field prompt">
      <label for="prompt">{{ i18n.t('home.prompt') }}</label>
      <textarea id="prompt" rows="3" [placeholder]="i18n.t('home.placeholder')" disabled></textarea>
      <p class="muted hint">{{ i18n.t('home.hint') }}</p>
    </div>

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
          <p class="empty">{{ i18n.t('home.resumeEmpty') }}</p>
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
    .hint { margin: 0.5rem 0 0; font-size: 0.9rem; }
    .cols { display: grid; gap: 2.5rem; }
    h2 { font-size: 1.1rem; }
    .list { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; }
    .list a {
      display: flex; gap: 0.85rem; align-items: center; padding: 0.7rem 0.4rem; color: inherit; text-decoration: none;
      border-bottom: 1px solid var(--border);
    }
    .list li:first-child a { border-top: 1px solid var(--border); }
    .list a:hover { background: color-mix(in srgb, var(--text) 4%, transparent); }
    .name { display: block; font-weight: 600; }
    .line { display: block; font-size: 0.9rem; }
    .more { font-size: 0.95rem; }
    .side { display: grid; gap: 2rem; align-content: start; }
    .empty { margin: 0; padding: 1rem; border: 1px dashed var(--border); border-radius: var(--radius-m); color: var(--muted); font-size: 0.95rem; }
    @media (min-width: 64rem) { .cols { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 3.5rem; } }
  `,
})
export class Home {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly assistants = inject(AssistantsService);

  protected readonly name = computed(() => {
    const u = this.auth.user();
    return u?.display_name || u?.email.split('@')[0] || '';
  });

  protected readonly pinned = computed(() =>
    PINNED.map((slug) => this.assistants.bySlug(slug)).filter((a) => a !== undefined),
  );

  constructor() {
    void this.assistants.load();
  }

  protected copyFor(slug: string) {
    return copyFor(this.i18n.locale(), slug);
  }
}
