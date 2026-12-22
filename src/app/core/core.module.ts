import { NgModule, Optional, SkipSelf } from '@angular/core';
import { CommonModule } from '@angular/common';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { authTokenInterceptor } from './interceptors/auth-token.interceptor';
import { authErrorInterceptor } from './interceptors/auth-error.interceptor';

// --- Core Module ---
// Singleton module — imported once in AppModule.
// Provides HTTP client with auth interceptor.

@NgModule({
  imports: [CommonModule],
  providers: [provideHttpClient(withXhr(), withInterceptors([authTokenInterceptor, authErrorInterceptor]))],
})
export class CoreModule {
  constructor(@Optional() @SkipSelf() parentModule: CoreModule) {
    if (parentModule) {
      throw new Error('CoreModule is already loaded. Import it only in AppModule.');
    }
  }
}
