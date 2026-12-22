// --- UI option types ---

export interface SearchFieldOption {
  label: string;
  value: string;
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: number;
  type: ToastType;
  text: string;
}

// --- API envelopes ---

/** Standard API status envelope used by most endpoints. */
export interface ApiStatusResponse {
  code?: number;
  status: boolean;
  message?: string;
}

/** Status envelope with a typed `data` payload. */
interface ApiDataResponse<T = unknown> extends ApiStatusResponse {
  data?: T;
}

/** Paginated list response shared by most list endpoints. */
interface PagedApiResponse<T> extends ApiStatusResponse {
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: T[];
}

// --- Shared lookup / dropdown types ---

/** Tax line from invoice/bill form `tax_breakdown` arrays. */
export interface TaxBreakdownItem {
  id: number;
  name: string;
  amount: number;
  percentage?: number | null;
}

/** Journal item / entry line from invoice/bill form `journal_items` array. */
export interface JournalItem {
  id: number;
  account_id: number;
  account_code?: string | null;
  account_name?: string | null;
  partner_id?: number | null;
  name?: string | null;
  description?: string | null;
  debit: number;
  credit: number;
  product_id?: number | null;
  product_name?: string | null;
  quantity?: number | null;
  price?: number | null;
  subtotal?: number | null;
  line_type?: string | null;
  tax_line_id?: number | null;
  exclude_from_invoice_tab?: boolean | null;
}

/** Image attachment item returned by `get-client-account-move-form` / `get-account-move-form`. */
export interface AccountMoveImage {
  attachment_id: number | null;
  url: string;
  filename?: string | null;
  name?: string | null;
  content_type?: string | null;
  base64_data?: string | null;
}

/** Minimal `{ id, name }` lookup used across dropdowns. */
export interface IdName {
  id: number;
  name: string;
}

/** Alias kept for existing call sites that used StateApiItem. */
export type StateApiItem = IdName;

/** City lookup / dropdown item (state fields optional depending on endpoint). */
export interface CityApiItem extends IdName {
  state_id?: number | null;
  state_id_name?: string | null;
}

export type GetAllStatesResponse = ApiDataResponse<StateApiItem[]>;

/** City dropdown / lightweight list response (not the admin city CRUD list). */
export type GetCityListResponse = PagedApiResponse<CityApiItem>;

/** Alias for simple id/name dropdowns (fuel company, roles, etc.). */
export type DropdownItem = IdName;

/** Generic id/name dropdown list response (fuel company, country, state, etc.). */
export interface DropdownListResponse {
  code: number;
  status: boolean;
  message?: string;
  data: IdName[];
}

/** Fuel type dropdown item with optional hex color. */
export interface ColorFuelTypeDropdownItem {
  id: number;
  name: string;
  color?: string;
  is_cng?: boolean;
}

/** Color fuel-type dropdown list response. */
export interface ColorFuelTypeDropdownListResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: ColorFuelTypeDropdownItem[];
}
