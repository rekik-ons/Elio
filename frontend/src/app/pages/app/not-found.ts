import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18n } from '../../core/i18n';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="nf">
      <h1>{{ i18n.t('notfound.title') }}</h1>
      <p class="muted">{{ i18n.t('notfound.body') }}</p>
      <a class="btn btn-primary" routerLink="/">{{ i18n.t('notfound.back') }}</a>
    </section>
  `,
  styles: `.nf { padding: 4rem 1.5rem; max-width: 36rem; margin: 0 auto; }`,
})
export class NotFound {
  protected readonly i18n = inject(I18n);
}
