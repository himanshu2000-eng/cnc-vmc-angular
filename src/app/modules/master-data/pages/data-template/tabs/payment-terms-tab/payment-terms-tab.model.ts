export interface TemplatePaymentTermListItem {
  id: number;
  name: string;
  days: number;
  is_template?: boolean;
  industry_id?: number | null;
}

export interface GetTemplatePaymentTermListPayload {
  page?: number;
  limit?: number;
  search_word?: string | null;
}

export interface GetTemplatePaymentTermListResponse {
  code: number;
  message?: string;
  status: boolean;
  data: TemplatePaymentTermListItem[];
  page_size?: number;
  total_pages?: number;
  total_records?: number;
}

export interface CreateTemplatePaymentTermPayload {
  name: string;
  days: number;
}

export interface UpdateTemplatePaymentTermPayload {
  res_id: number;
  name: string;
  days: number;
}

export interface TemplatePaymentTermMutationResponse {
  code: number;
  message?: string;
  status: boolean;
  id?: number;
}
