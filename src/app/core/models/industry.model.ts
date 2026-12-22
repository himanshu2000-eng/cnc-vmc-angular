import type { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';

export interface Industry {
  id: number;
  name: string;
  fuel_company_id?: number | null;
  fuel_company_name: string | null;
  debit_invoice_code: string | null;
  daily_invoice_code: string | null;
  browser_debit_invoice_code: string | null;
  browser_public_sales_invoice_code: string | null;
  day_start_time: string | number | null;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  image_url?: string | null;
  has_active_subscription?: boolean;
  has_customer_coa?: boolean;
}

export interface IndustryListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page_size: number;
  data?: Industry[];
}

export interface IndustryListRequest {
  column?: string;
  limit?: number;
  page: number;
  search_word?: string;
}

export interface CreateIndustryRequest {
  browser_debit_invoice_code?: string | null;
  browser_public_sales_invoice_code?: string | null;
  daily_invoice_code?: string | null;
  day_start_time?: string | number | null;
  debit_invoice_code?: string | null;
  document?: LogoDocument | null;
  fuel_company_id?: number | null;
  user_id?: number;
  name: string;
  street: string | null;
  city_id: number | null;
  state_id: number | null;
}

export interface UpdateIndustryRequest {
  res_id: number;
  browser_debit_invoice_code?: string | null;
  browser_public_sales_invoice_code?: string | null;
  daily_invoice_code?: string | null;
  day_start_time?: string | number | null;
  debit_invoice_code?: string | null;
  document?: LogoDocument | null;
  fuel_company_id?: number | null;
  user_id?: number;
  name?: string;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
}

export interface IndustryFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: Partial<
    Pick<
      Industry,
      | 'id'
      | 'name'
      | 'fuel_company_id'
      | 'fuel_company_name'
      | 'debit_invoice_code'
      | 'daily_invoice_code'
      | 'browser_debit_invoice_code'
      | 'browser_public_sales_invoice_code'
      | 'day_start_time'
      | 'street'
      | 'city_id'
      | 'city_name'
      | 'state_id'
      | 'state_name'
      | 'image_url'
      | 'has_active_subscription'
      | 'has_customer_coa'
    >
  >;
}

export interface IndustryMutationResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface IndustryMobileUserRelation {
  id: number;
  industry_id: number;
  industry_name: string | null;
  mobile_user_id: number;
  mobile_user_name: string | null;
  user_role_id: number;
  user_role_name: string | null;
}

export interface IndustryMobileUserRelationListRequest {
  industry_id: number;
  limit: number;
  page: number;
}

export interface IndustryMobileUserRelationListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page_size: number;
  data?: IndustryMobileUserRelation[];
}

export interface GetIndustryRoleDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id: number; name: string }[];
}

export interface GetIndustryStateDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id: number; name: string }[];
}

export interface GetIndustryCityDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id: number; name: string; state_id?: number | null }[];
}

export interface CreateIndustryUserRequest {
  city_id: number | null;
  email: string;
  industry_id: number;
  is_active: boolean;
  is_dealer: boolean;
  is_fuel_customer: boolean;
  is_fuel_vendor: boolean;
  is_super_user: boolean;
  mobile_number: string | null;
  name: string;
  state_id: number | null;
  street: string | null;
  user_role_id: number;
}

export interface CreateIndustryUserResponse {
  code?: number;
  status: boolean;
  message?: string;
}

export interface UpdateIndustryUserRequest {
  id: number;
  name?: string | null;
  mobile_number?: string | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  user_role_id?: number | null;
  is_active?: boolean | null;
  is_dealer?: boolean | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
  is_super_user?: boolean | null;
}

export interface UpdateIndustryUserResponse {
  code?: number;
  status: boolean;
  message?: string;
}

export interface DeleteIndustryUserRequest {
  user_id: number;
  industry_id: number;
}

export interface DeleteIndustryUserResponse {
  code?: number;
  status: boolean;
  message?: string;
}

export interface IndustryDropdownListRequest {
  search_word: string;
}

export interface IndustryDropdownListResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: Industry[];
}
