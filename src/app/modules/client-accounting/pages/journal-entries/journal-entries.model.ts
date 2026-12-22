export interface ClientJournalEntryItem {
  id?: number;
  status: string;
  entry_date: string;
  entry_number: string;
  partner_name: string;
  total_amount: number;
  entry_category?: 'account_move' | 'journal_entry' | string;
  type?: string;
  move_type?: string;
}

export interface GetClientAccountJournalEntryListRequest {
  status_ids?: number[];
  from_date?: string;
  to_date?: string;
  column?: string | null;
  search_word?: string | null;
  page: number;
  limit?: number;
}

export interface GetClientAccountJournalEntryListResponse {
  code: number;
  status: boolean;
  message?: string;
  data: ClientJournalEntryItem[] | { data?: ClientJournalEntryItem[]; total_records?: number };
  total_records?: number;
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

export interface JournalEntryLineItem {
  id?: number | null;
  name?: string | null;
  debit?: number | null;
  credit?: number | null;
  account_id?: number | null;
  account_code?: string | null;
  account_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  partner_name?: string | null;
  description?: string | null;
}

export interface JournalEntryDetailData {
  journal_entry_id: number;
  journal_entry_date?: string | null;
  journal_entry_name?: string | null;
  journal_entry_status?: string | null;
  linked_payments?: {
    id: number;
    name: string | null;
    is_out: boolean;
    payment_date?: string | null;
    amount?: number | null;
    amount_allocated?: number | null;
  }[];
  has_reconciled_items?: boolean;
  is_manual_direct_entry?: boolean;
  is_netting_off?: boolean;
  reconciled_items_count?: number | null;
  reconciliation_summary?: {
    total_amount?: number | null;
    reconciled_amount?: number | null;
    remaining_amount?: number | null;
  } | null;
  journal_items?: JournalEntryLineItem[] | null;
}

export interface AvailableJournalEntryPayment {
  payment_id: number;
  payment_name: string | null;
  payment_date: string | null;
  payment_type: 'Customer Receipt' | 'Vendor Payment';
  payment_amount: number | null;
  amount_residual: number;
}

export interface GetAvailableJournalEntryPaymentsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AvailableJournalEntryPayment[];
}

export interface AvailablePaymentJournalEntry {
  move_id: number;
  move_name: string | null;
  move_date: string | null;
  source_line_ids: number[];
  original_amount: number;
  reconciled_amount: number;
  outstanding_amount: number;
}

export interface GetAvailablePaymentJournalEntriesResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AvailablePaymentJournalEntry[];
}

export interface ClientJournalEntryReconciliationCandidate {
  move_id: number;
  move_name?: string | null;
  move_date?: string | null;
  ref?: string | null;
  state?: string | null;
  move_line_id: number;
  account_id?: number | null;
  account_name?: string | null;
  partner_id?: number | null;
  partner_name?: string | null;
  debit?: number | null;
  credit?: number | null;
  residual_amount?: number | null;
  line_type?: string | null;
  selected_move_line_id: number;
}

export interface GetClientJournalEntryReconciliationListResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientJournalEntryReconciliationCandidate[] | null;
}

export interface ReconcileClientJournalEntryRequest {
  selected_move_id: number;
  candidate_move_id: number;
}

export interface ReconcileClientJournalEntryResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: unknown;
}

export interface AccountDropdownItem {
  id: number;
  name: string;
  code?: string | null;
  account_type_name?: string | null;
}

export interface GetAccountDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AccountDropdownItem[];
}

export interface PartnerDropdownItem {
  id: number;
  name?: string;
  partner_name?: string;
  mobile_user_name?: string;
}

export interface GetPartnersDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: PartnerDropdownItem[];
}

export interface CreateJournalEntryLine {
  id?: number | null;
  account_id: number;
  mobile_user_id?: number | null;
  name: string;
  debit: number;
  credit: number;
}

export interface CreateJournalEntryRequest {
  move_date: string;
  lines: CreateJournalEntryLine[];
}

export interface CreateJournalEntryResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: unknown;
}

export interface UpdateJournalEntryRequest {
  move_id: number;
  move_date: string;
  lines: CreateJournalEntryLine[];
}

export interface UpdateJournalEntryResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: unknown;
}

export interface GetJournalEntryDetailResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: JournalEntryDetailData;
}
