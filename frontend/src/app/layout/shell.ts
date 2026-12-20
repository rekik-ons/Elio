import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/auth';
import { I18n } from '../core/i18n';
import { ThemeService } from '../core/theme';
import { Logo } from '../ui/logo';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo],
  template: `
    <div class="shell">
      <aside class="sidebar" [class.open]="menuOpen()" id="sidebar">
        <div class="brand">
          <a routerLink="/" aria-label="Elio"><app-logo [size]="28" /></a>
          <button type="button" class="icon-btn close" (click)="menuOpen.set(false)" [attr.aria-label]="i18n.t('nav.close')">✕</button>
        </div>
        <nav [attr.aria-label]="i18n.t('nav.main')">
          @for (item of nav; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: item.path === '/' }"
              (click)="menuOpen.set(false)"
            >{{ i18n.t(item.key) }}</a>
          }
        </nav>
      </aside>
      @if (menuOpen()) {
        <div class="scrim" (click)="menuOpen.set(false)"></div>
      }

      <div class="main">
        <header class="topbar">
          <button type="button" class="icon-btn burger" (click)="menuOpen.set(true)" [attr.aria-label]="i18n.t('nav.menu')" aria-controls="sidebar" [attr.aria-expanded]="menuOpen()">☰</button>
          <label class="search">
            <span class="sr-only">{{ i18n.t('top.search') }}</span>
            <input type="search" [placeholder]="i18n.t('top.search')" disabled />
          </label>
          <button type="button" class="icon-btn" (click)="theme.toggle()" [attr.aria-label]="i18n.t('top.theme')">
            {{ theme.theme() === 'dark' ? '☀' : '☾' }}
          </button>
          <span class="who" [title]="auth.user()?.email">{{ auth.user()?.display_name || auth.user()?.email }}</span>
          <button type="button" class="btn btn-quiet small" (click)="logout()">{{ i18n.t('top.logout') }}</button>
        </header>
        <main class="content"><router-outlet /></main>
      </div>
    </div>
  `,
  styles: `
    .shell { min-height: 100vh; display: grid; grid-template-columns: minmax(0, 1fr); }
    .sidebar {
      position: fixed; inset: 0 auto 0 0; width: min(18rem, 84vw); z-index: 20;
      background: var(--sidebar-bg); color: var(--sidebar-text);
      padding: 1.25rem 1rem; display: flex; flex-direction: column; gap: 1.5rem;
      transform: translateX(-100%); transition: transform 0.2s var(--ease);
    }
    .sidebar.open { transform: none; }
    .scrim { position: fixed; inset: 0; background: rgb(0 0 0 / 0.5); z-index: 10; }
    .brand { display: flex; align-items: center; justify-content: space-between; color: var(--ivory-100); padding: 0 0.5rem; }
    .brand a { color: inherit; text-decoration: none; }
    nav { display: flex; flex-direction: column; gap: 0.15rem; }
    nav a {
      color: inherit; text-decoration: none; padding: 0.6rem 0.75rem; border-radius: var(--radius-m);
      border-left: 3px solid transparent;
    }
    nav a:hover { background: rgb(255 255 255 / 0.06); }
    nav a.active { background: rgb(255 255 255 / 0.09); border-left-color: var(--turquoise); color: #fff; font-weight: 600; }

    .topbar {
      display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem 1rem;
      border-bottom: 1px solid var(--border); background: var(--bg); position: sticky; top: 0; z-index: 5;
    }
    .search { flex: 1; min-width: 0; }
    .search input {
      width: 100%; max-width: 28rem; font: inherit; color: var(--text); background: var(--surface);
      border: 1px solid var(--border); border-radius: var(--radius-m); padding: 0.5rem 0.8rem;
    }
    .search input:disabled { opacity: 0.7; }
    .icon-btn {
      background: none; border: 1px solid transparent; color: inherit; font-size: 1.1rem; cursor: pointer;
      width: 2.25rem; height: 2.25rem; border-radius: var(--radius-m);
    }
    .icon-btn:hover { background: color-mix(in srgb, currentColor 10%, transparent); }
    .who { display: none; color: var(--muted); font-size: 0.925rem; max-width: 14rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .small { padding: 0.4rem 0.8rem; font-size: 0.9rem; }
    .content { padding: 1.5rem 1.25rem 3rem; max-width: 64rem; }

    @media (min-width: 56rem) {
      .shell { grid-template-columns: 16rem minmax(0, 1fr); }
      .sidebar { position: sticky; top: 0; height: 100vh; transform: none; width: auto; }
      .scrim, .burger, .close { display: none; }
      .who { display: block; }
      .content { padding: 2.5rem 2.5rem 4rem; }
    }
  `,
})
export class Shell {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);
  protected readonly nav = [
    { path: '/', key: 'nav.home' },
    { path: '/assistants', key: 'nav.assistants' },
    { path: '/library', key: 'nav.library' },
    { path: '/memory', key: 'nav.memory' },
    { path: '/history', key: 'nav.history' },
    { path: '/settings', key: 'nav.settings' },
  ];

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }
}
