export interface GetFuelStationPaymentTypeListRequest {
  page: number;
  limit?: number;
  column?: string;
  search_word?: string;
}

export interface GetFuelStationPaymentTypeListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: FuelStationPaymentTypeListItem[];
}

export interface FuelStationPaymentTypeListItem {
  id: number;
  name: string;
  type?: string | null;
  type_id?: number | null;
  type_name?: string | null;
  type_code?: string | null;
  is_cash?: boolean;
  use_for_daily_transaction_and_product_sale?: boolean | null;
  account_id?: number | null;
  account_name?: string | null;
  account_code?: string | null;
  is_auto_transfer?: boolean;
  auto_transfer_to_payment_type_id?: number | null;
  auto_transfer_to_payment_type_name?: string | null;
  auto_transfer_start_datetime?: string | null;
  auto_transfer_interval_hours?: number | null;
}

export interface GetFuelStationPaymentTypeFormResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: FuelStationPaymentTypeListItem;
}

export interface DailyPaymentTypeDropdownItem {
  id: number;
  name: string;
  type?: string | null;
  type_code?: string | null;
  type_id?: number | null;
  is_cash?: boolean;
}

export interface GetDailyPaymentTypesDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: DailyPaymentTypeDropdownItem[];
}

export interface GetPaymentEntriesRequest {
  payment_type_id: number;
  page: number;
  limit?: number;
  search_word?: string;
}

export interface PaymentEntry {
  id: number;
  name?: string | null;
  reference?: string | null;
  date?: string | null;
  partner_id?: number | null;
  partner_name?: string | null;
  description?: string | null;
  debit?: number | null;
  credit?: number | null;
  running_balance?: number | null;
}

export interface GetPaymentEntriesResponse {
  code?: number;
  status?: boolean;
  message?: string;
  current_balance?: number | null;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: PaymentEntry[];
}

export interface CreateFuelStationPaymentTypeRequest {
  name: string;
  type_id?: number | null;
  account_id?: number | null;
  use_for_daily_transaction_and_product_sale?: boolean;
  is_auto_transfer?: boolean;
  auto_transfer_to_payment_type_id?: number | null;
  auto_transfer_start_datetime?: string | null;
  auto_transfer_interval_hours?: number | null;
}

export interface UpdateFuelStationPaymentTypeRequest {
  res_id: number;
  name?: string;
  type_id?: number | null;
  account_id?: number | null;
  use_for_daily_transaction_and_product_sale?: boolean;
  is_auto_transfer?: boolean;
  auto_transfer_to_payment_type_id?: number | null;
  auto_transfer_start_datetime?: string | null;
  auto_transfer_interval_hours?: number | null;
}

export interface PaymentTypeMasterOption {
  id: number;
  name: string;
  code?: string;
}

export interface GetPaymentTypeMasterDropdownResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: PaymentTypeMasterOption[];
}

export interface FuelStationPaymentTypeMutationResponse {
  code: number;
  status: boolean;
  message: string;
}
