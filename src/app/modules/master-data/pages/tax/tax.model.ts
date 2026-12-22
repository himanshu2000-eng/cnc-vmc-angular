export type { AdminAccountDropdownItem, GetAdminAccountDropdownResponse } from '../../../settings/pages/account-settings/account-settings.model';

export interface TaxListItem {
  id: number;
  name: string;
  percentage: number;
  is_system_tax: boolean;
  is_active?: boolean;
  is_vat?: boolean;
  min_unit_tax?: number | null;
  type_id?: number | null;
  type_name?: string | null;
  account_id?: number | null;
  account_name?: string | null;
  account_code?: string | null;
  industry_id?: number | null;
}

export interface TaxTypeDropdownItem {
  id: number;
  name: string;
}

export interface GetTaxListPayload {
  search_word?: string;
  column?: string;
  type_id?: number | null;
  page: number;
  limit?: number;
}

export interface GetTaxListResponse {
  code: number;
  status: boolean;
  message?: string;
  data: TaxListItem[];
  total_records?: number;
  total_pages?: number;
  page_size?: number;
}

export interface GetTaxTypeDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data: TaxTypeDropdownItem[];
}

export interface TaxDropdownItem {
  id: number;
  name: string;
  percentage?: number | null;
  is_vat?: boolean;
}

export interface GetTaxDropdownListResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: TaxDropdownItem[];
}

export interface CreateTaxPayload {
  name: string;
  percentage: number;
  type_id: number;
  is_active: boolean;
  is_vat: boolean;
  account_id?: number | null;
}

export interface UpdateTaxPayload {
  id: number;
  name?: string;
  percentage?: number;
  type_id?: number;
  is_active?: boolean;
  is_vat?: boolean;
  account_id?: number | null;
}

export interface TaxMutationResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
  };
}
