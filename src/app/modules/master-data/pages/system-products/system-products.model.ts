export interface SystemProduct {
  id: number;
  name: string;
  price: number;
  is_service_product?: boolean;
  purchase_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
  sales_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
  income_account_id?: number | null;
  income_account_name?: string | null;
  expense_account_id?: number | null;
  expense_account_name?: string | null;
}

export interface SystemProductListRequest {
  column?: string | null;
  limit?: number;
  page: number;
  search_word?: string | null;
}

export interface SystemProductListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages?: number;
  page_size?: number;
  data: SystemProduct[];
}

export interface SystemProductMutationResponse {
  code: number;
  status: boolean;
  message?: string;
  id?: number;
}

export interface SystemProductFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: SystemProduct;
}

export interface SystemProductPayload {
  name?: string;
  price?: number | null;
  purchase_tax_ids?: number[];
  sales_tax_ids?: number[];
  income_account_id?: number | null;
  expense_account_id?: number | null;
}
