import { LogoDocument } from '../../../../shared/components/logo-upload/logo-upload.model';

export interface AdminReportingData {
  reporting_company_name?: string | null;
  reporting_phone?: string | null;
  reporting_email?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_logo_id?: number | null;
  reporting_logo_url?: string | null;
  reporting_watermark_logo_id?: number | null;
  reporting_watermark_logo_url?: string | null;
  reporting_theme_color?: string | null;
  reporting_label_color?: string | null;
  reporting_value_color?: string | null;
  reporting_table_header_color?: string | null;
  reporting_street?: string | null;
  reporting_city_id?: number | null;
  reporting_city_name?: string | null;
  reporting_state_id?: number | null;
  reporting_state_name?: string | null;
  reporting_country_id?: number | null;
  reporting_country_name?: string | null;
  reporting_pincode?: string | null;
}

export interface GetAdminReportingResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AdminReportingData | null;
}

export interface SaveAdminReportingRequest {
  reporting_company_name?: string | null;
  reporting_phone?: string | null;
  reporting_email?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_theme_color?: string | null;
  reporting_label_color?: string | null;
  reporting_value_color?: string | null;
  reporting_table_header_color?: string | null;
  reporting_street?: string | null;
  reporting_pincode?: string | null;
  reporting_city_id?: number | null;
  reporting_state_id?: number | null;
  reporting_logo?: LogoDocument | null;
  reporting_watermark_logo?: LogoDocument | null;
}

export interface SaveAdminReportingResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AdminReportingData | null;
}
