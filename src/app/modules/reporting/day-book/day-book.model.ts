export interface DayBookTransaction {
  id: number;
  detail_id: number;
  entry_number: string | null;
  category: string;
  category_label: string | null;
  partner_id: number | null;
  partner_name: string | null;
  debit: string;
  credit: string;
}

export interface DayBookCategory {
  key: string;
  label: string;
  total_debit: string;
  total_credit: string;
  transaction_count: number;
  transactions: DayBookTransaction[];
}

export interface DayBookDay {
  date: string;
  total_debit: string;
  total_credit: string;
  transaction_count: number;
  categories: DayBookCategory[];
}

export interface DayBookSummary {
  total_debit: string;
  total_credit: string;
  total_transactions: number;
}

export interface DayBookFilterOptions {
  stations: StationOption[];
  partners: FilterOption[];
}

export interface DayBookAppliedFilters {
  date_from: string | null;
  date_to: string | null;
  industry_id: number | null;
  partner_id: number | null;
}

export interface DayBookCurrency {
  code: string;
  symbol: string;
  precision: number;
}

export interface DayBookMetadata {
  title: string;
  subtitle: string;
  company_name: string;
  fuel_station_name: string;
  scope: string;
  currency: DayBookCurrency;
  reporting_period: { date_from: string; date_to: string };
  generated_at: string;
  timezone: string;
}

export interface FilterOption {
  id: number;
  name: string;
  code?: string | null;
}

export interface StationOption extends FilterOption {
  company_id?: number | null;
  company_name?: string | null;
}

export interface DayBookReport {
  report_metadata: DayBookMetadata;
  applied_filters: DayBookAppliedFilters;
  summary: DayBookSummary;
  days: DayBookDay[];
  filter_options: DayBookFilterOptions;
  currency: DayBookCurrency;
}
