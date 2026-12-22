import { ShiftFuelWiseBreakdownItem } from './tabs/shift-overview-tab/shift-overview-tab.model';

export type TabType =
  | 'overview'
  | 'nozzles'
  | 'transactions'
  | 'testfuel'
  | 'selfuse'
  | 'browser'
  | 'products'
  | 'invoices'
  | 'cashhandover';

export interface ShiftViewSideTab {
  id: TabType;
  label: string;
  icon: string;
  isVisible: () => boolean;
}

export interface FuelShiftStateOption {
  id?: number | string;
  name?: string;
  state?: string;
  label?: string;
}

export interface GetFuelShiftStateDropdownResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: FuelShiftStateOption[];
}

export interface ChangeFuelShiftStatePayload {
  shift_id: number;
  state_id: number;
}

export interface ChangeFuelShiftStateResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: unknown;
}

export interface ShiftDetailFillerItem {
  id: number;
  name?: string;
  [key: string]: unknown;
}

export interface ActiveShiftItem {
  shift_id: number;
  shift_type_id?: number | null;
  shift_type_name?: string;
  start_time?: string | null;
  end_time?: string | null;
  daily_operation_id?: number | null;
  is_user_member?: boolean;
}

export interface GetActiveShiftsResponse {
  code?: number;
  status?: boolean;
  message?: string;
  user_active_shift_id?: number | null;
  user_active_daily_operation_id?: number | null;
  active_shifts?: ActiveShiftItem[];
}

export interface ShiftDetailPaymentItem {
  id?: number;
  payment_type_id?: number;
  amount?: number;
  type_id?: number | null;
  type_name?: string | null;
  type_code?: string | null;
  payment_type_name?: string;
  name?: string;
  invoice_id?: number | null;
  split_id?: number | null;
  account_move_id?: number | null;
  is_invoiced?: boolean;
  has_invoice?: boolean;
  [key: string]: unknown;
}

export interface CreateFuelShiftPaymentInvoicePayload {
  shift_id: number;
  payment_type_id?: number | null;
  amount?: number;
  move_date?: string;
  industry_id?: number | null;
  [key: string]: unknown;
}

export interface CreateFuelShiftPaymentInvoiceResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    invoice_id?: number;
    split_id?: number;
    id?: number;
    [key: string]: unknown;
  } | unknown;
}

export interface CreateProductShiftPaymentInvoicePayload {
  shift_id: number;
  payment_type_id?: number | null;
  amount?: number;
  move_date?: string;
  industry_id?: number | null;
  [key: string]: unknown;
}

export interface CreateProductShiftPaymentInvoiceResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    invoice_id?: number;
    split_id?: number;
    id?: number;
    [key: string]: unknown;
  } | unknown;
}

export interface ShiftDetailApiData {
  id?: number;
  rec_id?: number;
  state?: string;
  shift_type_id?: number;
  shift_type_name?: string;
  start_time?: string;
  end_time?: string;
  assigned_fillers?: ShiftDetailFillerItem[];
  fillers?: ShiftDetailFillerItem[];
  fuel_type_summary?: unknown[];
  fuel_wise_breakdown?: ShiftFuelWiseBreakdownItem[];
  total_collection?: number;
  product_sales?: unknown[];
  cash_handovers?: unknown[];
  cash_handover?: unknown[];
  payment_collections?: ShiftDetailPaymentItem[];
  [key: string]: unknown;
}

export interface GetFuelShiftFormResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ShiftDetailApiData;
}

export interface AccountMoveSplitMove {
  id: number;
  name?: string;
  state?: string;
  amount_total?: number;
  customer_name?: string;
  payment_status?: string;
  is_invoice_split?: boolean;
  browser_id?: number | null;
  [key: string]: unknown;
}

export interface AccountMoveSplitSummary {
  shift_id?: number | null;
  browser_id?: number | null;
  split_id: number;
  is_allowed?: boolean;
  split_amount?: number;
  total_amount?: number;
  base_sequence?: number;
  number_of_splits?: number;
  payment_history_id?: number | null;
  browser_payment_history_id?: number | null;
  [key: string]: unknown;
}

export interface AccountMoveSplitInvoiceItem {
  id: number;
  name?: string;
  amount_total?: number;
  split_sequence?: number;
  state?: string;
  [key: string]: unknown;
}

export interface AccountMoveSplitData {
  move?: AccountMoveSplitMove;
  split?: AccountMoveSplitSummary;
  invoices?: AccountMoveSplitInvoiceItem[];
  [key: string]: unknown;
}

export interface GetAccountMoveSplitFormResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: AccountMoveSplitData;
}

export interface SplitPreviewItem {
  sequence: number;
  name: string;
  amount: number;
}

export interface SplitClientAccountMovePayload {
  rec_id?: number | null;
  move_id?: number | null;
  id?: number | null;
  number_of_splits: number;
  split_amount: number;
  total_amount: number;
  shift_id?: number | null;
  split_id?: number | null;
  [key: string]: unknown;
}

export type SplitClientAccountMoveRequest = SplitClientAccountMovePayload;

export interface SplitClientAccountMoveResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: unknown;
}
