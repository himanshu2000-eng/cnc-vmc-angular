export interface AccountAccountListItem {
  id: number;
  code: string;
  name: string;
  account_type_id: number;
  account_type_name: string;
  is_non_trade: boolean;
}

export interface AccountAccountListRequest {
  page?: number;
  limit?: number;
  column?: string | null;
  search_word?: string | null;
  account_type_id?: number | null;
}

export interface AccountAccountListResponse {
  code: number;
  status: boolean;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data: AccountAccountListItem[];
  message?: string;
}

export interface AccountAccountFormResponse {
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

export interface CreateAccountAccountRequest {
  code: string;
  name: string;
  account_type_id: number;
  is_non_trade?: boolean;
}

export interface UpdateAccountAccountRequest {
  id: number;
  code?: string;
  name?: string;
  account_type_id?: number;
  is_non_trade?: boolean;
}

export interface AccountAccountMutationResponse {
  code: number;
  status: boolean;
  message: string;
  data?: {
    id: number;
  };
}

export interface AccountTypeDropdownItem {
  id: number;
  name: string;
  code?: string | null;
  classification?: string | null;
  normal_balance?: string | null;
}

export interface AccountTypeDropdownResponse {
  code: number;
  status: boolean;
  data: AccountTypeDropdownItem[];
  message?: string;
}
