export interface AdminPaymentTermListItem {
  id: number;
  name: string;
  days: number;
}

export interface GetAdminPaymentTermListRequest {
  page: number;
  limit?: number;
  search_word?: string;
}

export interface GetAdminPaymentTermListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: AdminPaymentTermListItem[];
}

export interface CreateAdminPaymentTermRequest {
  name: string;
  days: number;
}

export interface UpdateAdminPaymentTermRequest {
  res_id: number;
  name: string;
  days: number;
}

export interface AdminPaymentTermMutationResponse {
  code?: number;
  status: boolean;
  message?: string;
}

export interface AdminPaymentTermDropdownItem {
  id: number;
  name: string;
  days: number;
}

export interface GetAdminPaymentTermDropdownResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: AdminPaymentTermDropdownItem[];
}
