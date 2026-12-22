export interface TrialBalanceRow {
  account_id: number | null;
  account_code: string;
  account_name: string;
  account_type: string;
  account_group: string;
  normal_balance: string | null;
  opening_debit: string;
  opening_credit: string;
  period_debit: string;
  period_credit: string;
  closing_debit: string;
  closing_credit: string;
  opening_balance: string;
  period_balance: string;
  closing_balance: string;
  line_count: number;
  member_count: number;
}

export interface TrialBalanceSummary {
  opening_debit: string;
  opening_credit: string;
  period_debit: string;
  period_credit: string;
  closing_debit: string;
  closing_credit: string;
  opening_difference: string;
  period_difference: string;
  closing_difference: string;
  difference: string;
  is_balanced: boolean;
  validation_status: string;
  partial_scope?: boolean;
}

export interface TrialBalanceReport {
  filters: Record<string, unknown>;
  scope: string;
  currency: { code: string; symbol: string; precision: number };
  generated_at: string;
  meta: {
    from_date: string;
    to_date: string;
    group_by: string;
    scope: string;
    partial_scope: boolean;
    is_balanced: boolean;
    validation_status: string;
  };
  summary: TrialBalanceSummary;
  rows: TrialBalanceRow[];
  totals: Record<string, string>;
  pagination: { page: number; page_size: number; total: number; total_pages: number };
}
