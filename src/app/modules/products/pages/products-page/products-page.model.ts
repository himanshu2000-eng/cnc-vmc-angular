export interface FuelTypeListItem {
  id: number;
  name: string;
  is_cng?: boolean;
  color_code?: string;
  color?: string;
  average_cost?: number | null;
  purchase_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
  sales_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
  income_account_id?: number | null;
  income_account_name?: string | null;
  expense_account_id?: number | null;
  expense_account_name?: string | null;
  inventory_account_id?: number | null;
  inventory_account_name?: string | null;
  unit_id?: number | null;
}

/** GET /get-unit-dropdown and GET /get-unit-dropdown-template */
export interface GetFuelUnitDropdownResponse {
  code?: number;
  status: boolean;
  data?: { id: number; name: string }[];
}

/** POST /get-fuel-type-list */
export interface GetFuelTypeListPayload {
  column?: string | null;
  limit?: number | null;
  page?: number | null;
  search_word?: string | null;
}

export interface GetFuelTypeListResponse {
  code?: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: FuelTypeListItem[];
}

export interface GetFuelTypeFormResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
    name: string;
    color_code?: string;
    average_cost?: number | null;
    is_fuel?: boolean;
    is_cng?: boolean;
    industry_id?: number;
    purchase_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
    sales_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
    income_account_id?: number | null;
    income_account_name?: string | null;
    expense_account_id?: number | null;
    expense_account_name?: string | null;
    inventory_account_id?: number | null;
    inventory_account_name?: string | null;
    unit_id?: number | null;
  };
}

export interface CreateFuelTypePayload {
  name: string;
  is_cng?: boolean;
  color_code?: string;
  average_cost?: number | null;
  industry_id?: number;
  purchase_tax_ids?: number[];
  sales_tax_ids?: number[];
  income_account_id?: number | null;
  expense_account_id?: number | null;
  inventory_account_id?: number | null;
  unit_id?: number;
}

export type CreateFuelTypeInput = Omit<CreateFuelTypePayload, 'industry_id'>;

export interface CreateFuelTypeResponse {
  code: number;
  status: boolean;
  id?: number;
  message?: string;
}

export interface UpdateFuelTypePayload {
  id: number;
  name?: string;
  is_cng?: boolean;
  color_code?: string;
  average_cost?: number | null;
  purchase_tax_ids?: number[];
  sales_tax_ids?: number[];
  income_account_id?: number | null;
  expense_account_id?: number | null;
  inventory_account_id?: number | null;
  unit_id?: number;
}

export interface UpdateFuelTypeResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteFuelTypeResponse {
  code: number;
  status: boolean;
  message?: string;
}

/**
 * Industry Product List Item from POST /get-industry-product-list data[]
 */
export interface IndustryProductListItem {
  id: number;
  name: string;
  price: number;
  average_cost?: number | null;
  available_quantity?: number;
  industry_available_quantity?: number;
  qty_on_hand?: number;
  industry_id?: number;
  purchase_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
  sales_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
  income_account_id?: number | null;
  income_account_name?: string | null;
  expense_account_id?: number | null;
  expense_account_name?: string | null;
  inventory_account_id?: number | null;
  inventory_account_name?: string | null;
}

/** POST /get-industry-product-list */
export interface GetIndustryProductListPayload {
  column?: string | null;
  limit?: number | null;
  page?: number | null;
  search_word?: string | null;
}

export interface GetIndustryProductListResponse {
  code?: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: IndustryProductListItem[];
}

export interface GetIndustryProductFormResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
    name: string;
    price: number;
    average_cost?: number | null;
    industry_available_quantity?: number;
    available_quantity?: number;
    industry_id?: number;
    purchase_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
    sales_tax_ids?: number[] | Array<{ id?: number; tax_id?: number; name?: string; tax_name?: string; percentage?: number | null }>;
    income_account_id?: number | null;
    income_account_name?: string | null;
    expense_account_id?: number | null;
    expense_account_name?: string | null;
    inventory_account_id?: number | null;
    inventory_account_name?: string | null;
  };
}

export interface CreateIndustryProductPayload {
  name: string;
  price: number;
  average_cost?: number | null;
  available_quantity: number;
  industry_id?: number;
  qty?: number;
  purchase_tax_ids?: number[];
  sales_tax_ids?: number[];
  income_account_id?: number | null;
  expense_account_id?: number | null;
  inventory_account_id?: number | null;
}

export interface CreateIndustryProductResponse {
  code: number;
  status: boolean;
  id?: number;
  message?: string;
}

export interface UpdateIndustryProductPayload {
  id: number;
  name?: string;
  price?: number;
  average_cost?: number | null;
  available_quantity?: number;
  product_id?: number;
  qty?: number;
  purchase_tax_ids?: number[];
  sales_tax_ids?: number[];
  income_account_id?: number | null;
  expense_account_id?: number | null;
  inventory_account_id?: number | null;
}

export interface UpdateIndustryProductResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteIndustryProductResponse {
  code: number;
  status: boolean;
  message?: string;
}

export type StockMoveFilter = 'all' | 'in' | 'out';
