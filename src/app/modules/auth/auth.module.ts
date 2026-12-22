import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { LayoutModule } from '../../layout/layout.module';
import { AuthRoutingModule } from './auth-routing.module';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import { LoginPageComponent } from './pages/login-page/login-page.component';
import { ForgotPasswordPageComponent } from './pages/forgot-password-page/forgot-password-page.component';
import { ResetPasswordPageComponent } from './pages/reset-password-page/reset-password-page.component';

@NgModule({
  declarations: [LoginPageComponent, ForgotPasswordPageComponent, ResetPasswordPageComponent],
  imports: [SharedModule, LayoutModule, AuthRoutingModule, NgbModule],
})
export class AuthModule {}
