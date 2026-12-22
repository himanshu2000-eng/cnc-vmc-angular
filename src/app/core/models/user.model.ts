import { AccessRights } from './auth.model';

export type UserRole = string;

export interface MyProfile {
  id: number;
  name: string;
  email: string;
  mobile_number: string | null;
  street: string | null;
  city_id: number | null;
  city_name: string | null;
  state_id: number | null;
  state_name: string | null;
  country_id: number | null;
  country_name: string | null;
  image_url: string | null;
  user_role_id: number;
  user_role_name: string;
  reporting_company_name?: string | null;
  reporting_phone?: string | null;
  reporting_email?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_logo_id?: number | null;
  reporting_logo_url?: string | null;
  reporting_watermark_logo_id?: number | null;
  reporting_watermark_logo_url?: string | null;
  reporting_theme_color?: string | null;
  reporting_label_color?: string | null;
  reporting_value_color?: string | null;
  reporting_table_header_color?: string | null;
  reporting_street?: string | null;
  reporting_city_id?: number | null;
  reporting_city_name?: string | null;
  reporting_state_id?: number | null;
  reporting_state_name?: string | null;
  reporting_country_id?: number | null;
  reporting_country_name?: string | null;
  reporting_pincode?: string | null;
}

export interface GetMyProfileResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: MyProfile | null;
}

export function formatProfileImageUrl(imageUrl: string | null | undefined): string | null {
  const url = imageUrl?.trim() || '';
  return url || null;
}

/**
 * App user model.
 * id, industryId, and stationName are no longer provided by POST /login-user
 * and must be fetched separately or stored locally.
 */
export interface User {
  id: string;
  name: string;
  email: string;
  /** Mapped from API `role`. */
  role: UserRole;
  /** Stored locally (not from login response). */
  stationName: string;
  /** Stored locally (not from login response). */
  industryId: number | null;
  /**
   * Mapped from API `login_token` (decrypted).
   * Used once after login to persist interceptor token; omitted from stored user JSON.
   */
  authorizeToken: string;
  /** User type: 'admin' or 'client' */
  type?: string;
  /** Permissions returned by GET /get-access-rights after login. */
  accessRights?: AccessRights;
  /** Formatted profile image URL from GET /get-my-profile. */
  profileImageUrl?: string | null;
  /** User profile data from GET /get-my-profile. */
  profile?: MyProfile | null;
}
