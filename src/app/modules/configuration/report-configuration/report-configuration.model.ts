export interface ReportSettingsData {
  vat_start_date: string | null;
  vat_payment_partner_id: number | null;
  vat_payment_partner_name?: string | null;
  vat_period_type: 'monthly' | 'quarterly' | string | null;
  vat_filing_deadline_days: number | null;
  gst_start_date: string | null;
  gst_payment_partner_id: number | null;
  gst_payment_partner_name?: string | null;
  gst_period_type: 'monthly' | 'quarterly' | string | null;
  gst_filing_deadline_days: number | null;
}

export interface GetReportSettingsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ReportSettingsData & { record?: ReportSettingsData };
}

export interface UpdateReportSettingsPayload {
  vat_start_date?: string | null;
  vat_payment_partner_id?: number | null;
  vat_period_type?: string | null;
  vat_filing_deadline_days?: number | null;
  gst_start_date?: string | null;
  gst_payment_partner_id?: number | null;
  gst_period_type?: string | null;
  gst_filing_deadline_days?: number | null;
}

export interface UpdateReportSettingsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ReportSettingsData;
}
