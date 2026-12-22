import type { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';
import type { JournalItem, TaxBreakdownItem } from '../../core/models/common.model';
export type { JournalItem } from '../../core/models/common.model';

export interface ClientVendorListItem {
  id: number;
  name: string;
  email: string;
  mobile_number?: string | null;
  industry_id?: number | null;
  industry_name?: string | null;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  city?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  state?: string | null;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
  is_dealer?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_super_user?: boolean;
  image_url?: string | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
}

export interface ClientCustomerVendorFormData {
  id: number;
  name: string;
  email?: string | null;
  mobile_number?: string | null;
  industry_id?: number | null;
  industry_name?: string | null;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  city?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  state?: string | null;
  account_receivable_id?: number | null;
  account_receivable_name?: string | null;
  account_receivable_code?: string | null;
  account_payable_id?: number | null;
  account_payable_name?: string | null;
  account_payable_code?: string | null;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
  is_dealer?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_super_user?: boolean;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
  total_due_amount?: number | null;
  image_url?: string | null;
}

export interface GetClientCustomerVendorFormResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: ClientCustomerVendorFormData;
}

export interface ClientVendorListRequest {
  page: number;
  limit?: number | null;
  column?: string | null;
  search_word?: string | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
}

export interface ClientVendorListResponse {
  code?: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: ClientVendorListItem[];
}

export interface CreateClientCustomerVendorRequest {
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
  is_active?: boolean | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
}

export interface CreateClientCustomerVendorResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id?: number };
}

export interface UpdateClientCustomerVendorRequest {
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
  is_active?: boolean | null;
  credit_limit?: number | null;
  apply_credit?: boolean | null;
}

export interface UpdateClientCustomerVendorResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id?: number };
}

export interface DeleteClientCustomerVendorRequest {
  rec_id: number;
  is_vendor: boolean;
}

export interface DeleteClientCustomerVendorResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id?: number };
}

export interface ClientBillListItem {
  id: number;
  name?: string | null;
  subscription_id?: number | null;
  subscription_name?: string | null;
  filler_id?: number | null;
  filler_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  payment_term_id?: number | null;
  payment_term_name?: string | null;
  move_date?: string | null;
  due_date?: string | null;
  state?: string | null;
  amount_untaxed?: number | null;
  amount_tax?: number | null;
  amount_total?: number | null;
  amount_residual?: number | null;
  paid_amount?: number | null;
  payment_status?: string | null;
  tax_included?: boolean | null;
  tax_breakdown?: TaxBreakdownItem[] | null;
  lines?: ClientBillLine[] | null;
  payments?: ClientBillPayment[] | null;
  journal_items?: JournalItem[] | null;
  reporting_company_name?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_theme_color?: string | null;
  reporting_logo_url?: string | null;
  reporting_street?: string | null;
  reporting_city_name?: string | null;
  reporting_state_name?: string | null;
  reporting_pincode?: string | null;
  reporting_country_name?: string | null;
  customer_street?: string | null;
  customer_city_name?: string | null;
  customer_state_name?: string | null;
  customer_country_name?: string | null;
  invoice_date_due?: string | null;
}

export interface ClientBillLine {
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

export interface ClientBillPayment {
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

export interface ClientBillFormData extends ClientBillListItem { }

export interface CreateClientBillRequest {
  type?: string;
  move_date: string;
  shift_id?: number | null;
  vehicle_number?: string;
  filler_id?: number;
  mobile_user_id: number;
  payment_term_id?: number | null;
  fuel_invoice_type_id?: number;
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

export interface UpdateClientBillRequest {
  id: number;
  type?: string | null;
  type_id?: number | null;
  name?: string | null;
  move_date?: string | null;
  state?: string | null;
  filler_id?: number | null;
  mobile_user_id?: number | null;
  payment_term_id?: number | null;
  industry_id?: number | null;
  shift_id?: number | null;
  vehicle_number?: string | null;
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

export interface ClientVendorPaymentInvoice {
  id?: number;
  move_id: number;
  move_name?: string | null;
  amount?: number;
  allocated_amount?: number;
}

export interface ClientVendorPaymentListItem {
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
  invoices?: ClientVendorPaymentInvoice[] | null;
}

export interface GetClientVendorPaymentListRequest {
  id?: number | null;
  search_word?: string | null;
  mobile_user_id?: number | null;
  industry_id?: number | null;
  browser_id?: number | null;
  browser_day_id?: number | null;
  daily_operation_id?: number | null;
  shift_id?: number | null;
  page?: number | null;
  limit?: number | null;
  from_date?: string;
  to_date?: string;
  status_ids?: number[] | null;
}

export interface ClientAccountPaymentStatusOption {
  id: number;
  name: string;
}

export interface ClientAccountPaymentStatusDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data: ClientAccountPaymentStatusOption[];
}

export interface GetClientVendorPaymentListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: ClientVendorPaymentListItem[];
}

export interface FuelStationVendorDropdownItem {
  id: number;
  name: string;
  email?: string | null;
  mobile_number?: string | null;
  industry_id?: number | null;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
}

export interface GetFuelStationVendorsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: FuelStationVendorDropdownItem[];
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
  is_out?: boolean | null;
  invoices?: Array<{ amount: number; move_id: number }> | null;
}

export interface ClientAccountPaymentMutationResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id?: number; state?: string | null };
}

export interface ClientAccountPaymentStateActionRequest {
  id: number;
}

export interface AvailableClientBillForPayment {
  move_id: number;
  move_name?: string | null;
  move_date?: string | null;
  invoice_total?: number | null;
  already_paid?: number | null;
  outstanding_amount: number;
  default_allocation_amount?: number | null;
}

export interface GetClientAvailableInvoicesForPaymentRequest {
  payment_id: number;
  mobile_user_id: number;
}

export interface GetClientAvailableInvoicesForPaymentResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AvailableClientBillForPayment[];
}

export interface ClientBillInvoiceSettlementOption {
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
  data?: ClientBillInvoiceSettlementOption[];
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

export type {
  ClientAccountDropdownItem,
  GetClientAccountDropdownResponse,
} from '../configuration/account-configuration/account-configuration.model';
