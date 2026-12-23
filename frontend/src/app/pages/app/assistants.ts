import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Assistant, AssistantsService, Category } from '../../core/assistants';
import { copyFor } from '../../core/assistant-copy';
import { I18n } from '../../core/i18n';
import { AssistantIcon } from '../../ui/assistant-icon';

type Filter = 'all' | Category;

@Component({
  selector: 'app-assistants',
  imports: [RouterLink, AssistantIcon],
  template: `
    <h1>{{ i18n.t('catalog.title') }}</h1>
    <p class="muted">{{ i18n.t('catalog.sub') }}</p>

    <div class="tools">
      <label class="search">
        <span class="sr-only">{{ i18n.t('catalog.search') }}</span>
        <input type="search" [placeholder]="i18n.t('catalog.search')" [value]="query()" (input)="query.set($any($event.target).value)" />
      </label>
      <div class="filters" role="group" [attr.aria-label]="i18n.t('catalog.filters')">
        @for (f of filters; track f) {
          <button type="button" [attr.aria-pressed]="filter() === f" (click)="filter.set(f)">{{ i18n.t('cat.' + f) }}</button>
        }
      </div>
    </div>

    @if (service.error()) {
      <div class="notice notice-error" role="alert">
        <p>{{ i18n.t('catalog.error') }}</p>
        <button type="button" class="btn btn-quiet retry" (click)="service.load(true)">{{ i18n.t('catalog.retry') }}</button>
      </div>
    } @else if (service.loading() && !service.items().length) {
      <p class="muted" role="status">{{ i18n.t('loading') }}</p>
    } @else if (!visible().length) {
      <p class="muted" role="status">{{ i18n.t('catalog.empty') }}</p>
    } @else {
      <ul class="grid">
        @for (a of visible(); track a.slug) {
          <li [class.feature]="a.slug === 'general' && filter() === 'all' && !query().trim()">
            <a class="card" [routerLink]="['/assistants', a.slug]" [style.--accent]="a.accent">
              <app-assistant-icon [slug]="a.slug" [accent]="a.accent" />
              <span class="body">
                <span class="name">{{ nameOf(a) }}</span>
                <span class="desc">{{ descOf(a) }}</span>
              </span>
              @if (a.status === 'soon') {
                <span class="badge">{{ i18n.t('status.soon') }}</span>
              }
            </a>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .tools { display: grid; gap: 0.9rem; margin: 1.5rem 0 1.75rem; }
    .search input {
      width: 100%; max-width: 26rem; font: inherit; color: var(--text); background: var(--surface);
      border: 1px solid var(--border); border-radius: var(--radius-m); padding: 0.6rem 0.9rem;
    }
    .search input:focus { outline: none; border-color: var(--violet); box-shadow: 0 0 0 3px color-mix(in srgb, var(--violet) 28%, transparent); }
    .filters { display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .filters button {
      font: inherit; font-size: 0.925rem; cursor: pointer; color: var(--text); background: none;
      border: 1px solid var(--border); border-radius: 999px; padding: 0.3rem 0.85rem;
    }
    .filters button:hover { border-color: var(--muted); }
    .filters button[aria-pressed='true'] { background: var(--text); color: var(--bg); border-color: var(--text); }

    .grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.9rem; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); }
    .grid li.feature { grid-column: 1 / -1; }
    .card {
      position: relative; display: flex; gap: 0.9rem; align-items: flex-start; height: 100%;
      padding: 1.1rem 1.15rem; color: inherit; text-decoration: none;
      background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
      transition: border-color 0.15s var(--ease), transform 0.15s var(--ease);
    }
    .card:hover { border-color: color-mix(in srgb, var(--accent) 70%, var(--border)); transform: translateY(-2px); }
    .body { display: grid; gap: 0.25rem; min-width: 0; }
    .name { font-family: var(--font-display); font-weight: 600; font-size: 1.1rem; letter-spacing: -0.01em; }
    .desc { color: var(--muted); font-size: 0.95rem; }
    .feature .card { padding: 1.5rem; align-items: center; }
    .feature .name { font-size: 1.45rem; }
    .feature .desc { font-size: 1.025rem; max-width: 52ch; }
    .badge {
      position: absolute; top: 0.9rem; right: 0.9rem; font-size: 0.8rem; color: var(--muted);
      border: 1px solid var(--border); border-radius: 999px; padding: 0.05rem 0.55rem;
    }
    .retry { margin-top: 0.6rem; }
    @media (prefers-reduced-motion: reduce) { .card:hover { transform: none; } }
  `,
})
export class Assistants {
  protected readonly i18n = inject(I18n);
  protected readonly service = inject(AssistantsService);

  protected readonly filters: Filter[] = ['all', 'general', 'create', 'knowledge', 'life'];
  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');

  protected readonly visible = computed(() => {
    const locale = this.i18n.locale();
    const q = this.query().trim().toLowerCase();
    return this.service.items().filter((a) => {
      if (this.filter() !== 'all' && a.category !== this.filter()) return false;
      if (!q) return true;
      const c = copyFor(locale, a.slug);
      return `${c?.name ?? a.name} ${c?.description ?? a.description}`.toLowerCase().includes(q);
    });
  });

  constructor() {
    void this.service.load();
  }

  protected nameOf(a: Assistant): string {
    return copyFor(this.i18n.locale(), a.slug)?.name ?? a.name;
  }
  protected descOf(a: Assistant): string {
    return copyFor(this.i18n.locale(), a.slug)?.description ?? a.description;
  }
}
