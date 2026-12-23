import { Injectable, inject } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

/**
 * Loads access rights and user profile once when the ERP shell is entered.
 * Fail-closed security fix: redirects to /login if authentication is invalid
 * or access rights cannot be confirmed, instead of granting silent access.
 */
@Injectable({ providedIn: 'root' })
export class ClientAccessRightsGuard implements CanActivate {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  canActivate(): Observable<boolean | UrlTree> {
    if (!this.authService.getAuthToken()) {
      return of(this.router.createUrlTree(['/login']));
    }

    return forkJoin({
      rightsOk: this.authService.refreshAccessRights(),
      profile: this.authService.fetchMyProfile(),
    }).pipe(
      map(({ rightsOk }) => {
        if (!rightsOk && !this.authService.currentUser()?.accessRights) {
          this.authService.logout();
          return this.router.createUrlTree(['/login']);
        }
        return true;
      }),
      catchError(() => {
        // Fail-closed: if we cannot verify access rights and have no valid session rights, force re-auth.
        if (!this.authService.currentUser()?.accessRights) {
          this.authService.logout();
          return of(this.router.createUrlTree(['/login']));
        }
        return of(false);
      }),
    );
  }
}
