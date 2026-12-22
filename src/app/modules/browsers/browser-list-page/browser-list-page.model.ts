export interface BrowserPaymentBreakdownItem {
  payment_type_id: number;
  payment_type_name: string;
  type_code: string;
  amount: number;
  invoice_id?: number | null;
  split_id?: number | null;
  account_move_id?: number | null;
  move_id?: number | null;
  is_invoiced?: boolean;
  has_invoice?: boolean;
}

export interface BrowserTripSummary {
  debit_litres: number;
  debit_amount: number;
  debit_paid_amount: number;
  debit_remaining_amount: number;
  debit_count: number;
  debit_uninvoiced_count: number;
  public_litres: number;
  public_amount: number;
  public_count: number;
  public_uninvoiced_count: number;
  self_use_litres: number;
  self_use_amount?: number;
  self_use_count: number;
  transfer_in_litres?: number;
  transfer_out_litres?: number;
  transfer_count?: number;
  total_sales_amount: number;
  total_collected_amount: number;
  cash_collected: number;
  digital_collected: number;
  cash_handed_over: number;
  pending_cash: number;
  payment_breakdown: BrowserPaymentBreakdownItem[];
  debit_payment_breakdown?: BrowserPaymentBreakdownItem[];
  public_payment_breakdown?: BrowserPaymentBreakdownItem[];
}

export interface BrowserListItem {
  id: number;
  rec_id: number;
  name?: string | null;
  date: string;
  browser_vehicle_id?: number;
  browser_vehicle_name: string;
  browser_vehicle_number?: string;
  vehicle_capacity?: number | null;
  tank_id?: number | null;
  tank_name?: string;
  fuel_type_id?: number | null;
  fuel_type_name?: string | null;
  fuel_type_color?: string | null;
  nozzle_id?: number | null;
  nozzle_name?: string;
  filler_id?: number | null;
  filler_name?: string;
  driver_id?: number | null;
  driver_name?: string | null;
  total_litres: number;
  total_dispensed?: number;
  self_use_litres?: number;
  remaining_litres?: number;
  state: string;
  opening_litres?: number;
  opening_source_browser_id?: number | null;
  opening_source_browser_name?: string | null;
  transfer_in_litres?: number;
  transfer_out_litres?: number;
  loaded_litres?: number;
  load_count?: number;
  price?: number;
  loaded_price?: number;
  current_price?: number | null;
  vehicle_has_active_trip?: boolean;
  vehicle_current_stock?: number;
  can_load_fuel?: boolean;
  confirmed_at?: string | null;
  completed_at?: string | null;
  is_latest_for_vehicle?: boolean;
  description?: string | null;
  summary?: BrowserTripSummary | null;
  [key: string]: unknown;
}

export interface BrowserListRequest {
  page: number;
  limit?: number;
  column?: string;
  search_word?: string;
  browser_vehicle_id?: number;
  from_date?: string;
  to_date?: string;
  state?: string;
  shift_id?: number;
  status_ids?: number[];
}

export interface BrowserStatusOption {
  id: number;
  name: string;
}

export interface BrowserStatusDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: {
    data?: BrowserStatusOption[];
  };
}

export interface BrowserListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: BrowserListItem[];
}

export interface BrowserVehicleOption {
  id: number;
  name: string;
  number: string;
  capacity?: number | null;
}

export interface BrowserTankNozzleOption {
  id: number;
  name: string;
}

export interface BrowserFuelTypeOption {
  id: number;
  name: string;
  fuel_type_id?: number | null;
  fuel_type_name?: string;
  color_code?: string;
  nozzles?: BrowserTankNozzleOption[];
}

export interface BrowserVehiclesDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: BrowserVehicleOption[];
}

export interface BrowserFuelTypesDropdownResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: BrowserFuelTypeOption[];
}

export interface BrowserDetailsOption {
  price: number;
  opening_litres: number;
  current_stock?: number;
  free_capacity?: number | null;
  vehicle_state?: string;
  capacity?: number | null;
  vehicle_name?: string;
  vehicle_number?: string;
  tank_id?: number | null;
  tank_name?: string | null;
  fuel_type_id?: number | null;
  fuel_type_name?: string | null;
  has_active_trip?: boolean;
  active_trip_id?: number | null;
  active_trip_name?: string | null;
  active_trip_state?: string | null;
  draft_trip_count?: number;
}

export interface BrowserDetailsRequest {
  browser_vehicle_id: number;
}

export interface BrowserDetailsResponse {
  code: number;
  status: boolean;
  message?: string;
  price?: number;
  opening_litres?: number;
  current_stock?: number;
  free_capacity?: number | null;
  vehicle_state?: string;
  capacity?: number | null;
  vehicle_name?: string;
  vehicle_number?: string;
  tank_id?: number | null;
  tank_name?: string | null;
  fuel_type_id?: number | null;
  fuel_type_name?: string | null;
  has_active_trip?: boolean;
  active_trip_id?: number | null;
  active_trip_name?: string | null;
  active_trip_state?: string | null;
  draft_trip_count?: number;
  data?: BrowserDetailsOption | BrowserDetailsOption[];
}

export interface CreateBrowserDataRequest {
  browser_vehicle_id: number;
  driver_id?: number | null;
  description?: string;
  date?: string;
}

export interface UpdateBrowserDataRequest {
  id: number;
  browser_vehicle_id?: number;
  driver_id?: number | null;
  description?: string;
  date?: string;
}

export interface ConfirmCompleteBrowserRequest {
  browser_id: number;
  driver_id?: number | null;
}

export interface BrowserMutationResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface BrowserFormData {
  id: number;
  name?: string | null;
  date?: string;
  industry_id?: number;
  browser_vehicle_id: number;
  browser_vehicle_name?: string;
  browser_vehicle_number?: string;
  vehicle_capacity?: number | null;
  tank_id?: number | null;
  tank_name?: string;
  fuel_type_id?: number | null;
  fuel_type_name?: string | null;
  fuel_type_color?: string | null;
  opening_litres: number;
  opening_source_browser_id?: number | null;
  opening_source_browser_name?: string | null;
  transfer_in_litres?: number;
  transfer_out_litres?: number;
  loaded_litres: number;
  load_count?: number;
  total_litres: number;
  total_dispensed?: number;
  self_use_litres?: number;
  remaining_litres?: number;
  price: number;
  loaded_price?: number;
  current_price?: number | null;
  vehicle_has_active_trip?: boolean;
  vehicle_current_stock?: number;
  can_load_fuel?: boolean;
  state_id?: number;
  state?: string;
  description?: string | null;
  nozzle_id?: number | null;
  nozzle_name?: string | null;
  shift_id?: number | null;
  filler_id?: number | null;
  filler_name?: string | null;
  driver_id?: number | null;
  driver_name?: string | null;
  confirmed_at?: string | null;
  completed_at?: string | null;
  is_latest_for_vehicle?: boolean;
  summary?: BrowserTripSummary | null;
  [key: string]: unknown;
}

export interface BrowserFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: BrowserFormData;
}

export interface CreateBrowserResponse extends BrowserMutationResponse { }

export interface UpdateBrowserDataResponse extends BrowserMutationResponse { }

export interface DispenseLogItem {
  id: number;
  time: string;
  customer_name: string;
  customer_id?: number;
  description: string;
  quantity: number;
  price?: number;
  amount: number;
  density?: number;
  has_invoice?: boolean;
  invoice_id?: number;
  invoice_name?: string | null;
  date?: string;
}

export interface ShiftDayItem {
  id: number;
  date: string;
  user_id?: number;
  user_name?: string;
  driver_name: string;
  total_dispensed: number;
  total_revenue: number;
  logs: DispenseLogItem[];
}

export type BrowserTransferDirection = 'in' | 'out';

export interface BrowserTransferItem {
  id: number;
  date: string;
  browser_id: number;
  related_browser_id: number;
  linked_transfer_id?: number | null;
  transfer_type: BrowserTransferDirection;
  fuel_type_id?: number | null;
  fuel_type_name?: string | null;
  fuel_type_color?: string | null;
  tank_id?: number | null;
  tank_name?: string | null;
  qty: number;
  is_system_generated: boolean;
  description?: string | null;
  created_by?: number | null;
  created_by_name?: string | null;
  related_vehicle_id?: number | null;
  related_browser_name?: string | null;
  related_vehicle_name?: string | null;
  related_vehicle_number?: string | null;
  related_browser_date?: string | null;
  related_browser_state?: string | null;
  can_delete: boolean;
}

export interface BrowserTransferSummary {
  transfer_in_litres: number;
  transfer_out_litres: number;
  transfer_count: number;
  loaded_litres: number;
  remaining_litres: number;
}

export interface BrowserTransfersListRequest {
  browser_id: number;
  transfer_type?: BrowserTransferDirection;
  page?: number;
  limit?: number;
  column?: 'related_vehicle' | 'related_number' | 'description' | 'fuel_type' | string;
  search_word?: string;
}

export interface BrowserTransfersListResponse {
  code?: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  summary?: BrowserTransferSummary | null;
  data?: BrowserTransferItem[];
}

export interface BrowserTransferTargetItem {
  id: number;
  name?: string | null;
  date: string;
  browser_vehicle_id: number;
  vehicle_name: string;
  vehicle_number?: string | null;
  vehicle_capacity?: number | null;
  vehicle_current_stock?: number;
  vehicle_free_capacity?: number | null;
  fuel_type_id?: number | null;
  fuel_type_name?: string | null;
  fuel_type_color?: string | null;
  state: string;
  remaining_litres: number;
  is_empty_trip: boolean;
}

export interface BrowserTransferTargetsRequest {
  browser_id: number;
  transfer_type: BrowserTransferDirection;
}

export interface BrowserTransferTargetsResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: BrowserTransferTargetItem[];
}

export interface CreateBrowserTransferRequest {
  browser_id: number;
  related_browser_id: number;
  transfer_type: BrowserTransferDirection;
  qty: number;
  date?: string;
  description?: string;
}

export interface UpdateBrowserTransferRequest {
  id: number;
  related_browser_id?: number;
  transfer_type?: BrowserTransferDirection;
  qty?: number;
  date?: string;
}

export interface BrowserTransferMutationData {
  id?: number;
  linked_transfer_id?: number;
  source_browser_id?: number;
  target_browser_id?: number;
  qty?: number;
}

export interface CreateBrowserTransferResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: BrowserTransferMutationData;
}

export interface CreateBrowserPublicPaymentInvoicePayload {
  browser_id: number;
  payment_type_id: number;
}

export interface CreateBrowserPublicPaymentInvoiceData {
  invoice_id?: number;
  invoice_name?: string;
  split_id?: number | null;
  payment_id?: number | null;
  payment_type_id?: number;
  payment_type_name?: string;
  is_cash?: boolean;
  payment_collection_amount?: number;
  is_invoice_split?: boolean;
}

export interface CreateBrowserPublicPaymentInvoiceResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: CreateBrowserPublicPaymentInvoiceData;
}

export interface BrowserLoadingItem {
  id: number;
  industry_id?: number;
  load_time: string;
  time?: string;
  shift_id: number;
  shift_name?: string;
  shift_state?: string;
  nozzle_id: number;
  nozzle_name?: string;
  machine_point_id?: number | null;
  tank_id?: number | null;
  tank_name?: string;
  fuel_type_id?: number | null;
  fuel_type_name?: string;
  fuel_type_color?: string;
  unit?: string;
  loaded_litres: number;
  volume?: number;
  price: number;
  amount: number;
  filler_id?: number | null;
  filler_name?: string;
  browser_id: number;
  browser_name?: string;
  browser_state?: string;
  browser_vehicle_id?: number | null;
  vehicle_name?: string;
  vehicle_number?: string;
  driver_id?: number | null;
  driver_name?: string;
  description?: string;
  is_editable?: boolean;
}

export interface CreateBrowserLoadingRequest {
  browser_id: number;
  shift_id?: number | null;
  nozzle_id: number;
  filler_id?: number | null;
  loaded_litres: number;
  load_time?: string;
  description?: string;
}

export interface UpdateBrowserLoadingRequest {
  id: number;
  browser_id?: number | null;
  shift_id?: number | null;
  nozzle_id?: number | null;
  filler_id?: number | null;
  loaded_litres: number;
  load_time?: string;
  description?: string;
}

export interface GetBrowserLoadingListRequest {
  shift_id?: number | null;
  browser_id?: number | null;
  filler_id?: number | null;
  page?: number;
  limit?: number;
  column?: string;
  search_word?: string;
}

export interface GetBrowserLoadingListResponse {
  code?: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: BrowserLoadingItem[];
}

export interface GetBrowserLoadingFormResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: BrowserLoadingItem;
}

export interface BrowserLoadingMutationResponse {
  code?: number;
  status: boolean;
  message?: string;
  id?: number;
  data?: BrowserLoadingItem;
}

export interface LoadableBrowserOption {
  id: number;
  name: string;
  date?: string;
  state: string;
  browser_vehicle_id?: number | null;
  vehicle_name?: string;
  vehicle_number?: string;
  capacity?: number;
  vehicle_current_stock?: number;
  free_capacity?: number | null;
  driver_id?: number | null;
  driver_name?: string;
  fuel_type_id?: number | null;
  fuel_type_name?: string;
  fuel_type_color?: string;
  opening_litres?: number;
  loaded_litres?: number;
  remaining_litres?: number;
}

export interface GetLoadableBrowsersDropdownRequest {
  fuel_type_id?: number | null;
  include_browser_id?: number | null;
  search_word?: string;
}

export interface GetLoadableBrowsersDropdownResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: LoadableBrowserOption[];
}
