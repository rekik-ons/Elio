import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth';
import { errorKey } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { AuthLayout } from '../../layout/auth-layout';
import { Field } from '../../ui/field';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Field],
  template: `
    <app-auth-layout>
      <h1>{{ i18n.t('reset.title') }}</h1>

      @if (done()) {
        <div class="notice notice-ok" role="status"><p>{{ i18n.t('reset.done') }}</p></div>
        <a class="btn btn-primary" routerLink="/login">{{ i18n.t('login.submit') }}</a>
      } @else {
        <p class="muted">{{ i18n.t('reset.sub') }}</p>
        @if (error()) {
          <div class="notice notice-error" role="alert"><p>{{ i18n.t(error()!) }}</p></div>
        }
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field id="new-password" type="password" autocomplete="new-password" [label]="i18n.t('field.newPassword')" [control]="form.controls.password" />
          <button class="btn btn-primary btn-block" type="submit" [disabled]="loading()">{{ i18n.t('reset.submit') }}</button>
        </form>
        <p class="alt"><a routerLink="/forgot-password">{{ i18n.t('forgot.title') }}</a></p>
      }
    </app-auth-layout>
  `,
  styles: `.alt { margin-top: 1.5rem; }`,
})
export class ResetPassword {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(this.token ? null : 'err.token');
  protected readonly done = signal(false);

  protected readonly form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid || !this.token) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      await this.auth.resetPassword(this.token, this.form.getRawValue().password);
      this.done.set(true);
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.loading.set(false);
    }
  }
}
