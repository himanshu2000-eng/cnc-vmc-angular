import { JournalItem } from '../../../../core/models/common.model';

export interface InternalTransferItem {
  id: number;
  name: string;
  date: string;
  amount: number;
  from_payment_type_id: number;
  source_payment: string;
  to_payment_type_id: number;
  to_payment: string;
  narration?: string | null;
  state?: string;
}

export interface GetInternalTransferListRequest {
  page: number;
  limit: number;
  search_word?: string;
}

export interface GetInternalTransferListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: {
    records?: InternalTransferItem[];
    total_records?: number;
    page?: number;
    limit?: number;
  };
}

export interface InternalTransferFormData {
  id: number;
  name?: string;
  date?: string;
  amount?: number;
  from_payment_type_id?: number;
  from_payment_type_name?: string;
  to_payment_type_id?: number;
  to_payment_type_name?: string;
  narration?: string | null;
  state?: string;
  journal_items?: JournalItem[];
}

export interface GetInternalTransferFormResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: InternalTransferFormData;
}

export interface CreateInternalTransferRequest {
  from_payment_type_id: number;
  to_payment_type_id: number;
  amount: number;
  date?: string | null;
  narration?: string | null;
}

export interface CreateInternalTransferResponse {
  code?: number;
  status?: boolean;
  message?: string;
}

export interface UpdateInternalTransferRequest {
  id: number;
  from_payment_type_id?: number;
  to_payment_type_id?: number;
  amount?: number;
  date?: string | null;
  narration?: string | null;
}

export interface UpdateInternalTransferResponse {
  code?: number;
  status?: boolean;
  message?: string;
}

export interface DeleteInternalTransferResponse {
  code?: number;
  status?: boolean;
  message?: string;
}
