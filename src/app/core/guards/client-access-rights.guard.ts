import { Injectable, inject } from '@angular/core';
import { CanActivate } from '@angular/router';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

/** Loads access rights and user profile once when the ERP shell is entered (login / page refresh), not on every child route. */
@Injectable({ providedIn: 'root' })
export class ClientAccessRightsGuard implements CanActivate {
  private readonly authService = inject(AuthService);

  canActivate(): Observable<boolean> {
    return forkJoin([
      this.authService.refreshAccessRights(),
      this.authService.fetchMyProfile(),
    ]).pipe(
      map(() => true),
      catchError(() => of(true)),
    );
  }
}
