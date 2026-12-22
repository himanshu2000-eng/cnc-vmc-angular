import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AUTH_TOKEN_KEY } from '../utils/storage-keys';

const PUBLIC_API_PATHS = [
  '/login-user',
  '/forgot-password',
  '/send-forgot-password-link',
  '/reset-password',
  '/check-valid-subscription-code',
  '/admin-setup-2fa',
  '/admin-verify-2fa',
  '/admin-send-otp',
  '/reset-login-otp',
];

/**
 * Attaches encrypted `auth-token` on authenticated API requests.
 * Value comes from login response `data.authorize_token` stored in localStorage.
 */
export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(environment.APIUrl)) {
    return next(request);
  }

  const isPublicApi = PUBLIC_API_PATHS.some((publicPath) => request.url.includes(publicPath));
  if (isPublicApi) {
    return next(request);
  }

  const authenticationToken = localStorage.getItem(AUTH_TOKEN_KEY)?.trim() || '';
  if (!authenticationToken) {
    return next(request);
  }

  const authenticatedRequest = request.clone({
    setHeaders: { 'auth-token': authenticationToken },
  });

  return next(authenticatedRequest);
};
