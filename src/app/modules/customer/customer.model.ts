import type { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';
import type { JournalItem, TaxBreakdownItem } from '../../core/models/common.model';
export type { JournalItem } from '../../core/models/common.model';
export type { AdminAccountDropdownItem, GetAdminAccountDropdownResponse } from '../settings/pages/account-settings/account-settings.model';

export class CustomerListRequest {
  page: number;
  limit?: number;
  column?: string;
  search_word?: string;
  active?: boolean;
}
export interface CustomerListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: FuelstationCustomerList[];
}

export class FuelstationCustomerList {
  id: number;
  name: string;
  email: string;
  mobile_number: string;
  type_id: number;
  type_name: string;
  industry_id: number;
  fuel_station_name: string;
  user_role_id: number;
  user_role_name: string;
  street: string;
  city?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  state?: string | null;
  state_id: number;
  state_name?: string | null;
  country_id: number;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
  is_active: boolean;
  two_factor_authentication: boolean;
  image_url?: string | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
}

export interface CustomerFormValues {
  document: LogoDocument | null;
  name: string;
  email: string;
  mobile_number: string;
  street: string;
  state_id: number | null;
  city_id: number | null;
  credit_limit: number | null;
  apply_credit: boolean;
  account_receivable_id?: number | null;
  account_payable_id?: number | null;
}

export class createCustomerRequest {
  document?: LogoDocument | null;
  city_id?: number | null;
  email: string;
  mobile_number: string | null;
  name: string | null;
  state_id: number | null;
  street: string | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
  account_receivable_id?: number | null;
  account_payable_id?: number | null;
}

export class createCustomerResponse {
  code: number;
  status: boolean;
  message: string;
}

export interface InvoiceListItem {
  id: number;
  name: string;
  subscription_id: number | null;
  subscription_name: string | null;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  payment_term_id?: number | null;
  payment_term_name?: string | null;
  move_date: string | null;
  due_date?: string | null;
  state: string | null;
  amount_untaxed: number | null;
  amount_tax: number | null;
  amount_total: number | null;
  amount_residual: number | null;
  paid_amount?: number | null;
  outstanding_amount?: number | null;
  invoice_amount?: number | null;
  payment_status?: string | null;
  tax_included?: boolean | null;
  tax_breakdown?: TaxBreakdownItem[] | null;
  lines: InvoiceLineItem[] | null;
  payments?: AccountMovePayment[] | null;
  journal_items?: JournalItem[] | null;
}

export interface InvoiceLineItem {
  product_id: number | null;
  quantity: number | null;
  price: number | null;
  tax_id?: number | null;
  tax_ids?: number[] | null;
}

export interface InvoiceLineTax {
  id: number;
  name: string;
  percentage?: number | null;
  is_vat?: boolean;
}

export interface AccountMoveFormLine extends InvoiceLineItem {
  id?: number | null;
  product_name?: string | null;
  taxes?: InvoiceLineTax[] | null;
  untaxed_amount?: number | null;
  tax_amount?: number | null;
  subtotal?: number | null;
  amount_untaxed?: number | null;
  amount_tax?: number | null;
  amount_total?: number | null;
}

export interface AccountMoveFormData {
  id: number;
  name: string | null;
  subscription_id: number | null;
  subscription_name?: string | null;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  move_date?: string | null;
  due_date?: string | null;
  state?: string | null;
  payment_term_id?: number | null;
  payment_term_name?: string | null;
  amount_untaxed: number | null;
  amount_tax: number | null;
  amount_total: number | null;
  amount_residual: number | null;
  paid_amount?: number | null;
  outstanding_amount?: number | null;
  invoice_amount?: number | null;
  payment_status?: string | null;
  tax_included?: boolean | null;
  tax_breakdown?: TaxBreakdownItem[] | null;
  lines?: AccountMoveFormLine[] | null;
  payments?: AccountMovePayment[] | null;
  journal_items?: JournalItem[] | null;
  customer?: InvoiceCustomerSummary | null;
}

export interface InvoiceCustomerSummary {
  id?: number | null;
  name?: string | null;
  amount_due?: number | null;
  apply_credit?: boolean | null;
  credit_limit?: number | null;
}

export interface GetAccountMoveFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: any;
}

export interface GetInvoiceListPayload {
  limit?: number;
  page: number;
  search_word: string;
  column?: string;
  subscription_id?: number;
  type?: AccountMoveType;
  status_ids?: number[];
  payment_status?: string[];
  due_filter?: string | null;
  from_date?: string;
  to_date?: string;
}

export interface AccountMoveStatusOption {
  id: number;
  name: string;
}

export interface AccountMoveStatusDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data: AccountMoveStatusOption[];
}

export interface GetInvoiceListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: InvoiceListItem[];
}

export interface SubscriptionDropdownItem {
  id: number;
  name: string;
}

export interface GetSubscriptionDropdownListResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: SubscriptionDropdownItem[];
}

export interface CreateAccountMoveLine {
  price: number;
  product_id: number;
  quantity: number;
  tax_ids: number[];
}

export interface AccountMovePayment {
  id?: number | null;
  rec_id?: number | null;
  payment_relation_id?: number | null;
  payment_id: number;
  journal_entry_id?: number | null;
  payment_name?: string | null;
  payment_date?: string | null;
  amount?: number | null;
  amount_allocated?: number | null;
}

export interface CreateAccountMovePayment {
  amount: number;
  payment_id: number;
}

export interface AvailableInvoicePayment {
  payment_id: number;
  payment_name: string;
  payment_date?: string | null;
  payment_total: number;
  already_allocated: number;
  available_amount: number;
  default_allocation_amount: number;
}

export interface GetAvailablePaymentsForInvoicePayload {
  move_id: number;
  mobile_user_id: number;
  type?: AccountMoveType;
}

export interface GetAvailablePaymentsForInvoiceResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AvailableInvoicePayment[];
}

export interface AdminInvoiceBillSettlementOption {
  id: number;
  name?: string | null;
  ref?: string | null;
  move_date?: string | null;
  total_amount?: number | null;
  paid_amount?: number | null;
  outstanding_amount?: number | null;
}

export interface GetAdminInvoiceBillSettlementOptionsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AdminInvoiceBillSettlementOption[];
}

export interface SettleAdminInvoiceBillRequest {
  invoice_id: number;
  bill_id: number;
  amount: number;
}

export interface SettleAdminInvoiceBillResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface CreateAccountMovePaymentRelationPayload {
  move_id: number;
  payment_id: number;
  amount: number;
  type?: AccountMoveType;
}

export interface CreateAccountMovePaymentRelationResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
    move_id: number;
    payment_id: number;
    allocated_amount: number;
  };
}

export interface DeleteAccountMovePaymentRelationResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface CreateAccountMoveRequest {
  industry_id?: number;
  lines: CreateAccountMoveLine[];
  mobile_user_id: number;
  move_date: string;
  payments: CreateAccountMovePayment[];
  payment_term_id?: number | null;
  state: 'draft';
  subscription_id?: number;
  tax_included?: boolean;
  type?: AccountMoveType;
}

export interface CreateAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
  };
}

export interface UpdateAccountMoveRequest {
  industry_id?: number;
  id: number;
  lines?: CreateAccountMoveLine[];
  mobile_user_id?: number;
  move_date?: string;
  name?: string;
  payments?: CreateAccountMovePayment[];
  payment_term_id?: number | null;
  state?: string;
  subscription_id?: number;
  tax_included?: boolean;
  type?: AccountMoveType;
}

export interface UpdateAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface ConfirmAccountMoveRequest {
  id?: number;
  move_id?: number;
}

export interface ConfirmAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
    name: string;
    state_id: number;
  };
}

export interface ResetAccountMoveToDraftRequest {
  id: number;
}

export interface ResetAccountMoveToDraftResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
    name: string;
    state_id: number;
  };
}

export interface DeleteAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
}

export type AccountMoveType = 'Invoice' | 'Bill';

export interface AccountPaymentInvoice {
  move_id: number;
  amount: number;
  name?: string | null;
}

export interface AccountPaymentListItem {
  id: number;
  move_id?: number | null;
  name: string;
  payment_date: string | null;
  amount: number | null;
  state: string | null;
  invoices: AccountPaymentInvoice[] | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  payment_type_id?: number | null;
  payment_type_name?: string | null;
  is_out?: boolean | null;
}

export interface GetAccountPaymentListRequest {
  limit?: number;
  page: number;
  search_word: string;
  from_date?: string;
  to_date?: string;
  status_ids?: number[] | null;
}

export interface AccountPaymentStatusOption {
  id: number;
  name: string;
}

export interface AccountPaymentStatusDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data: AccountPaymentStatusOption[];
}

export interface GetAccountPaymentListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: AccountPaymentListItem[];
}

export interface AccountPaymentFormData {
  id: number;
  move_id?: number | null;
  name: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  payment_type_id?: number | null;
  payment_type_name?: string | null;
  payment_date: string | null;
  amount: number | null;
  payment_amount?: number | null;
  remaining_amount?: number | null;
  allocated_amount?: number | null;
  state: string | null;
  is_out?: boolean | null;
  invoices?: AccountPaymentInvoice[] | null;
}

export interface GetAccountPaymentFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AccountPaymentFormData;
}

export interface AvailableInvoiceForPayment {
  move_id: number;
  move_name?: string | null;
  move_date?: string | null;
  invoice_total?: number | null;
  already_paid?: number | null;
  outstanding_amount?: number | null;
  default_allocation_amount?: number | null;
}

export interface GetAvailableInvoicesForPaymentPayload {
  payment_id: number;
  mobile_user_id: number;
}

export interface GetAvailableInvoicesForPaymentResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AvailableInvoiceForPayment[];
}

export interface AccountPaymentInvoicePayload {
  amount: number;
  move_id: number;
}

export interface AccountPaymentPayload {
  amount: number;
  invoices: AccountPaymentInvoicePayload[];
  mobile_user_id: number;
  payment_date: string;
  payment_type_id: number;
  state: string;
  is_out?: boolean | null;
}

export interface CreateAccountPaymentRequest extends AccountPaymentPayload {
  name?: string;
}

export interface UpdateAccountPaymentRequest extends AccountPaymentPayload {
  id: number;
  name: string;
}

export interface AccountPaymentMutationResponse {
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

export interface RegisterPaymentRequest {
  amount: number;
  mobile_user_id: number;
  move_id: number;
  payment_type_id?: number;
  is_out?: boolean | null;
}

export interface RegisterPaymentResponse {
  code: number;
  status: boolean;
  message: string;
  data: RegisterPaymentResponseData;
}

export interface RegisterPaymentResponseData {
  id: number;
  name: string;
  move_id: number;
  amount: number;
  remaining_due_amount: number;
}

export interface UpdateCustomerDefaultAccountsPayload {
  customer_id: number;
  default_sales_account_id?: number | null;
  default_purchase_account_id?: number | null;
  default_account_receivable_id?: number | null;
  default_account_payable_id?: number | null;
  default_account_tax_received_id?: number | null;
  default_account_tax_paid_id?: number | null;
  default_payment_account_id?: number | null;
  default_inventory_account_id?: number | null;
  default_cogs_account_id?: number | null;
  [key: string]: unknown;
}

export interface UpdateCustomerDefaultAccountsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: unknown;
}
