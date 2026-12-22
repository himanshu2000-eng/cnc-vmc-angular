export interface ClientPaymentTermListItem {
  id: number;
  name: string;
  days: number;
  is_template?: boolean;
  industry_id?: number | null;
}

export interface GetClientPaymentTermListPayload {
  page?: number;
  limit?: number;
  column?: string;
  search_word?: string | null;
}

export interface GetClientPaymentTermListResponse {
  code?: number;
  message?: string;
  status?: boolean;
  data?: ClientPaymentTermListItem[];
  page_size?: number;
  total_pages?: number;
  total_records?: number;
}

export interface CreateClientPaymentTermPayload {
  name: string;
  days: number;
}

export interface UpdateClientPaymentTermPayload {
  res_id: number;
  name: string;
  days: number;
}

export interface ClientPaymentTermMutationResponse {
  code: number;
  message?: string;
  status: boolean;
  id?: number;
}

export interface ClientPaymentTermDropdownItem {
  id: number;
  name: string;
  days: number;
}

export interface GetClientPaymentTermDropdownResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ClientPaymentTermDropdownItem[];
}
