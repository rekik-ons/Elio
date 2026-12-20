import { Component, input } from '@angular/core';

/** Logo Elio : un anneau et un point turquoise en orbite. */
@Component({
  selector: 'app-logo',
  template: `
    <span class="logo" [style.--s.px]="size()">
      <svg viewBox="0 0 40 40" width="1em" height="1em" aria-hidden="true">
        <circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-width="3.2" />
        <circle cx="31" cy="11" r="4.2" fill="var(--turquoise)" />
      </svg>
      <span class="word">elio</span>
    </span>
  `,
  styles: `
    .logo { display: inline-flex; align-items: center; gap: 0.4em; font-size: calc(var(--s) * 1px); line-height: 1; }
    svg { width: 1.15em; height: 1.15em; }
    .word { font-family: var(--font-display); font-weight: 700; letter-spacing: -0.03em; font-size: 1.05em; }
  `,
})
export class Logo {
  readonly size = input(26);
}
