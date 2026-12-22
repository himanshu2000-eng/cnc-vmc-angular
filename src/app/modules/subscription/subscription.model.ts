import { AdminAccountDropdownItem } from '../settings/pages/account-settings/account-settings.model';

export interface SubscriptionLineTax {
  id: number;
  name: string;
  percentage: number;
  is_vat?: boolean;
}

export interface SubscriptionLine {
  id: number | null;
  product_id: number | null;
  quantity?: number | null;
  price: number | null;
  tax_id?: number | null;
  tax_ids?: number[] | null;
  amount_untaxed?: number | null;
  amount_tax?: number | null;
  amount_total?: number | null;
  product_name?: string | null;
  taxes?: SubscriptionLineTax[] | null;
  untaxed_amount?: number | null;
  tax_amount?: number | null;
  subtotal?: number | null;
}

export interface SubscriptionLinePayload {
  id: number | null;
  product_id: number | null;
  quantity: number | null;
  price: number | null;
  tax_ids: number[] | null;
}

export interface SubscriptionListItem {
  id: number;
  name: string;
  status_id: number | null;
  status_name: string | null;
  industry_id: number | null;
  fuel_station_name: string | null;
  create_date?: string | null;
  start_date: string | null;
  end_date: string | null;
  is_invoice_cancelled: boolean;
  mobile_user_id: number | null;
  mobile_user_name: string | null;
  amount_untaxed: number | null;
  amount_tax: number | null;
  amount_total: number | null;
  tax_included?: boolean | null;
  enable_chat?: boolean | null;
  invoice_count?: number | null;
  invoice_id?: number | null;
  lines: SubscriptionLine[] | null;
}

export interface SubscriptionListRequest {
  column?: string;
  limit?: number;
  page: number;
  search_word?: string;
  date?: string | null;
  period_date?: string | null;
  status_ids?: number[] | null;
  from_date?: string;
  to_date?: string;
}

export interface SubscriptionListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: SubscriptionListItem[];
}

export interface SubscriptionFormData {
  id: number;
  name: string | null;
  status_id: number | null;
  status_name: string | null;
  industry_id?: number | null;
  fuel_station_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  amount_untaxed: number | null;
  amount_tax: number | null;
  amount_total: number | null;
  tax_included?: boolean | null;
  enable_chat?: boolean | null;
  invoice_count?: number | null;
  invoice_id?: number | null;
  create_date?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_invoice_cancelled?: boolean | null;
  lines: SubscriptionLine[] | null;
}

export interface SubscriptionFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: SubscriptionFormData;
}

export type SubscriptionStatus = 'draft' | 'live' | 'expired' | 'cancelled';

export interface SubscriptionStatusRequest {
  id: number;
}

export interface SubscriptionStatusResponse {
  code?: number;
  status?: boolean;
  message?: string;
  id?: number;
}

export interface SubscriptionChatToggleRequest {
  id: number;
  enable_chat: boolean;
}

export interface SubscriptionChatToggleResponse {
  code?: number;
  status?: boolean;
  message?: string;
  id?: number;
  enable_chat?: boolean;
  cloakroom_sync_queued?: boolean;
}

export interface SubscriptionSelectOption {
  id: number;
  name: string;
}

export interface SubscriptionStatusOption {
  id: number;
  name: string;
}

export interface SubscriptionStatusDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data: SubscriptionStatusOption[];
}

export interface MobileUserDropdownRequest {
  column?: 'name';
  search_word?: string;
}

export interface MobileUserDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: SubscriptionSelectOption[];
}

export interface ServiceProductTaxRef {
  id?: number | null;
  tax_id?: number | null;
  name?: string | null;
  percentage?: number | null;
}

export interface ServiceProductDropdownItem {
  id: number;
  name: string;
  price: number;
  tax_id?: number | null;
  tax_ids?: Array<number | ServiceProductTaxRef> | null;
  taxes?: ServiceProductTaxRef[] | null;
}

export interface TaxDropdownItem {
  id: number;
  name: string;
  percentage: number;
  is_vat?: boolean;
}

export interface ServiceProductDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ServiceProductDropdownItem[];
}

export interface TaxDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: TaxDropdownItem[];
}

export interface CreateSubscriptionRequest {
  end_date: string | null;
  industry_id: number | null;
  is_invoice_cancelled: boolean | null;
  lines: SubscriptionLinePayload[] | null;
  mobile_user_id: number | null;
  start_date: string | null;
  tax_included?: boolean | null;
}

export interface UpdateSubscriptionRequest extends Omit<CreateSubscriptionRequest, 'lines'> {
  id: number;
  lines: SubscriptionLinePayload[] | null;
}

export interface SubscriptionMutationResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface CreateSubscriptionResponse extends SubscriptionMutationResponse {
  data?: { id: number };
}

export interface UpdateSubscriptionResponse extends SubscriptionMutationResponse { }

export interface CustomerChartOfAccountItem {
  id: number;
  code: string;
  name: string;
  account_type_id: number;
  account_type_name?: string;
}

export interface CustomerDefaultAccountsData {
  customer_id: number;
  chart_of_accounts?: CustomerChartOfAccountItem[];
  default_sales_account_id?: number | null;
  default_sales_account_code?: string | null;
  default_sales_account_name?: string | null;
  default_purchase_account_id?: number | null;
  default_purchase_account_code?: string | null;
  default_purchase_account_name?: string | null;
  default_account_receivable_id?: number | null;
  default_account_receivable_code?: string | null;
  default_account_receivable_name?: string | null;
  default_account_payable_id?: number | null;
  default_account_payable_code?: string | null;
  default_account_payable_name?: string | null;
  default_account_tax_received_id?: number | null;
  default_account_tax_received_code?: string | null;
  default_account_tax_received_name?: string | null;
  default_account_tax_paid_id?: number | null;
  default_account_tax_paid_code?: string | null;
  default_account_tax_paid_name?: string | null;
  default_payment_account_id?: number | null;
  default_payment_account_code?: string | null;
  default_payment_account_name?: string | null;
  default_inventory_account_id?: number | null;
  default_inventory_account_code?: string | null;
  default_inventory_account_name?: string | null;
  default_cogs_account_id?: number | null;
  default_cogs_account_code?: string | null;
  default_cogs_account_name?: string | null;
  is_chart_of_accounts_loaded?: boolean;
}

export interface GetCustomerDefaultAccountsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: CustomerDefaultAccountsData;
}

export interface SaveCustomerChartOfAccountsPayload {
  customer_id: number;
  chart_of_accounts: CustomerChartOfAccountItem[] | AdminAccountDropdownItem[];
  default_sales_account_id?: number;
  default_purchase_account_id?: number;
  default_account_receivable_id?: number;
  default_account_payable_id?: number;
  default_account_tax_received_id?: number;
  default_account_tax_paid_id?: number;
  default_payment_account_id?: number;
  default_inventory_account_id?: number;
  default_cogs_account_id?: number;
  [key: string]: unknown;
}

export interface SaveCustomerChartOfAccountsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: unknown;
}
