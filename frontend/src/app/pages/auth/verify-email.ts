import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth';
import { I18n } from '../../core/i18n';
import { AuthLayout } from '../../layout/auth-layout';

@Component({
  selector: 'app-verify-email',
  imports: [RouterLink, AuthLayout],
  template: `
    <app-auth-layout>
      @switch (state()) {
        @case ('loading') {
          <p role="status">{{ i18n.t('verify.loading') }}</p>
        }
        @case ('ok') {
          <h1>{{ i18n.t('verify.okTitle') }}</h1>
          <p role="status">{{ i18n.t('verify.okBody') }}</p>
          <a class="btn btn-primary" routerLink="/login">{{ i18n.t('login.submit') }}</a>
        }
        @default {
          <h1>{{ i18n.t('verify.errTitle') }}</h1>
          <p role="alert">{{ i18n.t('verify.errBody') }}</p>
          <a class="btn btn-quiet" routerLink="/login">{{ i18n.t('back.login') }}</a>
        }
      }
    </app-auth-layout>
  `,
})
export class VerifyEmail {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  protected readonly state = signal<'loading' | 'ok' | 'error'>('loading');

  constructor() {
    const token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
    if (!token) {
      this.state.set('error');
      return;
    }
    this.auth
      .verifyEmail(token)
      .then(() => this.state.set('ok'))
      .catch(() => this.state.set('error'));
  }
}
