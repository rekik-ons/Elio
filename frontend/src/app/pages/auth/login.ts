import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth';
import { errorKey } from '../../core/errors';
import { I18n } from '../../core/i18n';
import { AuthLayout } from '../../layout/auth-layout';
import { Field } from '../../ui/field';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Field],
  template: `
    <app-auth-layout>
      <h1>{{ i18n.t('login.title') }}</h1>
      <p class="muted">{{ i18n.t('login.sub') }}</p>

      @if (error()) {
        <div class="notice notice-error" role="alert">
          <p>{{ i18n.t(error()!) }}</p>
          @if (error() === 'err.unverified') {
            <button type="button" class="link-btn" (click)="resend()">{{ i18n.t('resend.action') }}</button>
          }
        </div>
      }
      @if (info()) {
        <div class="notice notice-ok" role="status"><p>{{ i18n.t(info()!) }}</p></div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <app-field id="email" type="email" autocomplete="email" [label]="i18n.t('field.email')" [control]="form.controls.email" />
        <app-field id="password" type="password" autocomplete="current-password" [label]="i18n.t('field.password')" [control]="form.controls.password" />
        <p class="row"><a routerLink="/forgot-password">{{ i18n.t('login.forgot') }}</a></p>
        <button class="btn btn-primary btn-block" type="submit" [disabled]="loading()">{{ i18n.t('login.submit') }}</button>
      </form>

      <p class="alt muted">
        {{ i18n.t('login.toRegister') }}
        <a routerLink="/register">{{ i18n.t('login.registerLink') }}</a>
      </p>
    </app-auth-layout>
  `,
  styles: `
    .row { margin: -0.3rem 0 1.2rem; font-size: 0.925rem; }
    .alt { margin-top: 1.5rem; }
    .link-btn { background: none; border: 0; padding: 0; margin-top: 0.4rem; font: inherit; color: var(--link); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  `,
})
export class Login {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected async submit(): Promise<void> {
    this.info.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const { email, password } = this.form.getRawValue();
      await this.auth.login(email.trim(), password);
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set(errorKey(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected async resend(): Promise<void> {
    try {
      await this.auth.resendVerification(this.form.controls.email.value.trim());
      this.error.set(null);
      this.info.set('resend.done');
    } catch (e) {
      this.error.set(errorKey(e));
    }
  }
}
