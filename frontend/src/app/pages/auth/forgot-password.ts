import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth';
import { errorKey } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { AuthLayout } from '../../layout/auth-layout';
import { Field } from '../../ui/field';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Field],
  template: `
    <app-auth-layout>
      <h1>{{ i18n.t('forgot.title') }}</h1>
      <p class="muted">{{ i18n.t('forgot.sub') }}</p>

      @if (error()) {
        <div class="notice notice-error" role="alert"><p>{{ i18n.t(error()!) }}</p></div>
      }
      @if (done()) {
        <div class="notice notice-ok" role="status"><p>{{ i18n.t('forgot.done') }}</p></div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field id="email" type="email" autocomplete="email" [label]="i18n.t('field.email')" [control]="form.controls.email" />
        <button class="btn btn-primary btn-block" type="submit" [disabled]="loading()">{{ i18n.t('forgot.submit') }}</button>
      </form>
      <p class="alt"><a routerLink="/login">{{ i18n.t('back.login') }}</a></p>
    </app-auth-layout>
  `,
  styles: `.alt { margin-top: 1.5rem; }`,
})
export class ForgotPassword {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal(false);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      await this.auth.forgotPassword(this.form.getRawValue().email.trim());
      this.done.set(true);
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.loading.set(false);
    }
  }
}
