/**
 * POST /get-general-settings response.
 * NOTE: The data shape is unconfirmed — the example in Swagger shows generic
 * bank-related fields (name, logo_url, loan_interest_per, etc.) which may be
 * placeholder/demo data. Use Record<string, unknown> for flexibility until
 * live response confirms the actual field list for this industry app.
 */
export interface GetGeneralSettingsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: Record<string, unknown>;
}

/** Mail server configuration record from POST /get-mail-server-settings. */
export interface MailServerRecord {
  username?: string;
  has_password?: boolean;
  server?: string;
  default_sender?: string;
  port?: number;
  use_tls?: boolean;
  use_ssl?: boolean;
}

/**
 * POST /get-mail-server-settings response.
 * mail_servers[] shape is unconfirmed in Swagger — typed as unknown[] for now.
 * TODO: refine mail_servers item shape once a real response is inspected.
 */
export interface GetMailServerSettingsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    record?: MailServerRecord;
    mail_servers?: unknown[];
  };
}

/** POST /update-settings-form request payload. */
export interface UpdateSettingsFormPayload {
  name?: string | null;
  logo_url?: string | null;
  email?: string | null;
  tagline?: string | null;
  session_timeout?: number | null;
  loan_interest_per?: number | null;
  overdue_interest_per?: number | null;
  saving_interest_per?: number | null;
  grace_period?: number | null;
  username?: string | null;
  password?: string | null;
  server?: string | null;
  default_sender?: string | null;
  port?: number | null;
  use_tls?: boolean | null;
  use_ssl?: boolean | null;
}

/** POST /update-settings-form response. */
export interface UpdateSettingsFormResponse {
  code: number;
  status: boolean;
  message?: string;
}
