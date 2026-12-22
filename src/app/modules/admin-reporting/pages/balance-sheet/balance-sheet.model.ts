export type BalanceSheetDrilldownType =
  | 'account'
  | 'current_year_profit'
  | 'previous_year_profit';

export type BalanceSheetComparisonPreset =
  | 'none'
  | 'previous_month'
  | 'previous_quarter'
  | 'previous_year'
  | 'custom';

export interface BalanceSheetColumn {
  key: string;
  date: string;
  label: string;
  fy_start: string;
  is_primary: boolean;
}

export interface BalanceSheetBalanceCheck {
  key: string;
  date: string;
  total_assets: number;
  total_liabilities_and_equity: number;
  difference: number;
  is_balanced: boolean;
}

export interface BalanceSheetAccountItem {
  account_id: number | null;
  drilldown_type: BalanceSheetDrilldownType;
  code: string;
  name: string;
  values: number[];
}

export type BalanceSheetRowType =
  | 'section'
  | 'group'
  | 'subsection'
  | 'account_group'
  | 'subtotal'
  | 'section_total'
  | 'grand_total';

export interface BalanceSheetRow {
  key: string;
  label: string;
  row_type: BalanceSheetRowType;
  level: number;
  /** One value per `columns[]` entry, aligned by index; NULL for pure heading rows. */
  values: number[] | null;
  accounts: BalanceSheetAccountItem[];
}

/**
 * Backend-computed KPI totals for one period. These are the ONLY source for
 * the KPI cards: the report never derives them on the client.
 * `null` means "the backend did not supply this figure" and is rendered as a
 * placeholder, never as a silent zero.
 */
export interface BalanceSheetTotals {
  total_assets: number | null;
  total_liabilities: number | null;
  total_equity: number | null;
  balance_difference: number | null;
  is_balanced?: boolean | null;
}

/** Tolerated metric-keyed array payload shape: `{ total_assets: [..], ... }`. */
export type BalanceSheetTotalsMetricMap = {
  [K in keyof BalanceSheetTotals]?: Array<number | null> | null;
};

export interface AdminBalanceSheetData {
  as_of_date: string;
  include_unposted: boolean;
  hide_zero_lines: boolean;
  fiscal_year_start_month: number;
  has_unposted_entries: boolean;
  unposted_entries_count: number;
  unbalanced_moves_count: number;
  columns: BalanceSheetColumn[];
  balances_check: BalanceSheetBalanceCheck[];
  rows: BalanceSheetRow[];
  /** KPI totals keyed by column key, or a metric-keyed array map. */
  totals?: Record<string, BalanceSheetTotals | null> | BalanceSheetTotalsMetricMap | null;
  /** Account types/codes that could not be classified and were surfaced instead of dropped. */
  unmapped_accounts?: Array<string | { code?: string; name?: string; account_type?: string }> | null;
}

export interface GetAdminBalanceSheetRequest {
  as_of_date?: string | null;
  comparison_dates?: string[] | null;
  include_unposted?: boolean;
  hide_zero_lines?: boolean;
  fiscal_year_start_month?: number;
  /** Omitted when empty so the API falls back to the active fuel station. */
  industry_ids?: number[];
}

export interface GetAdminBalanceSheetResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: AdminBalanceSheetData;
}

export interface GetAdminBalanceSheetAccountItemsRequest {
  account_id?: number | null;
  drilldown_type: BalanceSheetDrilldownType;
  as_of_date?: string | null;
  include_unposted?: boolean;
  fiscal_year_start_month?: number;
  limit?: number;
  offset?: number;
  /** Omitted when empty so the API falls back to the active fuel station. */
  industry_ids?: number[];
}

export interface BalanceSheetDrilldownLine {
  line_id: number;
  move_id: number;
  move_name: string;
  move_ref: string;
  move_date: string;
  move_type: string;
  move_state: string;
  partner_id: number | null;
  partner_name: string;
  account_code: string;
  account_name: string;
  label: string;
  debit: number;
  credit: number;
  signed_amount: number;
  running_balance: number;
}

export interface AdminBalanceSheetDrilldownData {
  drilldown_type: BalanceSheetDrilldownType;
  as_of_date: string;
  fy_start_date: string | null;
  include_unposted: boolean;
  fiscal_year_start_month: number;
  account: {
    id: number | null;
    code: string;
    name: string;
    type_code?: string;
    type_name?: string;
  };
  total_records: number;
  total_debit: number;
  total_credit: number;
  total_balance: number;
  items: BalanceSheetDrilldownLine[];
}

export interface GetAdminBalanceSheetAccountItemsResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: AdminBalanceSheetDrilldownData;
}

export interface PrintAdminBalanceSheetRequest extends GetAdminBalanceSheetRequest {
  unfold_all?: boolean;
  expanded_keys?: string[];
}
