export interface ClientTaxListItem {
  id: number;
  name: string;
  percentage: number;
  type_id?: number | null;
  type_name?: string | null;
  industry_id?: number | null;
  is_system_tax: boolean;
  is_active?: boolean;
  is_vat?: boolean;
  min_unit_tax?: number | null;
  account_id?: number | null;
  account_name?: string | null;
}

export interface ClientTaxFormData {
  id: number;
  name: string;
  percentage: number;
  type_id?: number | null;
  type_name?: string | null;
  is_active?: boolean;
  is_vat?: boolean;
  min_unit_tax?: number | null;
  account_id?: number | null;
  account_name?: string | null;
}

export interface ClientTaxTypeDropdownItem {
  id: number;
  name: string;
}

export interface GetClientTaxListPayload {
  id?: number | null;
  type_id?: number | null;
  search_word?: string | null;
  column?: string | null;
  page?: number | null;
  limit?: number | null;
}

export interface GetClientTaxListResponse {
  code: number;
  status: boolean;
  message?: string;
  data: ClientTaxListItem[];
  total_records?: number;
  total_pages?: number;
  page_size?: number;
}

export interface GetClientTaxFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data: ClientTaxFormData;
}

export interface GetClientTaxTypeDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data: ClientTaxTypeDropdownItem[];
}

export interface CreateClientTaxPayload {
  name: string;
  percentage: number;
  type_id: number | null;
  is_active: boolean;
  is_vat: boolean;
  min_unit_tax?: number | null;
  account_id?: number | null;
}

export interface UpdateClientTaxPayload {
  id: number;
  name?: string | null;
  percentage?: number | null;
  type_id?: number | null;
  is_active?: boolean | null;
  is_vat?: boolean | null;
  min_unit_tax?: number | null;
  account_id?: number | null;
}

export interface ClientTaxMutationResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
  };
}
