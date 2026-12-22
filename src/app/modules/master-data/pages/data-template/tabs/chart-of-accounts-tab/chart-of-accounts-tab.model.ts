export interface TemplateAccountListItem {
  id: number;
  code: string;
  name: string;
  account_type_id: number;
  industry_id?: number | null;
  account_type_name: string;
}

export interface GetTemplateAccountListPayload {
  page?: number;
  limit?: number;
  column?: string | null;
  search_word?: string | null;
}

export interface GetTemplateAccountListResponse {
  code: number;
  message?: string;
  status: boolean;
  data: TemplateAccountListItem[];
  page_size?: number;
  total_pages?: number;
  total_records?: number;
}

export interface GetTemplateAccountFormResponse {
  code: number;
  message?: string;
  status: boolean;
  data: TemplateAccountListItem;
}

export interface CreateTemplateAccountPayload {
  code: string;
  name: string;
  account_type_id: number;
}

export interface UpdateTemplateAccountPayload {
  id: number;
  code?: string;
  name?: string;
  account_type_id?: number;
}

export interface TemplateAccountMutationResponse {
  code: number;
  message?: string;
  status: boolean;
  id?: number;
}

export interface TemplateAccountTypeDropdownItem {
  id: number;
  name: string;
}

export interface GetTemplateAccountTypeDropdownResponse {
  code: number;
  status: boolean;
  data: TemplateAccountTypeDropdownItem[];
  message?: string;
}
