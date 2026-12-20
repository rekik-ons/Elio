import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AuthService } from './auth';

const USER = {
  id: '1', email: 'ons@example.com', display_name: 'Ons', locale: 'fr',
  timezone: 'UTC', status: 'active', created_at: '2026-12-20T00:00:00Z',
};

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  it('connecte, stocke le jeton et charge le profil', async () => {
    const p = auth.login('ons@example.com', 'motdepasse123');
    http.expectOne('/api/v1/auth/login').flush({ access_token: 'tok' });
    await Promise.resolve();
    http.expectOne('/api/v1/users/me').flush(USER);
    await p;
    expect(auth.token()).toBe('tok');
    expect(localStorage.getItem('elio.token')).toBe('tok');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('déconnecte et efface la session même si le serveur échoue', async () => {
    auth.token.set('tok');
    auth.user.set(USER);
    const p = auth.logout();
    http.expectOne('/api/v1/auth/logout').flush('x', { status: 500, statusText: 'err' });
    await p;
    expect(auth.token()).toBeNull();
    expect(auth.user()).toBeNull();
  });

  it('ensureUser est faux sans jeton, et vide la session si le profil échoue', async () => {
    expect(await auth.ensureUser()).toBe(false);
    auth.token.set('expired');
    const p = auth.ensureUser();
    http.expectOne('/api/v1/users/me').flush({ detail: 'Not authenticated' }, { status: 401, statusText: 'Unauthorized' });
    expect(await p).toBe(false);
    expect(auth.token()).toBeNull();
  });
});
