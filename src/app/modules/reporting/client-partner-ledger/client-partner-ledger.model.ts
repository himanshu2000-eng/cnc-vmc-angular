export interface ClientPartnerLedgerPayload {
  industry_ids: number[];
  start_date?: string | null;
  end_date?: string | null;
  account_classifications?: ClientPartnerLedgerAccountClassification[];
  partner_ids?: number[];
  include_draft?: boolean;
}

export interface ClientPartnerLedgerReportPdfPayload {
  industry_ids: number[];
  start_date?: string | null;
  end_date?: string | null;
  include_draft?: boolean;
  account_classifications?: ClientPartnerLedgerAccountClassification[];
  partner_id: number;
}

export interface ClientPartnersPayload {
  industry_ids: number[];
}

export interface ClientPartnerLedgerPartner {
  id: number;
  name: string;
  is_fuel_customer: boolean;
  is_fuel_vendor: boolean;
}

export interface ClientPartnerLedgerPartnersResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientPartnerLedgerPartner[];
}

export interface ClientPartnerLedgerPreviewResponse {
  success?: boolean;
  message?: string;
  data?: {
    transaction_type?: string;
    html?: string;
  };
}

export type ClientPartnerLedgerAccountClassification =
  | 'receivable'
  | 'non_trade_receivable'
  | 'payable'
  | 'non_trade_payable';

export interface ClientPartnerLedgerTransaction {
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

export interface ClientPartnerLedgerSubtotal {
  initial_balance?: number;
  total_debit: number;
  total_credit: number;
  balance: number;
  closing_balance?: number;
}

export interface ClientPartnerLedgerGroup {
  partner_id: number;
  partner_name: string;
  initial_balance: number;
  transactions: ClientPartnerLedgerTransaction[];
  subtotal: ClientPartnerLedgerSubtotal;
}

export interface ClientPartnerLedgerGrandTotal {
  initial_balance?: number;
  total_debit: number;
  total_credit: number;
  balance: number;
  closing_balance?: number;
}

export interface ClientPartnerLedgerResponse {
  code: number;
  status: boolean;
  message?: string;
  grand_total?: ClientPartnerLedgerGrandTotal;
  data?: ClientPartnerLedgerGroup[];
}

export interface ClientPartnerLedgerOverdueAdjustmentPayment {
  id: number;
  name: string;
  available_amount: number;
}

export interface ClientPartnerLedgerOverdueAdjustmentBill {
  id: number;
  name: string;
  outstanding_amount: number;
}

export interface ClientPartnerLedgerOverdueAdjustments {
  has_advance_payment: boolean;
  advance_payment_amount: number;
  advance_payments: ClientPartnerLedgerOverdueAdjustmentPayment[];
  has_outstanding_bill: boolean;
  outstanding_bill_amount: number;
  outstanding_bills: ClientPartnerLedgerOverdueAdjustmentBill[];
}

export interface ClientPartnerLedgerOverdueAdjustmentsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientPartnerLedgerOverdueAdjustments;
}
