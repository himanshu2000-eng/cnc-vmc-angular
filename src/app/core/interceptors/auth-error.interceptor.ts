import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Handles HTTP errors, specifically 401 Unauthorized responses.
 * When a 401 is received, it clears the auth session and redirects to login.
 */
export const authErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);

  return next(request).pipe(
    catchError((error) => {
      if (error?.status === 401 || error?.error?.code === 401) {
        // Clear all stored auth credentials and signals
        authService.logout();

        // Redirect to login page
        router.navigate(['/login']);
      }

      return throwError(() => error);
    })
  );
};
