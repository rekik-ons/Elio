import { Component, computed, inject } from '@angular/core';

import { AuthService } from '../../core/auth';
import { I18n } from '../../core/i18n';

@Component({
  selector: 'app-home',
  template: `
    <h1>{{ i18n.t('home.greeting', { name: name() }) }}</h1>

    <div class="field prompt">
      <label for="prompt">{{ i18n.t('home.prompt') }}</label>
      <textarea id="prompt" rows="3" [placeholder]="i18n.t('home.placeholder')" disabled></textarea>
    </div>
    <p class="muted">{{ i18n.t('home.hint') }}</p>
  `,
  styles: `
    .prompt { max-width: 44rem; margin-top: 2rem; }
    .prompt label { font-family: var(--font-display); font-size: 1.2rem; font-weight: 600; margin-bottom: 0.6rem; }
    .prompt textarea { resize: none; }
  `,
})
export class Home {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  protected readonly name = computed(() => {
    const u = this.auth.user();
    return u?.display_name || u?.email.split('@')[0] || '';
  });
}
