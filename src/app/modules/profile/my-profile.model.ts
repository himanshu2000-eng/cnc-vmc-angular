import { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';

export type { MyProfile, GetMyProfileResponse } from '../../core/models/user.model';
export { formatProfileImageUrl } from '../../core/models/user.model';

export interface UpdateMyProfileRequest {
  name: string;
  mobile_number: string | null;
  street: string | null;
  city_id: number | null;
  state_id: number | null;
  country_id: number | null;
  reporting_company_name?: string | null;
  reporting_phone?: string | null;
  reporting_email?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_logo?: LogoDocument | null;
  reporting_logo_id?: number | null;
  reporting_theme_color?: string | null;
  reporting_street?: string | null;
  reporting_city_id?: number | null;
  reporting_state_id?: number | null;
  reporting_country_id?: number | null;
  reporting_pincode?: string | null;
}

export interface UpdateMyProfileResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface IndustryReportingData {
  industry_id: number;
  industry_name?: string;
  override_reporting: boolean;
  reporting_company_name?: string;
  reporting_phone?: string;
  reporting_email?: string;
  reporting_gst_number?: string;
  reporting_vat_number?: string;
  reporting_cin_number?: string;
  reporting_logo_id?: number | null;
  reporting_logo_url?: string | null;
  reporting_watermark_logo_id?: number | null;
  reporting_watermark_logo_url?: string | null;
  reporting_theme_color?: string;
  reporting_label_color?: string;
  reporting_value_color?: string;
  reporting_table_header_color?: string;
  reporting_street?: string;
  reporting_city_id?: number | null;
  reporting_city_name?: string;
  reporting_state_id?: number | null;
  reporting_state_name?: string;
  reporting_country_id?: number | null;
  reporting_country_name?: string;
  reporting_pincode?: string;
  owner_defaults?: Partial<IndustryReportingData>;
  station_custom?: Partial<IndustryReportingData>;
}

export interface GetIndustryReportingResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: IndustryReportingData | null;
}

export interface SaveIndustryReportingRequest {
  industry_id: number;
  override_reporting: boolean;
  reporting_company_name?: string | null;
  reporting_phone?: string | null;
  reporting_email?: string | null;
  reporting_gst_number?: string | null;
  reporting_vat_number?: string | null;
  reporting_cin_number?: string | null;
  reporting_logo?: LogoDocument | null;
  reporting_logo_id?: number | null;
  reporting_watermark_logo?: LogoDocument | null;
  reporting_watermark_logo_id?: number | null;
  reporting_theme_color?: string | null;
  reporting_label_color?: string | null;
  reporting_value_color?: string | null;
  reporting_table_header_color?: string | null;
  reporting_street?: string | null;
  reporting_city_id?: number | null;
  reporting_state_id?: number | null;
  reporting_country_id?: number | null;
  reporting_pincode?: string | null;
}

export interface SaveIndustryReportingResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    industry_id: number;
    override_reporting: boolean;
  };
}

export interface ClientIndustryData {
  id: number;
  name: string;
  fuel_company_id?: number | null;
  fuel_company_name?: string | null;
  debit_invoice_code?: string | null;
  daily_invoice_code?: string | null;
  browser_debit_invoice_code?: string | null;
  browser_public_sales_invoice_code?: string | null;
  day_start_time?: string | null;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  profile_id?: number | null;
  image_url?: string | null;
}

export interface GetClientIndustryDataResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientIndustryData | null;
}

export interface SaveClientIndustryDataRequest {
  industry_id: number;
  name: string;
  debit_invoice_code?: string | null;
  daily_invoice_code?: string | null;
  browser_debit_invoice_code?: string | null;
  browser_public_sales_invoice_code?: string | null;
  day_start_time?: string | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  document?: LogoDocument | null;
}

export interface SaveClientIndustryDataResponse {
  code: number;
  status: boolean;
  message?: string;
}
