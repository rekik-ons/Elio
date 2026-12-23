import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { copyFor } from '../../core/assistant-copy';
import { AssistantsService } from '../../core/assistants';
import { ChatService, Conversation } from '../../core/chat';
import { formatWhen } from '../../core/format';
import { I18n } from '../../core/i18n';
import { AssistantIcon } from '../../ui/assistant-icon';

type Tab = 'active' | 'archived';

@Component({
  selector: 'app-history',
  imports: [RouterLink, AssistantIcon],
  template: `
    <h1>{{ i18n.t('history.title') }}</h1>
    <p class="muted">{{ i18n.t('history.sub') }}</p>

    <div class="tools">
      <label class="search">
        <span class="sr-only">{{ i18n.t('history.search') }}</span>
        <input type="search" [placeholder]="i18n.t('history.search')" [value]="query()" (input)="onQuery($any($event.target).value)" />
      </label>
      <div class="tabs" role="group" [attr.aria-label]="i18n.t('history.tabs')">
        <button type="button" [attr.aria-pressed]="tab() === 'active'" (click)="setTab('active')">{{ i18n.t('history.tabActive') }}</button>
        <button type="button" [attr.aria-pressed]="tab() === 'archived'" (click)="setTab('archived')">{{ i18n.t('history.tabArchived') }}</button>
      </div>
    </div>

    @if (actionError()) {
      <div class="notice notice-error" role="alert"><p>{{ i18n.t('history.actionError') }}</p></div>
    }

    @if (loadError()) {
      <div class="notice notice-error" role="alert"><p>{{ i18n.t('history.loadError') }}</p></div>
    } @else if (loading() && !items().length) {
      <p class="muted" role="status">{{ i18n.t('loading') }}</p>
    } @else if (!items().length) {
      <p class="muted" role="status">{{ query().trim() ? i18n.t('history.noMatch') : tab() === 'active' ? i18n.t('history.empty') : i18n.t('history.emptyArchived') }}</p>
    } @else {
      <ul class="list">
        @for (c of items(); track c.id) {
          <li class="row">
            @if (editingId() === c.id) {
              <form class="edit" (submit)="$event.preventDefault(); saveTitle(c)">
                <label class="sr-only" [for]="'t-' + c.id">{{ i18n.t('history.titleLabel') }}</label>
                <input [id]="'t-' + c.id" [value]="editText()" maxlength="200" (input)="editText.set($any($event.target).value)" (keydown.escape)="editingId.set(null)" />
                <button type="submit" class="btn btn-primary small" [disabled]="!editText().trim()">{{ i18n.t('history.save') }}</button>
                <button type="button" class="btn btn-quiet small" (click)="editingId.set(null)">{{ i18n.t('history.cancel') }}</button>
              </form>
            } @else {
              <a class="main" [routerLink]="['/chat', c.id]">
                <app-assistant-icon [slug]="c.assistant_slug" [accent]="accent(c)" [size]="2.2" />
                <span class="text">
                  <span class="title">
                    @if (c.pinned) { <span class="pin" [title]="i18n.t('history.pinned')">★</span><span class="sr-only">{{ i18n.t('history.pinned') }}</span> }
                    {{ c.title || i18n.t('chat.new') }}
                  </span>
                  @if (c.preview) { <span class="muted preview">{{ c.preview }}</span> }
                </span>
                <span class="muted when">{{ when(c) }}</span>
              </a>

              @if (confirmId() === c.id) {
                <div class="confirm" role="group" [attr.aria-label]="i18n.t('history.confirmDelete')">
                  <span>{{ i18n.t('history.confirmDelete') }}</span>
                  <button type="button" class="btn btn-danger small" (click)="remove(c)">{{ i18n.t('history.confirmYes') }}</button>
                  <button type="button" class="btn btn-quiet small" (click)="confirmId.set(null)">{{ i18n.t('history.cancel') }}</button>
                </div>
              } @else {
                <div class="actions">
                  <button type="button" (click)="togglePin(c)">{{ c.pinned ? i18n.t('history.unpin') : i18n.t('history.pin') }}</button>
                  <button type="button" (click)="startEdit(c)">{{ i18n.t('history.rename') }}</button>
                  <button type="button" (click)="toggleArchive(c)">{{ c.status === 'active' ? i18n.t('history.archive') : i18n.t('history.restore') }}</button>
                  <button type="button" (click)="export(c)">{{ i18n.t('history.export') }}</button>
                  <button type="button" class="danger" (click)="confirmId.set(c.id)">{{ i18n.t('history.delete') }}</button>
                </div>
              }
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .tools { display: flex; flex-wrap: wrap; gap: 0.9rem 1.5rem; align-items: center; margin: 1.5rem 0; }
    .search { flex: 1 1 18rem; max-width: 28rem; }
    .search input, .edit input {
      width: 100%; font: inherit; color: var(--text); background: var(--surface);
      border: 1px solid var(--border); border-radius: var(--radius-m); padding: 0.55rem 0.9rem;
    }
    .search input:focus, .edit input:focus { outline: none; border-color: var(--violet); box-shadow: 0 0 0 3px color-mix(in srgb, var(--violet) 28%, transparent); }
    .tabs { display: flex; gap: 0.4rem; }
    .tabs button {
      font: inherit; font-size: 0.925rem; cursor: pointer; color: var(--text); background: none;
      border: 1px solid var(--border); border-radius: 999px; padding: 0.3rem 0.9rem;
    }
    .tabs button[aria-pressed='true'] { background: var(--text); color: var(--bg); border-color: var(--text); }
    .list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--border); }
    .row { border-bottom: 1px solid var(--border); padding: 0.35rem 0; }
    .main { display: flex; gap: 0.85rem; align-items: center; padding: 0.55rem 0.4rem; color: inherit; text-decoration: none; border-radius: var(--radius-m); }
    .main:hover { background: color-mix(in srgb, var(--text) 4%, transparent); }
    .text { display: grid; min-width: 0; flex: 1; }
    .title { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pin { color: var(--turquoise); margin-right: 0.25rem; }
    .preview { font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .when { flex: none; font-size: 0.85rem; }
    .actions { display: flex; flex-wrap: wrap; gap: 0.2rem 1rem; padding: 0 0.4rem 0.4rem 3.5rem; }
    .actions button { background: none; border: 0; padding: 0.2rem 0; font: inherit; font-size: 0.85rem; color: var(--muted); cursor: pointer; }
    .actions button:hover { color: var(--text); text-decoration: underline; }
    .actions .danger:hover { color: var(--danger); }
    .confirm { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; padding: 0.2rem 0.4rem 0.5rem 3.5rem; font-size: 0.925rem; }
    .edit { display: flex; flex-wrap: wrap; gap: 0.5rem; padding: 0.5rem 0.4rem; align-items: center; }
    .edit input { flex: 1 1 14rem; width: auto; }
    .small { padding: 0.35rem 0.8rem; font-size: 0.9rem; }
    .btn-danger { background: var(--danger); color: #fff; }
  `,
})
export class History {
  protected readonly i18n = inject(I18n);
  private readonly chat = inject(ChatService);
  private readonly assistants = inject(AssistantsService);

  protected readonly items = signal<Conversation[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly actionError = signal(false);
  protected readonly query = signal('');
  protected readonly tab = signal<Tab>('active');
  protected readonly editingId = signal<string | null>(null);
  protected readonly editText = signal('');
  protected readonly confirmId = signal<string | null>(null);

  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
    void this.assistants.load();
    void this.load();
  }

  protected accent(c: Conversation): string {
    return this.assistants.bySlug(c.assistant_slug)?.accent ?? '#6C5CE7';
  }

  protected when(c: Conversation): string {
    return formatWhen(c.updated_at, this.i18n.locale());
  }

  protected onQuery(value: string): void {
    this.query.set(value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.load(), 250); // on attend la fin de la frappe
  }

  protected setTab(tab: Tab): void {
    this.tab.set(tab);
    this.confirmId.set(null);
    this.editingId.set(null);
    void this.load();
  }

  private async load(): Promise<void> {
    const mine = ++this.seq; // une réponse plus ancienne ne doit pas écraser la plus récente
    this.loading.set(true);
    try {
      const rows = await this.chat.list({ status: this.tab(), q: this.query() });
      if (mine !== this.seq) return;
      this.items.set(rows);
      this.loadError.set(false);
    } catch {
      if (mine === this.seq) this.loadError.set(true);
    } finally {
      if (mine === this.seq) this.loading.set(false);
    }
  }

  private async act(fn: () => Promise<unknown>): Promise<void> {
    this.actionError.set(false);
    try {
      await fn();
      await this.load();
    } catch {
      this.actionError.set(true);
    }
  }

  protected togglePin(c: Conversation): Promise<void> {
    return this.act(() => this.chat.update(c.id, { pinned: !c.pinned }));
  }

  protected toggleArchive(c: Conversation): Promise<void> {
    return this.act(() => this.chat.update(c.id, { status: c.status === 'active' ? 'archived' : 'active' }));
  }

  protected startEdit(c: Conversation): void {
    this.confirmId.set(null);
    this.editText.set(c.title);
    this.editingId.set(c.id);
  }

  protected async saveTitle(c: Conversation): Promise<void> {
    const title = this.editText().trim();
    if (!title) return;
    this.editingId.set(null);
    await this.act(() => this.chat.update(c.id, { title }));
  }

  protected async remove(c: Conversation): Promise<void> {
    this.confirmId.set(null);
    await this.act(() => this.chat.remove(c.id));
  }

  protected async export(c: Conversation): Promise<void> {
    this.actionError.set(false);
    try {
      const blob = await this.chat.exportMarkdown(c.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `elio-${c.id.slice(0, 8)}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      this.actionError.set(true);
    }
  }
}
