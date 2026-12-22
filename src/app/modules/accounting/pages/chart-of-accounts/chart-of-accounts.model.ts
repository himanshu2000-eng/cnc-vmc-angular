export interface AdminAccountListItem {
  id: number;
  code: string;
  name: string;
  account_type_id: number;
  account_type_name: string;
  is_non_trade?: boolean | null;
}

export interface AdminAccountListRequest {
  page?: number;
  limit?: number;
  column?: string | null;
  search_word?: string | null;
  account_type_id?: number | null;
}

export interface AdminAccountListResponse {
  code: number;
  status: boolean;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data: AdminAccountListItem[];
  message?: string;
}

export interface AdminAccountFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
    code: string;
    name: string;
    account_type_id: number;
    account_type_name?: string;
    is_non_trade: boolean;
  };
}

export interface CreateAdminAccountRequest {
  code: string;
  name: string;
  account_type_id: number;
  is_non_trade?: boolean;
}

export interface UpdateAdminAccountRequest {
  id: number;
  code?: string;
  name?: string;
  account_type_id?: number;
  is_non_trade?: boolean;
}

export interface AdminAccountMutationResponse {
  code: number;
  status: boolean;
  message: string;
  data?: {
    id: number;
  };
}

export interface AdminAccountTypeDropdownItem {
  id: number;
  name: string;
  code?: string | null;
  classification?: string | null;
  normal_balance?: string | null;
}

export interface AdminAccountTypeDropdownResponse {
  code: number;
  status: boolean;
  data: AdminAccountTypeDropdownItem[];
  message?: string;
}
