export type GeneralLedgerPanelMode = 'admin' | 'client';

export type GeneralLedgerPreset =
  | 'today'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'last_quarter'
  | 'this_fy'
  | 'last_fy'
  | 'custom';

export type GeneralLedgerAccountScope = 'all' | 'selected';

export type GeneralLedgerExportFormat = 'xlsx' | 'pdf';

export interface GeneralLedgerCurrency {
  code: string;
  symbol: string;
  precision: number;
}

/** Backend scope is descriptive; only known labels are rendered, all fields are optional. */
export interface GeneralLedgerScope {
  company_id?: number | null;
  company_name?: string | null;
  industry_ids?: number[] | null;
  fuel_station_names?: string[] | null;
  [key: string]: unknown;
}

export interface GeneralLedgerFilterOption {
  id: number;
  name: string;
  code?: string | null;
}

/** Optional summary filter options supplied by the backend (Phase 4). */
export interface GeneralLedgerFilterOptions {
  journals?: GeneralLedgerFilterOption[];
  account_groups?: GeneralLedgerFilterOption[];
  account_types?: GeneralLedgerFilterOption[];
  companies?: GeneralLedgerFilterOption[];
}

export interface GeneralLedgerAccountRow {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: string;
  account_type_id: number;
  account_group_id: number | null;
  opening_balance: string;
  opening_debit: string;
  opening_credit: string;
  period_debit: string;
  period_credit: string;
  net_movement: string;
  closing_balance: string;
  transaction_count: number;
}

export interface GeneralLedgerTotals {
  opening_balance: string;
  period_debit: string;
  period_credit: string;
  net_movement: string;
  closing_balance: string;
  transaction_count: number;
  account_count: number;
}

export interface GeneralLedgerReportFilters {
  date_from: string;
  date_to: string;
  fiscal_year_start_month: number;
  industry_ids: number[];
  company_id: number | null;
  account_ids: number[];
  account_types: number[];
  account_group_ids: number[];
  journal_ids: number[];
  partner_ids: number[];
  include_draft: boolean;
  only_with_transactions: boolean;
  only_nonzero: boolean;
  search: string;
}

export interface GeneralLedgerReportData {
  filters: GeneralLedgerReportFilters;
  /** Backend returns "admin" | "client" (older shape was an object). */
  scope: GeneralLedgerScope | string;
  /** Display context is returned at the data root by the backend. */
  company_name?: string | null;
  fuel_station_names?: string[] | null;
  currency: GeneralLedgerCurrency;
  accounts: GeneralLedgerAccountRow[];
  totals: GeneralLedgerTotals;
  generated_at: string;
  filter_options?: GeneralLedgerFilterOptions | null;
}

export interface GeneralLedgerResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: GeneralLedgerReportData;
}

export interface GeneralLedgerTransaction {
  line_id: number;
  move_id: number;
  date: string;
  journal_id: number | null;
  journal_name: string;
  journal_code: string;
  move_name: string;
  move_type: string;
  state: string;
  state_code: string;
  ref: string | null;
  partner_id: number | null;
  partner_name: string | null;
  label: string | null;
  debit: string;
  credit: string;
  running_balance: string;
  amount_currency: string | null;
  currency_code: string | null;
  source_document_type: string | null;
  source_document_id: number | null;
  source_document_reference: string | null;
  is_reversal: boolean;
}

export interface GeneralLedgerPagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface GeneralLedgerAccountTransactionsData {
  account: GeneralLedgerAccountRow;
  opening_balance: string;
  period_debit: string;
  period_credit: string;
  closing_balance: string;
  transaction_count: number;
  transactions: GeneralLedgerTransaction[];
  pagination: GeneralLedgerPagination;
}

export interface GeneralLedgerTransactionsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: GeneralLedgerAccountTransactionsData;
}

export interface GeneralLedgerTransactionsRequest extends GeneralLedgerReportFilters {
  account_id: number;
  page: number;
  page_size: number;
}

export interface GeneralLedgerExportRequest extends GeneralLedgerReportFilters {
  account_id?: number;
  format: GeneralLedgerExportFormat;
}
