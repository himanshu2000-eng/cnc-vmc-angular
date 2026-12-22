export interface SendForgotPasswordPayload {
  email: string;
  url: string;
  turnstile_token?: string;
}

export interface SendForgotPasswordResponse {
  code?: number;
  status?: boolean;
  message?: string;
  token?: string;
  data?: Record<string, unknown>;
}

export interface HeroFeature {
  icon: string;
  text: string;
}

export interface TrustStat {
  value: string;
  label: string;
  icon: string;
}

export interface Feature {
  icon: string;
  title: string;
  description: string;
}

export interface HowItWorksStep {
  step: number;
  icon: string;
  title: string;
  description: string;
}

export interface Benefit {
  icon: string;
  title: string;
  description: string;
  stat?: string;
  statLabel?: string;
}

export interface Testimonial {
  quote: string;
  ownerName: string;
  stationName: string;
  cityName: string;
  rating: number;
}

export interface PricingPlan {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  highlighted: boolean;
}

export interface DashboardMetric {
  label: string;
  value: string;
  change: string;
  isPositive: boolean;
}

/** Exact live shape of POST /login-user (flat response, no data wrapper). */
export interface LoginApiResponse {
  code: number;
  status: boolean;
  message: string;
  '2fa': boolean;
  two_factor_authentication: boolean; // Flag for 2FA status
  id: number; // User ID for 2FA operations
  name: string; // encrypted
  email: string; // encrypted
  login_token: string; // encrypted
  role: string;
  type: string; // 'admin' or 'client' - determines 2FA requirement
}

/** Live response shape of GET /get-access-rights. */
export interface AccessRights {
  code: number;
  status: boolean;
  role_id: number;
  user_id: number;
  role_name: string;
  user_name: string;
  user_type: string;
  is_super_user: boolean;
  industry_id: number | null;
  subscription_mobile_user_id?: number | null;
  [permission: string]: boolean | number | string | null | undefined;
}

export type PermissionMap = Record<string, boolean>;

/** NEW Admin 2FA Setup Request - POST /admin-setup-2fa */
export interface AdminSetup2FARequest {
  request: string; // Encrypted JSON string
}

/** NEW Admin 2FA Setup Payload (internal, before encryption) */
export interface AdminSetup2FAPayload {
  user_id: number;
  email: string;
}

/** NEW Admin 2FA Setup Response - POST /admin-setup-2fa */
export interface AdminSetup2FAResponse {
  code: number;
  status: boolean;
  message: string;
  qr_code?: string; // Base64 encoded QR code
  secret_key?: string; // Manual entry key
  token?: string; // Temporary token for verification
  timer?: number; // Countdown timer in minutes
}

/** Reset Login OTP Response - POST /reset-login-otp */
export interface ResetLoginOtpResponse {
  code: number;
  status: boolean;
  message: string;
}

/** Send OTP Response - POST /admin-send-otp */
export interface SendOtpResponse {
  code: number;
  status: boolean;
  message: string;
  timer?: number; // Countdown timer in minutes
  token?: string; // New token for verification
}

/** NEW Admin 2FA Verify Request - POST /admin-verify-2fa */
export interface AdminVerify2FARequest {
  request: string; // Encrypted JSON string
}

/** NEW Admin 2FA Verify Payload (internal, before encryption) */
export interface AdminVerify2FAPayload {
  user_id: number;
  token: string;
  activate: boolean;
  otp: string;
  auth_otp: string;
  time: string | number;
}

/** NEW Admin 2FA Verify Response - POST /admin-verify-2fa */
export interface AdminVerify2FAResponse {
  code: number;
  status: boolean;
  message?: string;
  name?: string; // Encrypted name
  email?: string; // Encrypted email
  login_token?: string; // Encrypted login token
}

// --- Google Auth Types ---

export interface GoogleAuthResult {
  email: string;
  authToken: string; // Google ID token or Access token
}

export interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

export interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

export interface GoogleAccountsOauth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
}

export interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  prompt: (notification?: (notification: any) => void) => void;
  renderButton: (
    parent: HTMLElement,
    options?: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: string | number;
      locale?: string;
      click_listener?: () => void;
    }
  ) => void;
}
