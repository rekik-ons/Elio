import { HttpErrorResponse } from '@angular/common/http';

import { errorKey } from './errors';

const err = (status: number, detail?: string) =>
  new HttpErrorResponse({ status, error: detail ? { detail } : null });

describe('errorKey', () => {
  it('associe les erreurs de l’API à des messages', () => {
    expect(errorKey(err(401, 'Invalid credentials'))).toBe('err.credentials');
    expect(errorKey(err(403, 'Email not verified'))).toBe('err.unverified');
    expect(errorKey(err(409, 'Email already registered'))).toBe('err.exists');
    expect(errorKey(err(400, 'Invalid or expired token'))).toBe('err.token');
  });
  it('gère réseau, limite de débit et erreurs inconnues', () => {
    expect(errorKey(err(0))).toBe('err.network');
    expect(errorKey(err(429))).toBe('err.rate');
    expect(errorKey(err(500))).toBe('err.generic');
    expect(errorKey(new Error('x'))).toBe('err.generic');
  });
});
