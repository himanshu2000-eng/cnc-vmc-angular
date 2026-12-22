export interface ResetPasswordPayload {
  token: string;
  password: string;
  confirm_password: string;
  turnstile_token: string;
}

export interface ResetPasswordResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: Record<string, unknown>;
}
