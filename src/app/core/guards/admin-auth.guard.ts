import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AUTH_PORT } from '../ports/auth.port';

/** Client-side UX route guard for Admin pages (real authorization lives in firestore.rules). */
export const adminAuthGuard: CanActivateFn = () => {
  const auth = inject(AUTH_PORT);
  const router = inject(Router);

  return auth.isAuthenticated() ? true : router.createUrlTree(['/admin/login']);
};
