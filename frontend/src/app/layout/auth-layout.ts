import { Component, inject } from '@angular/core';

import { I18n } from '../core/i18n';
import { Logo } from '../ui/logo';

/** Cadre commun des pages d'authentification : manifeste à gauche, formulaire à droite. */
@Component({
  selector: 'app-auth-layout',
  imports: [Logo],
  template: `
    <div class="auth">
      <aside class="hero" aria-hidden="false">
        <app-logo [size]="30" />
        <div class="hero-copy">
          <h2 class="hero-title">{{ i18n.t('hero.title') }}</h2>
          <p class="hero-sub">{{ i18n.t('hero.sub') }}</p>
        </div>
        <svg class="orbits" viewBox="0 0 600 600" aria-hidden="true" focusable="false">
          <g fill="none" stroke="var(--violet-soft)" stroke-width="1.5">
            <circle cx="300" cy="300" r="120" opacity="0.55" />
            <circle cx="300" cy="300" r="200" opacity="0.35" />
            <circle cx="300" cy="300" r="280" opacity="0.2" />
          </g>
          <g class="spin">
            <circle cx="500" cy="300" r="11" fill="var(--turquoise)" />
          </g>
          <circle cx="300" cy="300" r="34" fill="none" stroke="var(--ivory-100)" stroke-width="5" />
        </svg>
      </aside>

      <main class="panel">
        <div class="lang" role="group" aria-label="Langue / Language">
          <button type="button" (click)="i18n.setLocale('fr')" [attr.aria-pressed]="i18n.locale() === 'fr'">FR</button>
          <button type="button" (click)="i18n.setLocale('en')" [attr.aria-pressed]="i18n.locale() === 'en'">EN</button>
        </div>
        <div class="form-wrap"><ng-content /></div>
      </main>
    </div>
  `,
  styles: `
    .auth { min-height: 100vh; display: grid; grid-template-columns: minmax(0, 1fr); }
    .hero {
      position: relative; overflow: hidden;
      background: var(--graphite-900); color: var(--ivory-100);
      padding: 1.5rem; display: flex; flex-direction: column; gap: 1.2rem;
    }
    .hero-copy { position: relative; z-index: 1; }
    .hero-title { font-size: clamp(1.35rem, 5vw, 1.9rem); max-width: 18ch; margin-bottom: 0.4rem; }
    .hero-sub { color: #b9bbc6; margin: 0; display: none; }
    .orbits { display: none; }
    .panel { padding: 1.5rem 1.25rem 3rem; display: flex; flex-direction: column; }
    .lang { align-self: flex-end; display: flex; gap: 0.25rem; }
    .lang button {
      font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer;
      background: none; color: var(--muted); border: 1px solid transparent; border-radius: var(--radius-s);
      padding: 0.25rem 0.55rem;
    }
    .lang button[aria-pressed='true'] { color: var(--text); border-color: var(--border); }
    .form-wrap { width: 100%; max-width: 26rem; margin: 2rem auto 0; }

    @media (min-width: 56rem) {
      .auth { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); }
      .hero { padding: 2.5rem 3rem; justify-content: space-between; }
      .hero-title { font-size: clamp(2.2rem, 3.4vw, 3.2rem); max-width: 14ch; }
      .hero-sub { display: block; max-width: 34ch; }
      .orbits { display: block; position: absolute; width: 140%; right: -55%; bottom: -35%; opacity: 0.9; }
      .spin { transform-origin: 300px 300px; animation: orbit 48s linear infinite; }
      .panel { padding: 2rem 3rem; justify-content: center; }
      .form-wrap { margin-top: 0; }
    }
    @keyframes orbit { to { transform: rotate(360deg); } }
  `,
})
export class AuthLayout {
  protected readonly i18n = inject(I18n);
}
