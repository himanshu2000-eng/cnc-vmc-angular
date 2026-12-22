export interface ShiftFuelTypeSummaryItem {
  name?: string;
  fuel_type_name?: string;
  litres?: number;
  volume?: number;
  amount?: number;
  sales_value?: number;
  unit?: string;
}

export interface ShiftFuelQuantity {
  key: string;
  label: string;
  value: number;
}

export interface ShiftFuelWisePaymentCollection {
  payment_type_id?: number;
  payment_type_name?: string;
  type_id?: number | null;
  type_name?: string | null;
  type_code?: string | null;
  amount?: number;
}

export interface ShiftFuelWiseBreakdownItem {
  fuel_type_id?: number;
  fuel_name?: string;
  color?: string;
  unit?: string;
  total_collection_amount?: number;
  quantities?: Record<string, unknown>;
  payment_collections?: ShiftFuelWisePaymentCollection[];
}

export interface ShiftFuelBreakdownCard {
  fuel: ShiftFuelWiseBreakdownItem;
  quantities: ShiftFuelQuantity[];
  totalDispensed: number;
}

export interface ShiftProductWisePaymentCollection {
  payment_type_id?: number;
  payment_type_name?: string;
  type_id?: number | null;
  type_name?: string | null;
  type_code?: string | null;
  amount?: number;
  invoice_id?: number | null;
  split_id?: number | null;
  account_move_id?: number | null;
  is_invoiced?: boolean;
  has_invoice?: boolean;
  [key: string]: unknown;
}

export interface ShiftProductWiseBreakdownItem {
  product_id?: number;
  product_name?: string;
  color?: string;
  total_collection_amount?: number;
  quantities?: Record<string, unknown>;
  payment_collections?: ShiftProductWisePaymentCollection[];
}

export interface ShiftProductBreakdownCard {
  product: ShiftProductWiseBreakdownItem;
  quantities: ShiftFuelQuantity[];
  totalUnits: number;
}

export interface ShiftGlobalProductOverviewData {
  total_collection?: number;
  payment_collections?: ShiftProductWisePaymentCollection[];
  product_wise_breakdown?: ShiftProductWiseBreakdownItem[];
}

export interface GetShiftGlobalProductOverviewResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ShiftGlobalProductOverviewData;
}
