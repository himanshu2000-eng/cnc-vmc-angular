export interface GetAdminPaymentTypeListRequest {
  page: number;
  limit?: number;
  column?: string;
  search_word?: string;
}

export interface GetAdminPaymentTypeListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: AdminPaymentTypeListItem[];
}

export interface PaymentTypeMasterOption {
  id: number;
  name: string;
  code?: string;
}

export interface GetPaymentTypeMasterDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: PaymentTypeMasterOption[];
}

export interface AdminPaymentTypeListItem {
  id: number;
  name: string;
  type_id?: number | null;
  type_name?: string | null;
  type_code?: string | null;
  account_id?: number | null;
  account_name?: string | null;
  account_code?: string | null;
}

export interface CreateAdminPaymentTypeRequest {
  name: string;
  type_id?: number | null;
  account_id?: number | null;
}

export interface UpdateAdminPaymentTypeRequest {
  res_id: number;
  name?: string | null;
  type_id?: number | null;
  account_id?: number | null;
}

export interface AdminPaymentTypeMutationResponse {
  code?: number;
  status: boolean;
  message?: string;
}
