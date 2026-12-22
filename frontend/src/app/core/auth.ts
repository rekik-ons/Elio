import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { I18n } from './i18n';

export interface User {
  id: string;
  email: string;
  display_name: string;
  locale: string;
  timezone: string;
  status: string;
  created_at: string;
}

export interface RegisterData {
  email: string;
  password: string;
  display_name: string;
  locale: string;
}

const TOKEN_KEY = 'elio.token';
export const API = '/api/v1';

function readToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18n);

  readonly token = signal<string | null>(readToken());
  readonly user = signal<User | null>(null);
  readonly isAuthenticated = computed(() => this.user() !== null);

  register(data: RegisterData): Promise<User> {
    return firstValueFrom(this.http.post<User>(`${API}/auth/register`, data));
  }

  async login(email: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<{ access_token: string }>(`${API}/auth/login`, { email, password }),
    );
    this.setToken(res.access_token);
    try {
      await this.loadMe();
    } catch (e) {
      this.clear();
      throw e;
    }
  }

  async loadMe(): Promise<User> {
    const user = await firstValueFrom(this.http.get<User>(`${API}/users/me`));
    this.user.set(user);
    this.i18n.setLocale(user.locale);
    return user;
  }

  /** Vrai si une session valide existe (recharge le profil si besoin). */
  async ensureUser(): Promise<boolean> {
    if (this.user()) return true;
    if (!this.token()) return false;
    try {
      await this.loadMe();
      return true;
    } catch {
      this.clear();
      return false;
    }
  }

  async updateProfile(patch: Partial<Pick<User, 'display_name' | 'locale'>>): Promise<User> {
    const user = await firstValueFrom(this.http.patch<User>(`${API}/users/me`, patch));
    this.user.set(user);
    return user;
  }

  verifyEmail(token: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/auth/verify-email`, { token }));
  }

  resendVerification(email: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/auth/resend-verification`, { email }));
  }

  forgotPassword(email: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/auth/forgot-password`, { email }));
  }

  resetPassword(token: string, new_password: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/auth/reset-password`, { token, new_password }));
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${API}/auth/logout`, {}));
    } catch { /* la session locale est supprimée dans tous les cas */ }
    this.clear();
  }

  clear(): void {
    this.token.set(null);
    this.user.set(null);
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignoré */ }
  }

  private setToken(token: string): void {
    this.token.set(token);
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* ignoré */ }
  }
}
