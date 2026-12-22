import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, AfterViewInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ResetPasswordService } from './reset-password-page.service';
import { ToastService } from '../../../../core/services/toast.service';
import { environment } from '../../../../../environments/environment';
import { ErpLayoutService } from '../../../../layout/components/erp-layout/erp-layout.service';
import {
  ResetPasswordResponse,
} from './reset-password-page.model';

declare global {
  interface Window {
    turnstile?: {
      render: (container: string | HTMLElement, options: any) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
      getResponse: (widgetId: string) => string;
    };
  }
}

@Component({
  selector: 'app-reset-password-page',
  templateUrl: './reset-password-page.component.html',
  styleUrl: './reset-password-page.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordPageComponent implements OnInit, AfterViewInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly resetPasswordService = inject(ResetPasswordService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly erpLayoutService = inject(ErpLayoutService);

  readonly bgDecorIcons = this.erpLayoutService.bgDecorIcons;
  readonly currentYear = new Date().getFullYear();
  readonly isSubmitting = signal(false);
  readonly turnstileToken = signal<string | null>(environment.turnstileSiteKey ? null : 'dev');
  readonly isPasswordVisible = signal(false);
  readonly isConfirmPasswordVisible = signal(false);

  readonly resetPasswordForm = this.formBuilder.nonNullable.group({
    token: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm_password: ['', [Validators.required]],
  });

  togglePasswordVisibility(): void {
    this.isPasswordVisible.update((v) => !v);
  }

  toggleConfirmPasswordVisibility(): void {
    this.isConfirmPasswordVisible.update((v) => !v);
  }

  ngOnInit(): void {
    this.extractToken();
    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (params['token']) {
        this.resetPasswordForm.controls.token.setValue(params['token'].trim());
      }
    });
    this.route.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (params['token']) {
        this.resetPasswordForm.controls.token.setValue(params['token'].trim());
      }
    });
  }

  private extractToken(): void {
    let token: string | null = null;

    // 1. Angular route queryParamMap (?token=...)
    token = this.route.snapshot.queryParamMap.get('token');

    // 2. URLSearchParams from window.location.search (?token=...)
    if (!token && typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        token = urlParams.get('token');
      } catch {
        // ignore
      }
    }

    // 3. Angular route paramMap (:token)
    if (!token) {
      token = this.route.snapshot.paramMap.get('token');
    }

    // 4. Fallback regex match for token in URL (handles /reset-password&token=...)
    if (!token && typeof window !== 'undefined') {
      try {
        const fullUrl = decodeURIComponent(window.location.href);
        const tokenMatch = fullUrl.match(/token(?:=|\s|%3D|:)+([a-zA-Z0-9_\-\.]+)/i);
        if (tokenMatch && tokenMatch[1]) {
          token = tokenMatch[1];
        }
      } catch {
        // ignore
      }
    }

    // 5. Fallback: Token received from send-forgot-password-link API response
    if (!token) {
      token = this.resetPasswordService.getPendingResetToken();
    }

    if (token) {
      this.resetPasswordForm.controls.token.setValue(token.trim());
    }
  }

  ngAfterViewInit(): void {
    if (environment.turnstileSiteKey) this.loadTurnstileScript();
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

  submit(): void {
    const values = this.resetPasswordForm.getRawValue();

    if (!values.token) {
      this.toastService.error('Reset password token is missing. Please open the link received in your email.');
      return;
    }

    if (this.resetPasswordForm.invalid) {
      this.resetPasswordForm.markAllAsTouched();
      return;
    }

    if (values.password !== values.confirm_password) {
      this.toastService.error('Passwords do not match');
      return;
    }

    const token = this.turnstileToken();
    if (!token) {
      this.toastService.error('Please complete the security verification');
      return;
    }

    this.isSubmitting.set(true);

    this.resetPasswordService
      .resetPassword({
        token: values.token.trim(),
        password: values.password,
        confirm_password: values.confirm_password,
        turnstile_token: token,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: ResetPasswordResponse) => {
          this.isSubmitting.set(false);
          this.toastService.success(response.message?.trim() || 'Password reset successfully');
          void this.router.navigate(['/login']);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message || 'Failed to reset password');
          this.turnstileToken.set(null);
          if (window.turnstile) {
            window.turnstile.reset();
          }
        },
      });
  }
}
