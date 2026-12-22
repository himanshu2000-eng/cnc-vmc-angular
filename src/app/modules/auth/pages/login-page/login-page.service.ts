import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService, GoogleAuthResult } from '../../../../core/services/auth.service';
import { User } from '../../../../core/models/user.model';
import { AdminSetup2FAResponse, AdminVerify2FAPayload, AdminVerify2FAResponse, ResetLoginOtpResponse, SendOtpResponse } from '../../../../core/models/auth.model';

export type { GoogleAuthResult };

@Injectable({
  providedIn: 'root',
})
export class LoginPageService {
  private readonly authService = inject(AuthService);

  get isAuthenticated(): boolean {
    return this.authService.isAuthenticated;
  }

  getRedirectUrl(userType?: string): string {
    return this.authService.getRedirectUrl(userType);
  }

  getStoredUserEmail(): string {
    return this.authService.currentUser()?.email || '';
  }

  login(
    email: string,
    password: string | null,
    turnstileToken: string,
  ): Observable<{
    user: User;
    requires2fa: boolean;
    userId?: number;
    userType?: string;
    twoFaEnabled?: boolean;
    message?: string;
  }> {
    return this.authService.login(email, password, turnstileToken);
  }

  loginWithGoogle(turnstileToken: string): Observable<{
    user: User;
    requires2fa: boolean;
    userId?: number;
    userType?: string;
    twoFaEnabled?: boolean;
    message?: string;
  }> {
    return this.authService.loginWithGoogle(turnstileToken);
  }

  loginWithGoogleAuthResult(
    googleUser: GoogleAuthResult,
    turnstileToken: string,
  ): Observable<{
    user: User;
    requires2fa: boolean;
    userId?: number;
    userType?: string;
    twoFaEnabled?: boolean;
    message?: string;
  }> {
    return this.authService.loginWithGoogleAuthResult(googleUser, turnstileToken);
  }

  renderGoogleButton(
    container: HTMLElement,
    onSuccess: (result: GoogleAuthResult) => void,
    onClick?: () => void,
  ): Promise<void> {
    return this.authService.renderGoogleButton(container, onSuccess, onClick);
  }

  resetLoginOtp(userId: number): Observable<ResetLoginOtpResponse> {
    return this.authService.resetLoginOtp(userId);
  }

  sendOtp(userId: number): Observable<SendOtpResponse> {
    return this.authService.sendOtp(userId);
  }

  setupAdmin2FA(userId: number, email: string): Observable<AdminSetup2FAResponse> {
    return this.authService.setupAdmin2FA(userId, email);
  }

  verifyAdmin2FA(verifyPayload: AdminVerify2FAPayload): Observable<AdminVerify2FAResponse> {
    return this.authService.verifyAdmin2FA(verifyPayload);
  }

  completeAdmin2FALogin(verifyResponse: AdminVerify2FAResponse, userId: number): Promise<User> {
    return this.authService.completeAdmin2FALogin(verifyResponse, userId);
  }

  logout(): void {
    this.authService.logout();
  }
}
