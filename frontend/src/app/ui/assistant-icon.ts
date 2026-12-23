import { Component, input } from '@angular/core';

const PATHS: Record<string, string> = {
  general: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M19 6l.01 0',
  writing: 'M4 20h4L19 9l-4-4L4 16z M13 7l4 4',
  communication: 'M4 5h16v11H9l-5 4z',
  research: 'M11 11m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M16 16l5 5',
  documents: 'M7 3h7l4 4v14H7z M14 3v4h4 M10 12h5 M10 16h5',
  learning: 'M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4z M20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z',
  career: 'M3 8h18v12H3z M9 8V5h6v3 M3 13h18',
  decisions: 'M12 4v16 M6 8h12 M6 8l-3 6h6z M18 8l-3 6h6z',
  travel: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M15.5 8.5l-2 5-5 2 2-5z',
};

/** Pastille colorée avec l'icône de l'assistant (couleur d'accent propre à chacun). */
@Component({
  selector: 'app-assistant-icon',
  template: `
    <span class="chip" [style.--accent]="accent()" [style.--size.rem]="size()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path [attr.d]="path()" />
      </svg>
    </span>
  `,
  styles: `
    .chip {
      display: inline-grid; place-items: center; flex: none;
      width: var(--size); height: var(--size); border-radius: 28%;
      background: color-mix(in srgb, var(--accent) 20%, transparent);
      color: color-mix(in srgb, var(--accent) 65%, var(--text));
    }
    svg { width: 56%; height: 56%; }
  `,
})
export class AssistantIcon {
  readonly slug = input.required<string>();
  readonly accent = input('#6C5CE7');
  readonly size = input(2.75);

  protected path(): string {
    return PATHS[this.slug()] ?? PATHS['general'];
  }
}
