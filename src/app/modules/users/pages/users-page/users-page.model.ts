/**
 * Fuel-station user (Fuelstation Users) API contracts — snake_case matches live API.
 *
 * POST create/update request shapes are CONFIRMED from Postman.
 * GET delete-user/{rec_id} is the current delete endpoint.
 * GET list / dropdown response shapes are now CONFIRMED from live API responses.
 *
 * user_role_name is the role field returned in the list API response (e.g., "Admin", "Jenil").
 * The role type is flexible to accommodate various role names from the API.
 */

export type FuelstationUserRole = 'filler' | 'manager' | 'admin' | string;

/**
 * Live row from POST /get-user-list response data[].
 * CONFIRMED live keys: id, name, email, mobile_number, user_role_name, street, city, state_id, is_active,
 * type_id, type_name, user_role_id, country_id, is_dealer, is_fuel_vendor, is_fuel_customer, industry_id, fuel_station_name, system_admin_user.
 */

import type { LogoDocument } from '../../../../shared/components/logo-upload/logo-upload.model';

export type Document = LogoDocument;
export interface FuelstationUserListApiItem {
  id: number;
  name: string;
  email: string;
  mobile_number?: string | null;
  user_role_name?: FuelstationUserRole | string;
  street?: string | null;
  city?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  state_id?: number | null;
  is_active?: boolean;
  type_id?: number;
  type_name?: string;
  user_role_id?: number;
  country_id?: number | null;
  is_dealer?: boolean;
  is_fuel_vendor?: boolean;
  is_fuel_customer?: boolean;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  system_admin_user?: string | null;
  '2fa'?: boolean;
  two_fa?: boolean;
  two_factor_authentication?: boolean;
  is_2fa?: boolean;
  is_2fa_active?: boolean;
  two_fa_enabled?: boolean;
  image_url?: string | null;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
}

/** POST /admin-deactivate-2fa request payload */
export interface AdminDeactivate2FARequest {
  user_id: number;
}

/** POST /admin-deactivate-2fa response */
export interface AdminDeactivate2FAResponse {
  code: number;
  status: boolean;
  message?: string;
}

/** POST /create-user — new API for creating users. */
export interface CreateUserRequest {
  document?: LogoDocument | null;
  name: string;
  email: string;
  mobile_number: string | null;
  industry_id: number | null;
  user_role_id: number | null;
  street: string | null;
  state_id: number | null;
  city_id?: number | null;
  account_receivable_id?: number | null;
  account_payable_id?: number | null;
  is_active: boolean;
  is_dealer: boolean;
  is_fuel_customer: boolean;
  is_fuel_vendor: boolean;
  is_super_user: boolean;
}

/** Service input before mapping to the exact API payload. */
export interface CreateUserInput {
  document?: LogoDocument | null;
  name: string;
  email: string;
  mobile_number?: string;
  industry_id?: number | null;
  user_role_id?: number | null;
  street?: string;
  city_id?: number | null;
  state_id?: number | null;
  is_active?: boolean;
  is_dealer?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_super_user?: boolean;
}

/** POST /create-user response. */
export interface CreateUserResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id?: number } | null;
}

/**
 * POST /update-user — new API for updating users.
 * Uses user_role (string) instead of user_role_id (number).
 * Does not include email or industry_id.
 */
export interface UpdateUserRequest {
  id: number;
  name?: string | null;
  email?: string | null;
  mobile_number?: string | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  user_role_id?: number | null;
  user_role?: string | null;
  account_receivable_id?: number | null;
  account_payable_id?: number | null;
  is_active?: boolean | null;
  is_dealer?: boolean | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
  is_super_user?: boolean | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
  reporting_company_name?: string | null;
  reporting_phone?: string | null;
  reporting_email?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_theme_color?: string | null;
  reporting_label_color?: string | null;
  reporting_value_color?: string | null;
  reporting_table_header_color?: string | null;
  reporting_logo?: LogoDocument | null;
  reporting_watermark_logo?: LogoDocument | null;
  reporting_street?: string | null;
  reporting_state_id?: number | null;
  reporting_city_id?: number | null;
  reporting_pincode?: string | null;
  reporting_country_id?: number | null;
}

export interface UpdateUserResponse {
  code: number;
  status: boolean;
  message?: string;
}

/** POST /admin-update-mobile-user-profile | /client-update-mobile-user-profile — body matches LogoDocument. */
export interface UpdateMobileUserProfileRequest {
  base64_data: string;
  content_type: string;
  filename: string;
  id: number;
}

export interface UpdateMobileUserProfileResponse {
  code: number;
  status: boolean;
  message?: string;
}

/**
 * GET /delete-user/{rec_id} — delete user response.
 * Response: { code, status, message }.
 */
export interface DeleteFuelstationUserResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface GetUserRoleDropdownListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: { id: number; name: string }[];
}

/**
 * POST /get-user-list — new API for paginated user list with search.
 * Replaces GET /get-fuelstation-user/{fuelStationId}
 */
export interface GetUserListRequest {
  search_word?: string;
  column?: string;
  page: number;
  limit?: number;
  active?: boolean;
}

export interface GetUserListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page_size: number;
  data: FuelstationUserListApiItem[];
}

/** GET /get-mobile-user-form/{rec_id} — full mobile-user details. */
export interface MobileUserFormData {
  id: number;
  name: string | null;
  email: string | null;
  mobile_number: string | null;
  user_role_id: number | null;
  user_role_name: string | null;
  street: string | null;
  city_id: number | null;
  city_name: string | null;
  state_id: number | null;
  state_name: string | null;
  country_id: number | null;
  country_name: string | null;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
  is_active: boolean;
  total_due_amount: number | null;
  image_url?: string | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
  reporting_company_name?: string | null;
  reporting_phone?: string | null;
  reporting_email?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_theme_color?: string | null;
  reporting_label_color?: string | null;
  reporting_value_color?: string | null;
  reporting_table_header_color?: string | null;
  reporting_logo_id?: number | null;
  reporting_logo_url?: string | null;
  reporting_watermark_logo_id?: number | null;
  reporting_watermark_logo_url?: string | null;
  reporting_street?: string | null;
  reporting_state_id?: number | null;
  reporting_state_name?: string | null;
  reporting_city_id?: number | null;
  reporting_city_name?: string | null;
  reporting_pincode?: string | null;
  reporting_country_id?: number | null;
  reporting_country_name?: string | null;
}

export interface GetMobileUserFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: MobileUserFormData;
}

/** Mobile-user to fuel-station relationship returned by the detail page table. */
export interface MobileUserFuelStationRelation {
  id: number;
  industry_id: number;
  fuel_station_name: string | null;
  mobile_user_id: number;
  mobile_user_name: string | null;
  user_role_id: number;
  user_role_name: string | null;
}

export interface GetMobileUserFuelStationRelationsRequest {
  limit: number;
  mobile_user_id: number;
  page: number;
  user_id: number;
}

export interface GetMobileUserFuelStationRelationsResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: MobileUserFuelStationRelation[];
}

export interface CreateMobileUserFuelStationRelationRequest {
  industry_id: number;
  mobile_user_id: number;
  user_role_id: number;
}

export interface CreateMobileUserFuelStationRelationResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

export interface DeleteMobileUserFuelStationRelationResponse {
  code: number;
  status: boolean;
  message?: string;
}
export interface StationUserListItem {
  id?: string;
  name?: string;
  email?: string;
  mobile_number?: string;
  role?: FuelstationUserRole;
  user_role_id?: number;
  is_active?: boolean;
  state_id?: number;
  city?: string;
  city_id?: number | null;
  city_name?: string | null;
  street?: string;
  two_fa?: boolean;
  is_dealer?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_super_user?: boolean;
  image_url?: string | null;
}
