import type { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';
import type { AccountMoveImage, JournalItem, TaxBreakdownItem } from '../../core/models/common.model';
export type { AccountMoveImage, JournalItem } from '../../core/models/common.model';

export interface ClientCustomerListRequest {
  page: number;
  limit?: number | null;
  column?: string | null;
  search_word?: string | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
}

export interface ClientCustomerListItem {
  id: number;
  name: string;
  email?: string | null;
  mobile_number?: string | null;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  city?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  state?: string | null;
  industry_name?: string | null;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_default_customer?: boolean;
  image_url?: string | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
}

export interface ClientCustomerListResponse {
  code?: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: ClientCustomerListItem[];
}

export interface ClientCustomerFormData {
  id: number;
  name: string;
  email?: string | null;
  mobile_number?: string | null;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  city?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  state?: string | null;
  industry_name?: string | null;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_default_customer?: boolean;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
  total_due_amount?: number | null;
  image_url?: string | null;
}

export interface GetClientCustomerFormResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: ClientCustomerFormData;
}

export interface CreateClientCustomerRequest {
  document?: LogoDocument | null;
  name: string;
  email?: string | null;
  mobile_number?: string | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  account_receivable_id?: number | null;
  account_payable_id?: number | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
  is_default_customer?: boolean | null;
  is_active?: boolean | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
}

export interface CreateClientCustomerResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id?: number };
}

export interface UpdateClientCustomerRequest {
  id: number;
  name?: string | null;
  email?: string | null;
  mobile_number?: string | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  account_receivable_id?: number | null;
  account_payable_id?: number | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
  is_default_customer?: boolean | null;
  is_active?: boolean | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
}

export interface UpdateClientCustomerResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id?: number };
}

export interface DeleteClientCustomerRequest {
  rec_id: number;
  is_customer: boolean;
}

export interface DeleteClientCustomerResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id?: number };
}

export interface ClientInvoiceListItem {
  id: number;
  name?: string | null;
  subscription_id?: number | null;
  subscription_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  filler_id?: number | null;
  filler_name?: string | null;
  move_date?: string | null;
  due_date?: string | null;
  invoice_date_due?: string | null;
  state?: string | null;
  payment_term_id?: number | null;
  payment_term_name?: string | null;
  amount_untaxed?: number | null;
  amount_tax?: number | null;
  amount_total?: number | null;
  amount_residual?: number | null;
  paid_amount?: number | null;
  payment_status?: string | null;
  tax_included?: boolean | null;
  tax_breakdown?: TaxBreakdownItem[] | null;
  lines?: ClientInvoiceLine[] | null;
  payments?: ClientInvoicePayment[] | null;
  journal_items?: JournalItem[] | null;
  images?: AccountMoveImage[] | null;
  customer?: ClientInvoiceCustomerSummary | null;
  reporting_company_name?: string | null;
  reporting_logo_url?: string | null;
  reporting_theme_color?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_street?: string | null;
  reporting_city_name?: string | null;
  reporting_state_name?: string | null;
  reporting_country_name?: string | null;
  reporting_pincode?: string | null;
  customer_street?: string | null;
  customer_city_name?: string | null;
  customer_state_name?: string | null;
  customer_country_name?: string | null;
  customer_email?: string | null;
  customer_mobile?: string | null;
  customer_gst_number?: string | null;
  customer_vat_number?: string | null;
}

export interface ClientInvoiceCustomerSummary {
  id?: number | null;
  name?: string | null;
  amount_due?: number | null;
  apply_credit?: boolean | null;
  credit_limit?: number | null;
}

export interface ClientInvoiceLine {
  id?: number | null;
  product_id?: number | null;
  product_name?: string | null;
  nozzle_id?: number | null;
  quantity?: number | null;
  price?: number | null;
  tax_id?: number | null;
  tax_ids?: number[] | null;
  taxes?: Array<{ id: number; name: string; percentage?: number | null; is_vat?: boolean }> | null;
  untaxed_amount?: number | null;
  amount_untaxed?: number | null;
  tax_amount?: number | null;
  amount_tax?: number | null;
  subtotal?: number | null;
  amount_total?: number | null;
}

export interface ClientInvoicePayment {
  id?: number | null;
  rec_id?: number | null;
  payment_relation_id?: number | null;
  payment_id?: number | null;
  journal_entry_id?: number | null;
  payment_name?: string | null;
  payment_date?: string | null;
  amount?: number | null;
  amount_allocated?: number | null;
}

export interface ClientInvoiceFormData extends ClientInvoiceListItem { }

export interface CreateClientInvoiceRequest {
  type?: string;
  move_date: string;
  shift_id?: number | null;
  vehicle_number?: string;
  filler_id?: number;
  mobile_user_id: number;
  fuel_invoice_type_id?: number;
  payment_term_id?: number | null;
  lines?: Array<{
    price?: number | null;
    product_id?: number | null;
    nozzle_id?: number | null;
    quantity?: number | null;
    tax_id?: number | null;
    tax_ids?: number[] | null;
  }> | null;
  tax_included?: boolean | null;
  payments?: Array<{ payment_id: number; amount: number }>;
  state?: string;
}

export interface UpdateClientInvoiceRequest {
  id: number;
  type?: string | null;
  type_id?: number | null;
  name?: string | null;
  move_date?: string | null;
  invoice_date_due?: string | null;
  state?: string | null;
  filler_id?: number | null;
  mobile_user_id?: number | null;
  industry_id?: number | null;
  shift_id?: number | null;
  vehicle_number?: string | null;
  payment_term_id?: number | null;
  tax_included?: boolean | null;
  lines?: Array<{
    product_id?: number | null;
    quantity?: number | null;
    price?: number | null;
    tax_ids?: number[] | null;
    nozzle_id?: number | null;
  }> | null;
  payments?: Array<{ payment_id: number; amount: number }>;
}

export interface ClientCustomerPaymentInvoice {
  id?: number;
  move_id: number;
  move_name?: string | null;
  amount?: number;
  allocated_amount?: number;
}

export interface ClientCustomerPaymentListItem {
  id: number;
  move_id?: number | null;
  name?: string | null;
  payment_date?: string | null;
  amount?: number | null;
  payment_type_id?: number | null;
  payment_type_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  industry_id?: number | null;
  industry_name?: string | null;
  state?: string | null;
  is_out?: boolean | null;
  invoices?: ClientCustomerPaymentInvoice[] | null;
}

export interface GetClientCustomerPaymentListRequest {
  id?: number | null;
  search_word?: string | null;
  mobile_user_id?: number | null;
  browser_id?: number | null;
  browser_day_id?: number | null;
  daily_operation_id?: number | null;
  shift_id?: number | null;
  payment_type_id?: number | null;
  page?: number | null;
  limit?: number | null;
  is_out?: boolean | null;
  from_date?: string | null;
  to_date?: string | null;
  status_ids?: number[] | string[] | null;
}

export interface GetClientCustomerPaymentListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: ClientCustomerPaymentListItem[];
}

export interface FuelStationCustomerDropdownItem {
  id: number;
  name: string;
  email?: string | null;
  mobile_number?: string | null;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
}

export interface GetFuelStationCustomersResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: FuelStationCustomerDropdownItem[];
}

export interface ClientAccountPaymentFormData {
  id: number;
  move_id?: number | null;
  name?: string | null;
  payment_date?: string | null;
  amount?: number | null;
  payment_amount?: number | null;
  remaining_amount?: number | null;
  allocated_amount?: number | null;
  state?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  payment_type_id?: number | null;
  payment_type_name?: string | null;
  is_out?: boolean | null;
  invoices?: Array<{ amount: number; move_id: number; move_name?: string | null }> | null;
  images?: Array<{ attachment_id?: number | null; url: string; filename?: string | null }> | null;
}

export interface GetClientAccountPaymentFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientAccountPaymentFormData;
}

export interface CreateClientAccountPaymentRequest {
  mobile_user_id: number;
  payment_date: string;
  amount: number;
  payment_type_id?: number | null;
  state?: string;
  is_out?: boolean | null;
  invoices?: Array<{ amount: number; move_id: number }>;
  shift_id?: number | null;
}

export interface UpdateClientAccountPaymentRequest {
  id: number;
  name?: string | null;
  payment_date?: string | null;
  amount?: number | null;
  payment_type_id?: number | null;
  mobile_user_id?: number | null;
  browser_id?: number | null;
  browser_day_id?: number | null;
  daily_operation_id?: number | null;
  shift_id?: number | null;
  state?: string | null;
}

export interface UpdateClientAccountPaymentResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

export interface ClientAccountPaymentMutationResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
  };
}

export interface AccountPaymentStateActionRequest {
  id: number;
}

export type ClientAccountPaymentStateActionRequest = AccountPaymentStateActionRequest;

export interface AccountPaymentStateActionResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

export interface ClientAccountPaymentStatusDropdownItem {
  id: number | string;
  name: string;
}

export interface ClientAccountPaymentStatusDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: ClientAccountPaymentStatusDropdownItem[];
}

export interface GetClientAvailableInvoicesForPaymentPayload {
  payment_id: number;
  mobile_user_id: number;
}

export type GetClientAvailableInvoicesForPaymentRequest = GetClientAvailableInvoicesForPaymentPayload;

export interface AvailableClientInvoiceForPayment {
  move_id: number;
  move_name?: string | null;
  move_date?: string | null;
  invoice_total?: number | null;
  already_paid?: number | null;
  outstanding_amount: number;
  default_allocation_amount?: number | null;
}

export interface GetClientAvailableInvoicesForPaymentResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AvailableClientInvoiceForPayment[];
}

export interface ClientInvoiceBillSettlementOption {
  id: number;
  name?: string | null;
  ref?: string | null;
  move_date?: string | null;
  total_amount?: number | null;
  paid_amount?: number | null;
  outstanding_amount?: number | null;
}

export interface GetClientInvoiceBillSettlementOptionsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientInvoiceBillSettlementOption[];
}

export interface SettleClientInvoiceBillRequest {
  invoice_id: number;
  bill_id: number;
  amount: number;
}

export interface SettleClientInvoiceBillResponse {
  code: number;
  status: boolean;
  message?: string;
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

export interface CustomerVehicle {
  id: number;
  name: string;
  number: string;
  customer_id?: number | null;
}

export interface CreateCustomerVehicleRequest {
  customer_id: number;
  name: string;
  number: string;
}

export interface CreateCustomerVehicleResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: CustomerVehicle;
}

export interface UpdateCustomerVehicleRequest {
  id: number;
  name?: string;
  number?: string;
  customer_id?: number;
}

export interface UpdateCustomerVehicleResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: CustomerVehicle;
}

export interface DeleteCustomerVehicleResponse {
  code?: number;
  status: boolean;
  message?: string;
}

export interface GetCustomerVehicleListRequest {
  customer_id?: number | null;
  limit?: number;
  page?: number;
  search_word?: string;
}

export interface GetCustomerVehicleListResponse {
  code?: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: CustomerVehicle[];
}

export type {
  AccountMoveSplitData,
  AccountMoveSplitInvoiceItem,
  AccountMoveSplitMove,
  AccountMoveSplitSummary,
  GetAccountMoveSplitFormResponse,
} from '../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/shift-view.model';

export type {
  ClientAccountDropdownItem,
  GetClientAccountDropdownResponse,
} from '../configuration/account-configuration/account-configuration.model';
