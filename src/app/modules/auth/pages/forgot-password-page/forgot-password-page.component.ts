import { ChangeDetectionStrategy, Component, DestroyRef, AfterViewInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { environment } from '../../../../../environments/environment';
import { ErpLayoutService } from '../../../../layout/components/erp-layout/erp-layout.service';

@Component({
  selector: 'app-forgot-password-page',
  templateUrl: './forgot-password-page.component.html',
  styleUrl: './forgot-password-page.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPageComponent implements AfterViewInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly erpLayoutService = inject(ErpLayoutService);

  readonly bgDecorIcons = this.erpLayoutService.bgDecorIcons;
  readonly currentYear = new Date().getFullYear();
  readonly isSubmitting = signal(false);
  readonly turnstileToken = signal<string | null>(environment.turnstileSiteKey ? null : 'dev');

  readonly forgotPasswordForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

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
    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched();
      return;
    }

    const token = this.turnstileToken();
    if (!token) {
      this.toastService.error('Please complete the security verification');
      return;
    }

    this.isSubmitting.set(true);
    const { email } = this.forgotPasswordForm.getRawValue();
    const resetUrl = `${window.location.origin}/reset-password`;

    this.authService
      .sendForgotPasswordLink({
        email: email.trim(),
        url: resetUrl,
        turnstile_token: token,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          this.toastService.success(response.message?.trim() || 'Reset password link sent');
          void this.router.navigate(['/login']);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message || 'Failed to send reset link');
          this.turnstileToken.set(null);
          if (window.turnstile) {
            window.turnstile.reset();
          }
        },
      });
  }
}
