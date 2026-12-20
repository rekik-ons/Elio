import { HttpErrorResponse } from '@angular/common/http';

/** Convertit une erreur HTTP de l'API en clé de traduction lisible. */
export function errorKey(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'err.network';
    if (err.status === 429) return 'err.rate';
    const detail = typeof err.error?.detail === 'string' ? err.error.detail : '';
    switch (detail) {
      case 'Invalid credentials': return 'err.credentials';
      case 'Email not verified': return 'err.unverified';
      case 'Email already registered': return 'err.exists';
      case 'Invalid or expired token': return 'err.token';
      case 'Account suspended': return 'err.suspended';
    }
  }
  return 'err.generic';
}
