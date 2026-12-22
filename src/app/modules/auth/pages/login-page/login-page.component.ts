import { ChangeDetectionStrategy, Component, DestroyRef, AfterViewInit, OnDestroy, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs/operators';
import { LoginPageService, GoogleAuthResult } from './login-page.service';
import { ToastService } from '../../../../core/services/toast.service';
import { environment } from '../../../../../environments/environment';
import { ErpLayoutService } from '../../../../layout/components/erp-layout/erp-layout.service';
import { AdminVerify2FAPayload, AdminVerify2FAResponse, SendOtpResponse } from '../../../../core/models/auth.model';

@Component({
  selector: 'app-login-page',
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPageComponent implements AfterViewInit, OnDestroy {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(LoginPageService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly erpLayoutService = inject(ErpLayoutService);

  readonly bgDecorIcons = this.erpLayoutService.bgDecorIcons;
  readonly currentYear = new Date().getFullYear();
  readonly googleEnabled = !!environment.googleClientId;
  readonly isPasswordVisible = signal(false);
  readonly isSubmitting = signal(false);
  readonly turnstileToken = signal<string | null>(environment.turnstileSiteKey ? null : 'dev');

  // 2FA state - show 2FA UI instead of login form
  readonly showTwoFaUI = signal(false);
  readonly isTwoFaSetupMode = signal(true);
  readonly isQrCodeLoading = signal(false);

  // 2FA data
  readonly userId = signal<number | null>(null);
  readonly userEmail = signal('');
  readonly userType = signal('');
  readonly twoFaEnabled = signal(false);
  readonly qrCode = signal('');
  readonly secretKey = signal('');
  readonly token = signal('');
  readonly resendTimer = signal('');
  readonly showResendLink = signal(false);

  // 2FA forms
  readonly otpForm = this.formBuilder.nonNullable.group({
    emailOtp: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]],
    authOtp: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]],
  });

  readonly verifyOtpForm = this.formBuilder.nonNullable.group({
    authOtp: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]],
  });

  private intervalId: any;

  readonly loginForm = this.formBuilder.nonNullable.group({
    email: [this.authService.getStoredUserEmail(), [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  ngAfterViewInit(): void {
    if (environment.turnstileSiteKey) this.loadTurnstileScript();
    if (environment.googleClientId) this.initGoogleButton();
  }

  private initGoogleButton(): void {
    setTimeout(() => {
      const container = document.getElementById('google-btn-container');
      if (container) {
        this.authService.renderGoogleButton(
          container,
          (googleResult: GoogleAuthResult) => this.handleGoogleSuccess(googleResult),
          () => {
            if (!this.turnstileToken()) {
              this.toastService.error('Please complete the security verification first');
            }
          },
        );
      }
    }, 200);
  }

  handleGoogleSuccess(googleResult: GoogleAuthResult): void {
    const token = this.turnstileToken();
    if (!token) {
      this.toastService.error('Please complete the security verification first');
      return;
    }

    this.isSubmitting.set(true);

    this.authService
      .loginWithGoogleAuthResult(googleResult, token)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.isSubmitting.set(false);

          if (result.requires2fa) {
            this.userEmail.set(result.user.email);
            this.userId.set(result.userId || null);
            this.userType.set(result.userType || 'admin');
            this.twoFaEnabled.set(result.twoFaEnabled || false);
            this.showTwoFaUI.set(true);
            this.initTwoFaFlow();
          } else {
            this.toastService.success(result.message || 'Logged in successfully');
            void this.router.navigate([this.authService.getRedirectUrl(result.userType || result.user?.type)]);
          }
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message || 'Google sign-in failed');
          this.turnstileToken.set(environment.turnstileSiteKey ? null : 'dev');
          if (window.turnstile) {
            window.turnstile.reset();
          }
        },
      });
  }

  private loadTurnstileScript(): void {
    if (window.turnstile) {
      this.renderTurnstileWidget();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.onload = () => {
      this.renderTurnstileWidget();
    };
    document.head.appendChild(script);
  }

  private renderTurnstileWidget(): void {
    const turnstile = window.turnstile;
    if (!turnstile || !environment.turnstileSiteKey) {
      return;
    }

    // Wait for the DOM to be ready
    setTimeout(() => {
      const container = document.getElementById('turnstile-widget');
      if (container && !container.hasChildNodes()) {
        turnstile.render('#turnstile-widget', {
          sitekey: environment.turnstileSiteKey,
          callback: (token: string) => this.onTurnstileVerified(token),
          'error-callback': () => this.onTurnstileError(),
        });
      }
    }, 100);
  }

  onTurnstileVerified(token: string): void {
    this.turnstileToken.set(token);
  }

  onTurnstileError(): void {
    this.turnstileToken.set(null);
  }

  togglePasswordVisibility(): void {
    this.isPasswordVisible.update((isVisible) => !isVisible);
  }

  /** Logs in via /login-user with email/password and Turnstile token. */
  submit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const token = this.turnstileToken() || (!environment.turnstileSiteKey ? 'dev' : null);
    if (!token) {
      this.toastService.error('Please complete the security verification');
      return;
    }

    this.isSubmitting.set(true);
    const { email, password } = this.loginForm.getRawValue();

    this.authService.login(email, password, token).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.isSubmitting.set(false);

        if (result.requires2fa) {
          // Handle 2FA flow for admin users
          this.userEmail.set(email);
          this.userId.set(result.userId || null);
          this.userType.set(result.userType || 'admin');
          this.twoFaEnabled.set(result.twoFaEnabled || false);
          this.showTwoFaUI.set(true);
          this.initTwoFaFlow();
        } else {
          // Normal login flow (client users or admin without 2FA requirement)
          this.toastService.success(result.message || 'Logged in successfully');
          void this.router.navigate([this.authService.getRedirectUrl(result.userType || result.user?.type)]);
        }
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message || 'Login failed');
        this.turnstileToken.set(environment.turnstileSiteKey ? null : 'dev');
        // Reset Turnstile widget if it exists
        if (window.turnstile) {
          window.turnstile.reset();
        }
      },
    });
  }

  /** Initialize 2FA flow - setup or verification */
  initTwoFaFlow(): void {
    const userId = this.userId();
    const email = this.userEmail();

    if (!userId || !email) {
      this.toastService.error('User ID or email not found for 2FA');
      return;
    }

    // Check if user needs to setup 2FA or verify existing 2FA
    if (!this.twoFaEnabled()) {
      // First time setup
      this.isTwoFaSetupMode.set(true);
      this.isQrCodeLoading.set(true);

      // First call reset-login-otp, then admin-setup-2fa
      this.authService.resetLoginOtp(userId).pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap(() => this.authService.setupAdmin2FA(userId, email))
      ).subscribe({
        next: (response) => {
          this.qrCode.set(response.qr_code || '');
          this.secretKey.set(response.secret_key || '');
          this.token.set(response.token || '');
          this.isQrCodeLoading.set(false);
          if (response.timer) {
            this.startTimer(response.timer);
          }
        },
        error: (error: Error) => {
          this.isQrCodeLoading.set(false);
          this.toastService.error(error.message || 'Failed to setup 2FA');
          this.showTwoFaUI.set(false);
        },
      });
    } else {
      // Already enabled - show verification mode
      this.isTwoFaSetupMode.set(false);
    }
  }

  /** Start countdown timer */
  startTimer(apiTime: number): void {
    this.stopTimer();
    let time = apiTime * 60; // Convert minutes to seconds
    this.showResendLink.set(false);

    this.intervalId = setInterval(() => {
      if (time > 0) {
        const minutes = Math.floor(time / 60);
        const seconds = time % 60;
        this.resendTimer.set(`${this.padZero(minutes)} : ${this.padZero(seconds)}`);
        time--;
      } else {
        this.stopTimer();
        this.resendTimer.set('Otp expired');
        this.showResendLink.set(true);
      }
    }, 1000);
  }

  /** Stop countdown timer */
  stopTimer(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /** Pad zero for timer display */
  padZero(num: number): string {
    return num < 10 ? `0${num}` : String(num);
  }

  /** Handle OTP input changes */
  onOtpChange(event: any, field: 'emailOtp' | 'authOtp'): void {
    const value = event;
    if (field === 'emailOtp') {
      this.otpForm.controls.emailOtp.setValue(value);
    } else {
      this.otpForm.controls.authOtp.setValue(value);
    }
  }

  /** Handle verification OTP input changes */
  onVerifyOtpChange(event: any): void {
    this.verifyOtpForm.controls.authOtp.setValue(event);

    if (String(event).length === 6 && this.verifyOtpForm.valid && !this.isSubmitting()) {
      this.verifyfa();
    }
  }

  /** Get QR code image URL */
  getQrCodeImageUrl(qrCode: string): string {
    if (!qrCode) return '';
    if (qrCode.startsWith('data:image')) {
      return qrCode;
    }
    return `data:image/png;base64,${qrCode}`;
  }

  /** Copy secret key to clipboard */
  copySecretKey(): void {
    const secretKey = this.secretKey();
    if (secretKey) {
      navigator.clipboard.writeText(secretKey).then(
        () => {
          this.toastService.success('Secret key copied to clipboard');
        },
        () => {
          this.toastService.error('Failed to copy secret key');
        }
      );
    }
  }

  /** Activate 2FA (setup mode) */
  activefa(): void {
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    const { emailOtp, authOtp } = this.otpForm.getRawValue();
    const currentDateTime = new Date().toISOString();

    const verifyPayload: AdminVerify2FAPayload = {
      user_id: this.userId()!,
      token: this.token(),
      activate: true,
      otp: emailOtp,
      auth_otp: authOtp,
      time: currentDateTime,
    };

    this.authService.verifyAdmin2FA(verifyPayload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response: AdminVerify2FAResponse) => {
        this.isSubmitting.set(false);

        if (response.code === 0 && response.status) {
          this.toastService.success('2FA setup successful!');
          this.completeLoginAfter2FA({
            success: true,
            name: response.name,
            email: response.email,
            login_token: response.login_token,
            userId: this.userId(),
          });
        }
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message || '2FA setup failed');
      },
    });
  }

  /** Verify 2FA (verification mode) */
  verifyfa(): void {
    if (this.verifyOtpForm.invalid) {
      this.verifyOtpForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    const { authOtp } = this.verifyOtpForm.getRawValue();
    const currentDateTime = new Date().toISOString();

    const verifyPayload: AdminVerify2FAPayload = {
      user_id: this.userId()!,
      token: this.token() || '',
      activate: false,
      otp: '',
      auth_otp: authOtp,
      time: currentDateTime,
    };

    this.authService.verifyAdmin2FA(verifyPayload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response: AdminVerify2FAResponse) => {
        this.isSubmitting.set(false);

        if (response.code === 0 && response.status) {
          this.toastService.success('2FA verification successful!');
          this.completeLoginAfter2FA({
            success: true,
            name: response.name,
            email: response.email,
            login_token: response.login_token,
            userId: this.userId(),
          });
        }
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message || '2FA verification failed');
      },
    });
  }

  /** Close 2FA UI and go back to login */
  closeTwoFa(): void {
    this.showTwoFaUI.set(false);
    this.stopTimer();
    this.turnstileToken.set(null);
    if (window.turnstile) {
      window.turnstile.reset();
    }
  }

  /** Resend OTP (setup mode) */
  resendOtp(): void {
    const userId = this.userId();

    if (!userId) {
      this.toastService.error('User ID not found');
      return;
    }

    this.isSubmitting.set(true);

    // First call reset-login-otp, then admin-send-otp
    this.authService.resetLoginOtp(userId).pipe(
      takeUntilDestroyed(this.destroyRef),
      switchMap(() => this.authService.sendOtp(userId))
    ).subscribe({
      next: (response: SendOtpResponse) => {
        this.isSubmitting.set(false);
        this.toastService.success('OTP resent successfully');

        // Update token with latest from admin-send-otp response
        if (response.token) {
          this.token.set(response.token);
        }

        if (response.timer !== undefined) {
          this.startTimer(response.timer);
        }
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message || 'Failed to resend OTP');
      },
    });
  }

  /** Complete login after successful 2FA verification */
  async completeLoginAfter2FA(result: any): Promise<void> {
    const userId = this.userId();
    if (!userId) {
      this.toastService.error('User ID not found for completing login');
      return;
    }

    try {
      const user = await this.authService.completeAdmin2FALogin(result, userId);
      void this.router.navigate([this.authService.getRedirectUrl(this.userType() || user?.type)]);
    } catch (error: any) {
      this.toastService.error(error.message || 'Failed to complete login after 2FA');
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }
}
