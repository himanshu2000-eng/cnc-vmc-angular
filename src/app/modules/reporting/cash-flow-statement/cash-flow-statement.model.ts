export interface CashFlowDifferenceItem {
  move_id?: number | null;
  move_name?: string | null;
  account_id?: number | null;
  account_code?: string | null;
  account_name?: string | null;
  amount?: number | null;
  reason?: string | null;
  classification?: string | null;
}

export type CashFlowComparisonPreset =
  | 'none'
  | 'previous_period'
  | 'previous_year'
  | 'custom';

export type CashFlowRowType =
  | 'section'
  | 'subsection'
  | 'account_group'
  | 'subtotal'
  | 'section_total'
  | 'grand_total';

export type CashFlowDrilldownScope = 'period' | 'opening_cash' | 'closing_cash';

export interface CashFlowComparisonPeriodInput {
  from_date: string;
  to_date: string;
  label?: string | null;
}

export interface CashFlowColumn {
  key: string;
  from_date: string;
  to_date: string;
  label: string;
  is_primary: boolean;
}

export interface CashFlowAccountItem {
  account_id: number;
  drilldown_scope: CashFlowDrilldownScope;
  row_key: string;
  code: string;
  name: string;
  values: number[];
}

export interface CashFlowRow {
  key: string;
  label: string;
  row_type: CashFlowRowType;
  level: number;
  values: number[] | null;
  accounts: CashFlowAccountItem[];
}

export interface CashFlowReconciliationCheck {
  key: string;
  from_date: string;
  to_date: string;
  opening_cash: number;
  net_cash_flow: number;
  expected_closing_cash: number;
  closing_cash: number;
  difference: number;
  is_reconciled: boolean;
  fx_effect?: number | null;
  net_increase?: number | null;
  difference_items?: CashFlowDifferenceItem[] | null;
  ambiguous_items?: CashFlowDifferenceItem[] | null;
  reconciliation_items?: CashFlowDifferenceItem[] | null;
}

export interface ClientCashFlowStatementData {
  from_date: string;
  to_date: string;
  include_unposted: boolean;
  hide_zero_lines: boolean;
  has_unposted_entries: boolean;
  unposted_entries_count: number;
  unbalanced_moves_count: number;
  columns: CashFlowColumn[];
  reconciliation_check: CashFlowReconciliationCheck[];
  rows: CashFlowRow[];
}

export interface GetClientCashFlowStatementRequest {
  from_date?: string | null;
  to_date?: string | null;
  comparison_periods?: CashFlowComparisonPeriodInput[] | null;
  include_unposted?: boolean;
  hide_zero_lines?: boolean;
  /** Selected fuel stations. Omitted when empty so the API falls back to the active station. */
  industry_ids?: number[];
}

export interface GetClientCashFlowStatementResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ClientCashFlowStatementData;
}

export interface GetClientCashFlowStatementAccountItemsRequest {
  account_id: number;
  drilldown_scope: CashFlowDrilldownScope;
  row_key?: string | null;
  from_date?: string | null;
  to_date?: string | null;
  include_unposted?: boolean;
  industry_ids?: number[];
  limit?: number;
  offset?: number;
}

export interface CashFlowDrilldownLine {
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

export interface ClientCashFlowDrilldownData {
  drilldown_scope: CashFlowDrilldownScope;
  row_key: string | null;
  from_date: string;
  to_date: string;
  include_unposted: boolean;
  account: {
    account_id: number;
    code: string;
    name: string;
    type_code: string;
    type_name: string;
    classification: string;
  };
  total_records: number;
  total_debit: number;
  total_credit: number;
  total_balance: number;
  items: CashFlowDrilldownLine[];
}

export interface GetClientCashFlowStatementAccountItemsResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ClientCashFlowDrilldownData;
}

export interface PrintClientCashFlowStatementRequest extends GetClientCashFlowStatementRequest {
  unfold_all?: boolean;
  expanded_keys?: string[] | null;
}
