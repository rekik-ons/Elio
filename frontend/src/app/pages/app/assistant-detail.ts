import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AssistantsService } from '../../core/assistants';
import { ChatService } from '../../core/chat';
import { errorKey } from '../../core/errors';
import { copyFor } from '../../core/assistant-copy';
import { I18n } from '../../core/i18n';
import { AssistantIcon } from '../../ui/assistant-icon';

@Component({
  selector: 'app-assistant-detail',
  imports: [RouterLink, AssistantIcon],
  template: `
    <a class="back" routerLink="/assistants">← {{ i18n.t('detail.back') }}</a>

    @if (assistant(); as a) {
      <header class="head">
        <app-assistant-icon [slug]="a.slug" [accent]="a.accent" [size]="4" />
        <div>
          <h1>{{ copy()?.name ?? a.name }}</h1>
          <p class="muted lead">{{ copy()?.description ?? a.description }}</p>
        </div>
      </header>

      <button type="button" class="btn btn-primary" [disabled]="a.status !== 'available' || launching()" (click)="launch(a.slug)">
        {{ a.status === 'available' ? i18n.t('detail.launch') : i18n.t('detail.launchSoon') }}
      </button>
      @if (error()) { <p class="field-error" role="alert">{{ i18n.t(error()!) }}</p> }

      @if (copy(); as c) {
        <section>
          <h2>{{ i18n.t('detail.caps') }}</h2>
          <ul class="caps">
            @for (cap of c.capabilities; track cap) { <li>{{ cap }}</li> }
          </ul>
        </section>
        <section>
          <h2>{{ i18n.t('detail.examples') }}</h2>
          <ul class="examples">
            @for (ex of c.examples; track ex) { <li>{{ ex }}</li> }
          </ul>
        </section>
      }
    } @else if (service.loading()) {
      <p class="muted" role="status">{{ i18n.t('loading') }}</p>
    } @else {
      <p role="alert">{{ i18n.t('detail.notFound') }}</p>
    }
  `,
  styles: `
    .back { display: inline-block; margin-bottom: 1.5rem; font-size: 0.95rem; }
    .head { display: flex; gap: 1.25rem; align-items: center; margin-bottom: 1.5rem; }
    .head h1 { margin-bottom: 0.3rem; }
    .lead { margin: 0; font-size: 1.05rem; }
    section { margin-top: 2.25rem; }
    .caps { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.4rem; max-width: 56ch; }
    .examples { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; max-width: 44rem; }
    .examples li {
      padding: 0.75rem 1rem; background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--radius-m); font-style: italic;
    }
  `,
})
export class AssistantDetail {
  protected readonly i18n = inject(I18n);
  protected readonly service = inject(AssistantsService);
  private readonly chat = inject(ChatService);
  private readonly router = inject(Router);
  private readonly slug = inject(ActivatedRoute).snapshot.paramMap.get('slug') ?? '';
  protected readonly launching = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly assistant = computed(() => this.service.items().find((a) => a.slug === this.slug));
  protected readonly copy = computed(() => copyFor(this.i18n.locale(), this.slug));

  constructor() {
    void this.service.load();
  }

  protected async launch(slug: string): Promise<void> {
    this.launching.set(true);
    this.error.set(null);
    try {
      const conv = await this.chat.create(slug);
      await this.router.navigate(['/chat', conv.id]);
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.launching.set(false);
    }
  }
}
