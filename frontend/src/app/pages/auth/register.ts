import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth';
import { errorKey } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { AuthLayout } from '../../layout/auth-layout';
import { Field } from '../../ui/field';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Field],
  template: `
    <app-auth-layout>
      @if (sentTo()) {
        <h1>{{ i18n.t('register.doneTitle') }}</h1>
        <p role="status">{{ i18n.t('register.doneBody', { email: sentTo()! }) }}</p>
        <a class="btn btn-quiet" routerLink="/login">{{ i18n.t('back.login') }}</a>
      } @else {
        <h1>{{ i18n.t('register.title') }}</h1>
        <p class="muted">{{ i18n.t('register.sub') }}</p>

        @if (error()) {
          <div class="notice notice-error" role="alert"><p>{{ i18n.t(error()!) }}</p></div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <app-field id="name" autocomplete="name" [label]="i18n.t('field.name')" [control]="form.controls.display_name" />
          <app-field id="email" type="email" autocomplete="email" [label]="i18n.t('field.email')" [control]="form.controls.email" />
          <app-field id="password" type="password" autocomplete="new-password" [label]="i18n.t('field.password')" [control]="form.controls.password" />
          <button class="btn btn-primary btn-block" type="submit" [disabled]="loading()">{{ i18n.t('register.submit') }}</button>
        </form>

        <p class="alt muted">
          {{ i18n.t('register.toLogin') }}
          <a routerLink="/login">{{ i18n.t('register.loginLink') }}</a>
        </p>
      }
    </app-auth-layout>
  `,
  styles: `.alt { margin-top: 1.5rem; }`,
})
export class Register {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sentTo = signal<string | null>(null);

  protected readonly form = this.fb.group({
    display_name: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const v = this.form.getRawValue();
      const email = v.email.trim();
      await this.auth.register({
        email,
        password: v.password,
        display_name: v.display_name.trim(),
        locale: this.i18n.locale(),
      });
      this.sentTo.set(email);
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.loading.set(false);
    }
  }
}
