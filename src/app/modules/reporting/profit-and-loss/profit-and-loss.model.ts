export type ProfitAndLossComparisonPreset =
  | 'none'
  | 'previous_period'
  | 'previous_year'
  | 'custom';

export type ProfitAndLossRowType =
  | 'account_group'
  | 'subtotal'
  | 'grand_total';

export interface ProfitAndLossComparisonPeriodInput {
  from_date: string;
  to_date: string;
  label?: string | null;
}

export interface ProfitAndLossColumn {
  key: string;
  from_date: string;
  to_date: string;
  label: string;
  is_primary: boolean;
}

export interface ProfitAndLossAccountItem {
  account_id: number;
  code: string;
  name: string;
  values: number[];
}

export interface ProfitAndLossRow {
  key: string;
  label: string;
  row_type: ProfitAndLossRowType;
  level: number;
  values: number[];
  accounts: ProfitAndLossAccountItem[];
}

export interface ClientProfitAndLossData {
  from_date: string;
  to_date: string;
  include_unposted: boolean;
  hide_zero_lines: boolean;
  has_unposted_entries: boolean;
  unposted_entries_count: number;
  unbalanced_moves_count: number;
  columns: ProfitAndLossColumn[];
  rows: ProfitAndLossRow[];
}

export interface GetClientProfitAndLossRequest {
  from_date?: string | null;
  to_date?: string | null;
  comparison_periods?: ProfitAndLossComparisonPeriodInput[] | null;
  include_unposted?: boolean;
  hide_zero_lines?: boolean;
  industry_ids?: number[];
}

export interface GetClientProfitAndLossResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ClientProfitAndLossData;
}

export interface GetClientProfitAndLossAccountItemsRequest {
  account_id: number;
  from_date?: string | null;
  to_date?: string | null;
  include_unposted?: boolean;
  limit?: number;
  offset?: number;
  industry_ids?: number[];
}

export interface ProfitAndLossDrilldownLine {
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

export interface ClientProfitAndLossDrilldownData {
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
  items: ProfitAndLossDrilldownLine[];
}

export interface GetClientProfitAndLossAccountItemsResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ClientProfitAndLossDrilldownData;
}

export interface PrintClientProfitAndLossRequest extends GetClientProfitAndLossRequest {
  unfold_all?: boolean;
  expanded_keys?: string[] | null;
}
