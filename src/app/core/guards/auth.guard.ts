import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

// --- Auth Guard ---
// Redirects unauthenticated users to /login.

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

// --- Unauth Guard (Guest Guard) ---
// Redirects authenticated users away from public pages (e.g. /login, /) to their dashboard.

export const unauthGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated) {
    return true;
  }
  const targetUrl = authService.getRedirectUrl() || '/operation';
  return router.parseUrl(targetUrl);
};
