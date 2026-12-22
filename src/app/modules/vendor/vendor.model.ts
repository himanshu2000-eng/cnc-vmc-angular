import type { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';
export type { AdminAccountDropdownItem, GetAdminAccountDropdownResponse } from '../settings/pages/account-settings/account-settings.model';

export interface VendorListRequest {
  column?: string;
  limit?: number;
  page: number;
  search_word?: string;
}

export interface VendorListItem {
  id: number;
  name: string | null;
  email?: string | null;
  mobile_number?: string | null;
  street?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  state_id_name?: string | null;
  city_id?: number | null;
  city?: string | null;
  city_name?: string | null;
  city_id_name?: string | null;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  state?: string | null;
  image_url?: string | null;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
}

export interface VendorListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: VendorListItem[];
}

export interface CreateVendorRequest {
  document?: LogoDocument | null;
  city_id?: number | null;
  email: string;
  mobile_number?: string | null;
  name: string;
  state_id?: number | null;
  street?: string | null;
  account_receivable_id?: number | null;
  account_payable_id?: number | null;
}

export interface CreateVendorResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

export interface VendorAccountPaymentListRequest {
  limit?: number;
  page: number;
  column?: 'payment_no' | 'vendor';
  search_word: string;
  type?: 'Bill';
  from_date?: string;
  to_date?: string;
  status_ids?: number[] | null;
}

export interface VendorAccountPaymentListItem {
  id: number;
  move_id?: number | null;
  name: string | null;
  payment_date?: string | null;
  amount?: number | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  payment_type_id?: number | null;
  payment_type_name?: string | null;
  state?: string | null;
  is_out?: boolean | null;
}

export interface VendorAccountPaymentListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: VendorAccountPaymentListItem[];
}

export interface VendorDropdownItem {
  id: number;
  name: string | null;
  amount?: number | null;
  email?: string | null;
  mobile_number?: string | null;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  is_fuel_vendor?: boolean | null;
  type_name?: string | null;
}

export interface VendorDropdownListResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: VendorDropdownItem[];
}
