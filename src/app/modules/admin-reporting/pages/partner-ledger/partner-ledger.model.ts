export interface AdminPartnerLedgerPayload {
  start_date?: string | null;
  end_date?: string | null;
  account_classifications?: AdminPartnerLedgerAccountClassification[];
  partner_ids?: number[];
  include_draft?: boolean;
}

export interface AdminPartnerLedgerReportPdfPayload {
  partner_id: number;
  start_date?: string | null;
  end_date?: string | null;
  include_draft?: boolean;
  account_classifications?: AdminPartnerLedgerAccountClassification[];
}

export interface AdminPartnerLedgerPartner {
  id: number;
  name: string;
  is_fuel_customer: boolean;
  is_fuel_vendor: boolean;
}

export interface AdminPartnerLedgerPartnersResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AdminPartnerLedgerPartner[];
}

export interface AdminPartnerLedgerPreviewResponse {
  success?: boolean;
  message?: string;
  data?: {
    transaction_type?: string;
    html?: string;
  };
}

export type AdminPartnerLedgerAccountClassification =
  | 'receivable'
  | 'non_trade_receivable'
  | 'payable'
  | 'non_trade_payable';

export interface AdminPartnerLedgerTransaction {
  move_line_id: number;
  move_id: number;
  date: string | null;
  due_date?: string | null;
  transaction_type: string;
  transaction_type_display?: string | null;
  journal: string | null;
  reference: string | null;
  account_id: number;
  account_name?: string | null;
  account_code: string | null;
  debit: number;
  credit: number;
  balance: number;
}

export interface AdminPartnerLedgerSubtotal {
  initial_balance?: number;
  total_debit: number;
  total_credit: number;
  balance: number;
  closing_balance?: number;
}

export interface AdminPartnerLedgerGroup {
  partner_id: number;
  partner_name: string;
  initial_balance: number;
  transactions: AdminPartnerLedgerTransaction[];
  subtotal: AdminPartnerLedgerSubtotal;
}

export interface AdminPartnerLedgerGrandTotal {
  initial_balance?: number;
  total_debit: number;
  total_credit: number;
  balance: number;
  closing_balance?: number;
}

export interface AdminPartnerLedgerResponse {
  code: number;
  status: boolean;
  message?: string;
  grand_total?: AdminPartnerLedgerGrandTotal;
  data?: AdminPartnerLedgerGroup[];
}
