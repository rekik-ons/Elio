import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { I18n } from '../../core/i18n';

@Component({
  selector: 'app-soon',
  template: `
    <h1>{{ i18n.t(titleKey) }}</h1>
    <p class="muted"><strong>{{ i18n.t('soon.title') }}.</strong> {{ i18n.t('soon.body') }}</p>
  `,
})
export class Soon {
  protected readonly i18n = inject(I18n);
  protected readonly titleKey = inject(ActivatedRoute).snapshot.data['titleKey'] ?? 'soon.title';
}
