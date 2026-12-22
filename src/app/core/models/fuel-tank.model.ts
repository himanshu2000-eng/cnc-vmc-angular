/** Fuel tank option used in forms and lists — single source of truth. */
export interface FuelTankOption {
  id: string;
  name: string;
  fuelTypeName: string;
  colorCode?: string;
}

// --- Admin Fuel Tank (Company Tank) CRUD Models ---

export interface AdminCompanyTankListItem {
  id: number;
  name: string;
  fuel_company_id: number | null;
  fuel_company_id_name: string | null;
  capacity: number | null;
}

export interface GetAdminCompanyTankListPayload {
  page?: number;
  limit?: number;
  fuel_company_id?: number | null;
  column?: string | null;
  search_word?: string | null;
}

export interface GetAdminCompanyTankListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page_size: number;
  data: AdminCompanyTankListItem[];
}

export interface GetAdminCompanyTankFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data: AdminCompanyTankListItem;
}

export interface CreateAdminCompanyTankPayload {
  name: string;
  fuel_company_id?: number | null;
  capacity?: number | null;
}

export interface CreateAdminCompanyTankResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface UpdateAdminCompanyTankPayload {
  res_id: number;
  name?: string | null;
  fuel_company_id?: number | null;
  capacity?: number | null;
}

export interface UpdateAdminCompanyTankResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteAdminCompanyTankResponse {
  code: number;
  status: boolean;
  message?: string;
}
