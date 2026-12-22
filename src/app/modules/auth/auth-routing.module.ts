import { NgModule } from '@angular/core';
import { RouterModule, Routes, UrlMatcher, UrlSegment, UrlMatchResult } from '@angular/router';
import { unauthGuard } from '../../core/guards/auth.guard';
import { LoginPageComponent } from './pages/login-page/login-page.component';
import { ForgotPasswordPageComponent } from './pages/forgot-password-page/forgot-password-page.component';
import { ResetPasswordPageComponent } from './pages/reset-password-page/reset-password-page.component';

export const resetPasswordMatcher: UrlMatcher = (segments: UrlSegment[]): UrlMatchResult | null => {
  if (segments.length > 0) {
    const firstSegment = segments[0].path.toLowerCase();
    if (
      firstSegment === 'reset-password' ||
      firstSegment === 'reset_password' ||
      firstSegment === 'resetpassword' ||
      firstSegment === 'reset-password-page' ||
      firstSegment.startsWith('reset-password') ||
      firstSegment.startsWith('reset_password') ||
      firstSegment.startsWith('resetpassword')
    ) {
      return {
        consumed: segments,
      };
    }
  }
  return null;
};

export const forgotPasswordMatcher: UrlMatcher = (segments: UrlSegment[]): UrlMatchResult | null => {
  if (segments.length > 0) {
    const firstSegment = segments[0].path.toLowerCase();
    if (
      firstSegment === 'forgot-password' ||
      firstSegment === 'forgot_password' ||
      firstSegment === 'forgotpassword' ||
      firstSegment.startsWith('forgot-password') ||
      firstSegment.startsWith('forgot_password') ||
      firstSegment.startsWith('forgotpassword')
    ) {
      return {
        consumed: segments,
      };
    }
  }
  return null;
};

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: LoginPageComponent, canActivate: [unauthGuard] },
  { matcher: forgotPasswordMatcher, component: ForgotPasswordPageComponent },
  { matcher: resetPasswordMatcher, component: ResetPasswordPageComponent },
  { path: 'register', redirectTo: 'login', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AuthRoutingModule {}
