import { Component, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { I18n } from '../core/i18n';

/** Champ de formulaire accessible : label, saisie et message d'erreur. */
@Component({
  selector: 'app-field',
  imports: [ReactiveFormsModule],
  template: `
    <div class="field">
      <label [for]="id()">{{ label() }}</label>
      <input
        [id]="id()"
        [type]="type()"
        [formControl]="control()"
        [attr.autocomplete]="autocomplete()"
        [attr.aria-invalid]="showError() ? 'true' : null"
        [attr.aria-describedby]="showError() ? id() + '-err' : null"
      />
      @if (showError()) {
        <p class="field-error" [id]="id() + '-err'">{{ message() }}</p>
      }
    </div>
  `,
})
export class Field {
  private readonly i18n = inject(I18n);

  readonly id = input.required<string>();
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly type = input('text');
  readonly autocomplete = input<string | null>(null);

  protected showError() {
    const c = this.control();
    return c.invalid && (c.touched || c.dirty);
  }

  protected message() {
    const errors = this.control().errors ?? {};
    if (errors['required']) return this.i18n.t('err.required');
    if (errors['email']) return this.i18n.t('err.email');
    if (errors['minlength']) return this.i18n.t('err.minlength');
    return this.i18n.t('err.generic');
  }
}
