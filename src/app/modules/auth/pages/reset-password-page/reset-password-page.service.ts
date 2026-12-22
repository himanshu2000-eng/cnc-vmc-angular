import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, from } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../../../environments/environment';
import { toApiError } from '../../../../core/utils/api-error.util';
import { AuthService } from '../../../../core/services/auth.service';
import {
  ResetPasswordPayload,
  ResetPasswordResponse,
} from './reset-password-page.model';

@Injectable({
  providedIn: 'root',
})
export class ResetPasswordService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  resetPassword(payload: ResetPasswordPayload): Observable<ResetPasswordResponse> {
    return from(this.performReset(payload)).pipe(
      catchError((error) => toApiError(error, 'Failed to reset password')),
    );
  }

  private async performReset(payload: ResetPasswordPayload): Promise<ResetPasswordResponse> {
    if (payload.password !== payload.confirm_password) throw new Error('Passwords do not match.');
    const browserResponse = await firstValueFrom(this.http.post<ResetPasswordResponse>(
      `${environment.endpointUrl}browser-auth/reset`,
      { token: payload.token, password: payload.password, turnstile_token: environment.turnstileSiteKey ? payload.turnstile_token : '' },
    ));
    if (browserResponse.status === false) throw new Error(browserResponse.message || 'Failed to reset password');
    return browserResponse;
  }

  getPendingResetToken(): string | null {
    return this.authService.getPendingResetToken();
  }
}
