export interface ReconciledJournalItem {
  move_line_id: number;
  move_id: number;
  journal_entry?: string | null;
  journal_entry_date?: string | null;
  account_id?: number | null;
  account_name?: string | null;
  account_code?: string | null;
  partner_id?: number | null;
  partner_name?: string | null;
  description?: string | null;
  debit?: number | null;
  credit?: number | null;
  full_reconcile_id?: number | null;
  partial_reconcile_id?: number | null;
  partial_reconcile_ids?: Array<number | { partial_reconcile_id?: number | null }> | null;
  amount_reconciled?: number | null;
  matching_number?: string | null;
  is_related_document?: boolean;
}

export interface GetDirectJournalEntryReconciledItemsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ReconciledJournalItem[];
}
