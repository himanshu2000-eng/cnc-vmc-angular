export interface VatLedgerSummaryPayload {
  report_type?: string | null;
  industry_ids?: number[] | null;
  from_date?: string | null;
  to_date?: string | null;
}

export interface FuelSummaryItem {
  product_id: number;
  product_name: string;
  is_fuel: boolean;
  unit_name: string;
  sales_qty: number;
  sales_taxable: number;
  sales_tax: number;
  purchase_qty: number;
  purchase_taxable: number;
  purchase_tax: number;
  net_tax: number;
}

export interface VatLedgerSummaryData {
  report_type?: string | null;
  sales_taxable_amount?: number;
  purchase_taxable_amount?: number;
  sales_vat: number;
  purchase_vat: number;
  net_adjustment?: number;
  net_vat?: number;
  previous_tax_credit?: number;
  total_tax_credit?: number;
  carried_forward_tax_credit?: number;
  current_tax_credit?: number;
  tax_credit?: number;
  available_refund_credit?: number;
  net_payable_vat: number;
  from_date?: string | null;
  to_date?: string | null;
  period_type?: string | null;
  deadline_message?: string | null;
  message_color?: string | null;
  status?: string | null;
  statement_id?: number | null;
  statement_name?: string | null;
  fuel_summary?: FuelSummaryItem[];
}

export interface VatLedgerSummaryResponse {
  code: number;
  status: boolean;
  message?: string;
  data: VatLedgerSummaryData;
}

export interface UnifiedVatLedgerListPayload {
  report_type?: string | null;
  industry_ids?: number[] | null;
  from_date?: string | null;
  to_date?: string | null;
  search_word?: string | null;
  page?: number;
  limit?: number;
}

export interface UnifiedVatLedgerListItem {
  id: number;
  move_id?: number | null;
  move_name?: string | null;
  date: string;
  partner_name?: string | null;
  name?: string | null;
  account_name?: string | null;
  account_code?: string | null;
  untaxed_amount?: number;
  quantity?: number;
  unit_name?: string | null;
  product_name?: string | null;
  debit: number;
  credit: number;
  station_name?: string | null;
  /** Lower-cased account_move_type name (invoice, bill, journal entry, ...). */
  move_type?: string | null;
  /** Tax statement this line is stamped to, when the period is covered by one. */
  tax_statement_id?: number | null;
  is_payment?: boolean;
  is_closing?: boolean;
  is_entry?: boolean;
  is_refund?: boolean;
}

export interface UnifiedVatLedgerListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page?: number;
  page_size: number;
  total_sales_tax?: number;
  total_purchase_tax?: number;
  net_tax?: number;
  data: UnifiedVatLedgerListItem[];
}

export interface CreateVatStatementPayload {
  report_type?: string | null;
  report_type_id?: number | null;
  from_date: string | null;
  to_date: string | null;
  industry_id?: number | null;
  name?: string | null;
  reference?: string | null;
  industry_ids?: number[] | null;
}

export interface CreateVatStatementData {
  id?: number;
  statement_id?: number;
  name?: string | null;
  report_type?: string | null;
  from_date?: string | null;
  to_date?: string | null;
  status?: string | null;
  industry_ids?: number[];
  linked_invoices_count?: number;
}

export interface CreateVatStatementResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: CreateVatStatementData | null;
}

export interface VatStatementStation {
  id: number;
  name: string;
}

export interface VatStatementSummary {
  sales_taxable_amount: number;
  purchase_taxable_amount: number;
  sales_vat: number;
  purchase_vat: number;
  net_adjustment?: number;
  net_vat: number;
  previous_tax_credit: number;
  total_tax_credit?: number;
  carried_forward_tax_credit?: number;
  current_tax_credit?: number;
  tax_credit?: number;
  available_refund_credit?: number;
  net_payable_vat: number;
  deadline_message?: string | null;
  message_color?: string | null;
  fuel_summary?: FuelSummaryItem[];
}

export interface VatStatementFormData {
  id: number;
  statement_id?: number | null;
  name: string;
  reference: string | null;
  industry_id: number;
  industry_ids: number[];
  stations: VatStatementStation[];
  report_type: string;
  report_type_name: string;
  from_date: string | null;
  to_date: string | null;
  file_date?: string | null;
  remarks?: string | null;
  closing_move_id?: number | null;
  closing_move_name?: string | null;
  refund_count?: number;
  total_refund_amount?: number;
  refund_move_id?: number | null;
  refund_move_name?: string | null;
  refund_payment_id?: number | null;
  payment_count?: number;
  payment_move_id?: number | null;
  payment_move_name?: string | null;
  payment_id?: number | null;
  total_paid?: number;
  remaining_balance?: number;
  status: string;
  status_name: string;
  summary: VatStatementSummary;
  fuel_summary?: FuelSummaryItem[];
  total_lines: number;
  lines: UnifiedVatLedgerListItem[];
}

export interface TaxClosingEntryItem {
  id: number;
  account_id?: number | null;
  account_code?: string | null;
  account_name?: string | null;
  mobile_user_id?: number | null;
  partner_id?: number | null;
  partner_name?: string | null;
  name?: string | null;
  label?: string | null;
  debit: number;
  credit: number;
  line_type?: string | null;
  tax_line_id?: number | null;
  tax_name?: string | null;
  exclude_from_invoice_tab?: boolean;
}

export interface TaxPaymentVoucherData {
  id: number;
  name?: string | null;
  payment_date?: string | null;
  amount: number;
  payment_type_id?: number | null;
  payment_type_name?: string | null;
  payment_account_id?: number | null;
  payment_account_name?: string | null;
  payment_account_code?: string | null;
  state?: string | null;
  is_out?: boolean;
}

export interface TaxClosingEntryFormData {
  id: number;
  rec_id?: number;
  name?: string | null;
  move_date?: string | null;
  state_id?: number;
  state?: string | null;
  state_name?: string | null;
  type_id?: number;
  type?: string | null;
  type_name?: string | null;
  industry_id?: number | null;
  industry_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  partner_id?: number | null;
  partner_name?: string | null;
  ref?: string | null;
  narration?: string | null;
  tax_statement_id?: number | null;
  tax_statement_name?: string | null;
  tax_statement_status?: string | null;
  amount_total?: number;
  total_debit?: number;
  total_credit?: number;
  is_balanced?: boolean;
  has_payment?: boolean;
  payment?: TaxPaymentVoucherData | null;
  journal_items?: TaxClosingEntryItem[];
}

export interface GetTaxClosingEntryFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data: TaxClosingEntryFormData;
}

export interface VatStatementFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data: VatStatementFormData;
}

export interface VatStatementListPayload {
  from_date: string | null;
  to_date: string | null;
  industry_id: number | null;
  search_word?: string | null;
  page: number;
  limit?: number;
}

export interface VatStatementListItem {
  id: number;
  name: string;
  status: string;
  remarks: string | null;
  to_date: string | null;
  file_date: string | null;
  from_date: string | null;
  input_vat: number;
  reference: string | null;
  output_vat: number;
  industry_id: number;
  net_vat?: number;
  net_payable_vat: number;
}

export interface VatStatementListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page_size: number;
  data: VatStatementListItem[];
}

export interface VatStatementActionPayload {
  statement_id: number;
  remarks?: string | null;
  industry_id?: number | null;
  /** Payment method used when the statement is validated (closing entry credits this account). */
  payment_type_id?: number | null;
  payment_account_id?: number | null;
  payment_date?: string | null;
  payment_method_name?: string | null;
}

export interface PayVatStatementPayload {
  statement_id: number;
  amount: number;
  payment_date?: string | null;
  payment_account_id?: number | null;
  payment_type_id?: number | null;
  reference?: string | null;
  remarks?: string | null;
  industry_id?: number | null;
  /** UI-only label used in the submit confirmation warning. */
  payment_method_name?: string | null;
}

export interface CreateVatRefundPayload {
  statement_id: number;
  refund_amount: number;
  credit_amount?: number;
  payment_type_id: number;
  date: string;
  remarks?: string | null;
}

export interface CreateVatAdjustmentPayload {
  statement_id: number;
  amount: number;
  adjustment_type: 'credit' | 'debit' | string;
  date?: string;
  payment_type_id?: number | null;
  account_id?: number | null;
  reference?: string | null;
  remarks?: string | null;
}

export interface VatStatementActionData {
  id?: number;
  statement_id?: number;
  status?: string | null;
  closing_move_id?: number | null;
  closing_move_name?: string | null;
  refund_count?: number;
  total_refund_amount?: number;
  refund_move_id?: number | null;
  refund_move_name?: string | null;
  sales_vat?: number;
  purchase_vat?: number;
  credit_utilized?: number;
  net_payable_vat?: number;
}

export interface VatStatementActionResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: VatStatementActionData | null;
}
