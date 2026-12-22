import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth';
import { ChatService, Usage } from '../../core/chat';
import { errorKey } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { ThemeService } from '../../core/theme';

@Component({
  selector: 'app-settings',
  imports: [FormsModule],
  template: `
    <h1>{{ i18n.t('settings.title') }}</h1>

    <section>
      <h2>{{ i18n.t('settings.profile') }}</h2>
      @if (saved()) { <div class="notice notice-ok" role="status"><p>{{ i18n.t('settings.saved') }}</p></div> }
      @if (error()) { <div class="notice notice-error" role="alert"><p>{{ i18n.t(error()!) }}</p></div> }
      <form class="form" (submit)="$event.preventDefault(); save()">
        <div class="field">
          <label for="email">{{ i18n.t('settings.email') }}</label>
          <input id="email" type="email" [value]="auth.user()?.email ?? ''" readonly />
        </div>
        <div class="field">
          <label for="name">{{ i18n.t('field.name') }}</label>
          <input id="name" type="text" maxlength="100" [ngModel]="name()" (ngModelChange)="name.set($event)" name="name" />
        </div>
        <div class="field">
          <label for="lang">{{ i18n.t('settings.language') }}</label>
          <select id="lang" [ngModel]="locale()" (ngModelChange)="locale.set($event)" name="lang">
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ i18n.t('settings.save') }}</button>
      </form>
    </section>

    <section>
      <h2>{{ i18n.t('settings.appearance') }}</h2>
      <button type="button" class="btn btn-quiet" (click)="theme.toggle()">
        {{ theme.theme() === 'dark' ? '☀' : '☾' }} {{ i18n.t('settings.theme') }}
      </button>
    </section>

    <section>
      <h2>{{ i18n.t('settings.usage') }}</h2>
      @if (usageError()) {
        <p class="muted" role="alert">{{ i18n.t('settings.usageError') }}</p>
      } @else if (usage(); as u) {
        <p>{{ i18n.t('settings.plan') }} : <strong>{{ i18n.t('plan.' + u.plan) }}</strong></p>

        <div class="meter">
          <div class="label"><span id="m-label">{{ i18n.t('settings.messages') }}</span><span>{{ fmt(u.messages_today) }} / {{ fmt(u.messages_limit) }}</span></div>
          <div class="bar" role="progressbar" aria-labelledby="m-label" aria-valuemin="0" [attr.aria-valuemax]="u.messages_limit" [attr.aria-valuenow]="u.messages_today">
            <span [style.width.%]="pct(u.messages_today, u.messages_limit)" [class.hot]="pct(u.messages_today, u.messages_limit) >= 80"></span>
          </div>
        </div>
        <div class="meter">
          <div class="label"><span id="t-label">{{ i18n.t('settings.tokens') }}</span><span>{{ fmt(u.tokens_today) }} / {{ fmt(u.tokens_limit) }}</span></div>
          <div class="bar" role="progressbar" aria-labelledby="t-label" aria-valuemin="0" [attr.aria-valuemax]="u.tokens_limit" [attr.aria-valuenow]="u.tokens_today">
            <span [style.width.%]="pct(u.tokens_today, u.tokens_limit)" [class.hot]="pct(u.tokens_today, u.tokens_limit) >= 80"></span>
          </div>
        </div>
        <p class="muted small">{{ i18n.t('settings.resets', { time: resetTime() }) }}. {{ i18n.t('settings.estimate') }}</p>
      }
    </section>
  `,
  styles: `
    section { margin-top: 2.5rem; max-width: 34rem; }
    .form .field input[readonly] { opacity: 0.75; }
    select {
      width: 100%; padding: 0.7rem 0.85rem; font: inherit; color: var(--text); background: var(--surface);
      border: 1px solid var(--border); border-radius: var(--radius-m);
    }
    .meter { margin-bottom: 1.1rem; }
    .label { display: flex; justify-content: space-between; font-size: 0.95rem; margin-bottom: 0.35rem; }
    .bar { height: 0.6rem; background: var(--border); border-radius: 999px; overflow: hidden; }
    .bar span { display: block; height: 100%; background: var(--signal); border-radius: 999px; transition: width 0.3s var(--ease); }
    .bar span.hot { background: var(--danger); }
    .small { font-size: 0.875rem; }
  `,
})
export class Settings {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly chat = inject(ChatService);

  protected readonly name = signal(this.auth.user()?.display_name ?? '');
  protected readonly locale = signal(this.auth.user()?.locale ?? 'fr');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly usage = signal<Usage | null>(null);
  protected readonly usageError = signal(false);

  protected readonly resetTime = computed(() => {
    const u = this.usage();
    return u ? new Intl.DateTimeFormat(this.i18n.locale(), { hour: '2-digit', minute: '2-digit' }).format(new Date(u.resets_at)) : '';
  });

  constructor() {
    this.chat.usage().then((u) => this.usage.set(u)).catch(() => this.usageError.set(true));
  }

  protected fmt(n: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(n);
  }

  protected pct(used: number, limit: number): number {
    return limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  }

  protected async save(): Promise<void> {
    this.saving.set(true);
    this.saved.set(false);
    this.error.set(null);
    try {
      const user = await this.auth.updateProfile({ display_name: this.name().trim(), locale: this.locale() });
      this.i18n.setLocale(user.locale);
      this.saved.set(true);
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.saving.set(false);
    }
  }
}
