import type { AccountMoveImage, JournalItem, TaxBreakdownItem } from '../../../../../../../../../core/models/common.model';
export type { AccountMoveImage, JournalItem } from '../../../../../../../../../core/models/common.model';

export interface ShiftDebitInvoiceLineTax {
  id: number;
  name: string;
  percentage?: number | null;
  is_vat?: boolean;
}

export interface ShiftDebitInvoiceLine {
  id?: number | null;
  product_id?: number | null;
  product_name?: string | null;
  nozzle_id?: number | null;
  nozzle_name?: string | null;
  quantity?: number | null;
  price?: number | null;
  tax_id?: number | null;
  tax_ids?: number[] | null;
  taxes?: ShiftDebitInvoiceLineTax[] | null;
  amount_untaxed?: number | null;
  amount_tax?: number | null;
  amount_total?: number | null;
  untaxed_amount?: number | null;
  tax_amount?: number | null;
  subtotal?: number | null;
}

export interface ShiftDebitInvoicePayment {
  id?: number | null;
  rec_id?: number | null;
  payment_relation_id?: number | null;
  payment_id: number;
  payment_name?: string | null;
  payment_date?: string | null;
  amount?: number | null;
  amount_allocated?: number | null;
}

export type ShiftDebitInvoiceImage = AccountMoveImage;

export function formatVehicleDisplay(
  vehicleName: unknown,
  vehicleNumber?: unknown,
  fallback = '',
): string {
  const clean = (val: unknown): string => {
    if (val === null || val === undefined || val === false) return '';
    const str = String(val).trim();
    return str && str !== 'false' ? str : '';
  };
  const name = clean(vehicleName);
  const number = clean(vehicleNumber);
  if (name && number) return `${name} (${number})`;
  return name || number || fallback;
}

export interface ShiftDebitInvoiceItem {
  id: number;
  name?: string | null;
  type?: string | null;
  type_id?: number | null;
  state?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  shift_id?: number | null;
  filler_id?: number | null;
  filler_name?: string | null;
  move_date?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  industry_id?: number | null;
  vehicle_id?: number | null;
  vehicle_name?: string | null;
  vehicle_number?: string | null;
  fuel_invoice_type_id?: number | null;
  amount_untaxed?: number | null;
  amount_tax?: number | null;
  amount_total?: number | null;
  amount_residual?: number | null;
  paid_amount?: number | null;
  payment_status?: string | null;
  tax_included?: boolean | null;
  tax_breakdown?: TaxBreakdownItem[] | null;
  lines?: ShiftDebitInvoiceLine[] | null;
  payments?: ShiftDebitInvoicePayment[] | null;
  journal_items?: JournalItem[] | null;
  images?: ShiftDebitInvoiceImage[] | null;
  files?: Array<string | ShiftDebitInvoiceImage> | null;
  attachments?: Array<string | ShiftDebitInvoiceImage> | null;
}

export interface GetClientAccountMoveListRequest {
  shift_id?: number | null;
  page: number;
  limit?: number;
  search_word?: string | null;
  invoice_type?: string;
  column?: string | null;
  status_ids?: number[];
  payment_status?: string[];
  due_filter?: string | null;
  type?: string;
  from_date?: string;
  to_date?: string;
}

export interface GetClientAccountMoveListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  data?: ShiftDebitInvoiceItem[];
}

export interface CreateClientAccountMoveRequest {
  move_date?: string;
  shift_id?: number | null;
  vehicle_id?: number | null;
  vehicle_number?: string | null;
  filler_id?: number | null;
  mobile_user_id?: number | null;
  payment_term_id?: number | null;
  fuel_invoice_type_id?: number | null;
  invoice_type?: string;
  daily_transaction_fuel?: boolean;
  type?: string;
  register_payment?: boolean;
  payment_type_id?: number | null;
  amount?: number | null;
  is_cash?: boolean;
  industry_id?: number | null;
  tax_included?: boolean | null;
  lines?: Array<{
    price?: number | null;
    product_id?: number | null;
    nozzle_id?: number | null;
    quantity?: number | null;
    tax_id?: number | null;
    tax_ids?: number[] | null;
  }> | null;
}

export interface CreateClientAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id?: number } | null;
}

export interface CreateClientAccountMoveFileRequest {
  base64_data: string;
  content_type: string;
  filename: string;
  move_id?: number | null;
}

export interface CreateClientAccountMoveFileResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteClientAccountMoveImageRequest {
  move_id: number;
  attachment_id: number;
}

export interface DeleteClientAccountMoveImageResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface UpdateClientAccountMoveRequest {
  id: number;
  type?: string | null;
  type_id?: number | null;
  name?: string | null;
  move_date?: string | null;
  state?: string | null;
  filler_id?: number | null;
  mobile_user_id?: number | null;
  payment_term_id?: number | null;
  industry_id?: number | null;
  vehicle_id?: number | null;
  vehicle_number?: string | null;
  shift_id?: number | null;
  fuel_invoice_type_id?: number | null;
  tax_included?: boolean | null;
  lines?: Array<{
    id?: number | null;
    price?: number | null;
    product_id?: number | null;
    nozzle_id?: number | null;
    quantity?: number | null;
    tax_id?: number | null;
    tax_ids?: number[] | null;
  }> | null;
  payments?: Array<{
    amount?: number | null;
    payment_id?: number | null;
  }> | null;
}

export interface UpdateClientAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface ConfirmClientAccountMoveRequest {
  id?: number;
  move_id?: number;
}

export interface ConfirmClientAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id?: number;
    name?: string | null;
    state_id?: number | null;
  };
}

export interface ResetClientAccountMoveToDraftRequest {
  id: number;
}

export interface ResetClientAccountMoveToDraftResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id?: number;
    name?: string | null;
    state_id?: number | null;
  };
}

export interface DeleteClientAccountMoveResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface FuelInvoiceTypeDropdownItem {
  id: number;
  name: string;
}

export interface GetFuelInvoiceTypeDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: FuelInvoiceTypeDropdownItem[];
}

export interface ShiftDebitInvoiceFormData {
  id: number;
  name?: string | null;
  type?: string | null;
  type_id?: number | null;
  move_date?: string | null;
  state?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  shift_id?: number | null;
  vehicle_id?: number | null;
  vehicle_name?: string | null;
  vehicle_number?: string | null;
  filler_id?: number | null;
  filler_name?: string | null;
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  payment_term_id?: number | null;
  payment_term_name?: string | null;
  due_date?: string | null;
  industry_id?: number | null;
  fuel_invoice_type_id?: number | null;
  amount_untaxed?: number | null;
  amount_tax?: number | null;
  amount_total?: number | null;
  amount_residual?: number | null;
  paid_amount?: number | null;
  payment_status?: string | null;
  tax_included?: boolean | null;
  tax_breakdown?: TaxBreakdownItem[] | null;
  lines?: ShiftDebitInvoiceLine[] | null;
  payments?: ShiftDebitInvoicePayment[] | null;
  journal_items?: JournalItem[] | null;
  images?: ShiftDebitInvoiceImage[] | null;
  files?: Array<string | ShiftDebitInvoiceImage> | null;
  attachments?: Array<string | ShiftDebitInvoiceImage> | null;
  customer?: {
    id?: number | null;
    name?: string | null;
    amount_due?: number | null;
    apply_credit?: boolean | null;
    credit_limit?: number | null;
  } | null;
}

export interface GetMobileUserDueAmountRequest {
  mobile_user_id: number;
}

export interface MobileUserDueAmountData {
  mobile_user_id?: number | null;
  mobile_user_name?: string | null;
  total_invoiced_amount?: number | null;
  total_paid_amount?: number | null;
  total_due_amount?: number | null;
  unallocated_payment_amount?: number | null;
  net_due_amount?: number | null;
}

export interface GetMobileUserDueAmountResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: MobileUserDueAmountData | {
    data?: MobileUserDueAmountData;
  };
}

export interface GetClientAccountMoveFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    code?: number;
    status?: boolean;
    data?: ShiftDebitInvoiceFormData;
  } | ShiftDebitInvoiceFormData | any;
}

export interface FuelStationCustomerDropdownItem {
  id: number;
  name: string;
  mobile_number?: string | null;
}

export interface GetFuelStationCustomersResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: FuelStationCustomerDropdownItem[];
}

export interface FuelstationUserDropdownItem {
  id: number;
  name: string;
  role_name?: string | null;
}

export interface GetFuelstationUsersDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: FuelstationUserDropdownItem[];
}

export interface AvailableClientInvoicePayment {
  payment_id: number;
  payment_name: string;
  payment_date?: string | null;
  payment_total: number;
  available_amount: number;
  default_allocation_amount: number;
}

export interface GetClientAvailablePaymentsForInvoiceRequest {
  move_id: number;
  mobile_user_id: number;
  shift_id?: number | null;
  type?: string;
}

export interface GetClientAvailablePaymentsForInvoiceResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: AvailableClientInvoicePayment[];
}

export interface CreateClientAccountMovePaymentRelRequest {
  move_id: number;
  payment_id: number;
  amount: number;
}

export interface CreateClientAccountMovePaymentRelResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
    move_id: number;
    payment_id: number;
    allocated_amount: number;
  };
}

export interface DeleteClientAccountMovePaymentRelResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface CreateClientAccountPaymentRequest {
  mobile_user_id: number;
  payment_date: string;
  amount: number;
  payment_type_id?: number | null;
  state?: string;
  is_out?: boolean | null;
  invoices?: Array<{ amount: number; move_id: number }>;
  shift_id?: number | null;
}

export interface CreateClientAccountPaymentResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id: number;
  };
}

export interface ClientInvoiceProductDropdownItem {
  id: number;
  name: string;
  price?: number | null;
  is_fuel?: boolean;
  tax_id?: number | null;
  tax_ids?: Array<number | { id?: number | null; tax_id?: number | null }> | null;
  taxes?: Array<{ id?: number | null; tax_id?: number | null }> | null;
}

export interface GetClientInvoiceProductsResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientInvoiceProductDropdownItem[];
}

export interface InvoiceNozzleDropdownItem {
  id: number;
  name: string;
}

export interface GetInvoiceNozzleDropdownRequest {
  fuel_type_id?: number | null;
  shift_id?: number | null;
}

export interface GetInvoiceNozzleDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: InvoiceNozzleDropdownItem[];
}

export interface ClientTaxDropdownItem {
  id: number;
  name: string;
  percentage?: number | null;
  min_unit_tax?: number | null;
  is_vat?: boolean;
}

export interface GetClientTaxDropdownListResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ClientTaxDropdownItem[];
}

export interface ClientRegisterPaymentRequest {
  move_id: number;
  amount: number;
  mobile_user_id?: number | null;
  payment_type_id?: number;
  is_out?: boolean | null;
}

export interface ClientRegisterPaymentResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    id?: number;
    name?: string;
    move_id?: number;
    amount?: number;
  };
}

export interface CustomerVehicleDropdownItem {
  id: number;
  name: string;
  number: string;
}

export interface GetCustomerVehicleDropdownRequest {
  customer_id: number;
}

export interface GetCustomerVehicleDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: CustomerVehicleDropdownItem[];
}
