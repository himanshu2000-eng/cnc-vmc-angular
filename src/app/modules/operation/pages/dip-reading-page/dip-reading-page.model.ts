// --- Legacy Dip Measurement Models (Maintained for Master Data Tank Detail Dip Chart) ---

export interface DipMeasurementListItem {
  id: number;
  fuel_tank_id: number;
  fuel_tank_id_name: string | null;
  cm: number | null;
  diff: number | null;
  litres: number | null;
}

export interface GetDipMeasurementListPayload {
  page?: number;
  limit?: number;
  fuel_tank_id?: number | null;
  column?: string | null;
  search_word?: string | null;
}

export interface GetDipMeasurementListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page_size: number;
  data: DipMeasurementListItem[];
}

export interface CreateDipMeasurementPayload {
  fuel_tank_id: number;
  cm?: number | null;
  diff?: number | null;
  litres?: number | null;
}

export interface CreateDipMeasurementResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface UpdateDipMeasurementPayload {
  res_id: number;
  fuel_tank_id?: number | null;
  cm?: number | null;
  diff?: number | null;
  litres?: number | null;
}

export interface UpdateDipMeasurementResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteDipMeasurementResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface ImportDipMeasurementPayload {
  fuel_tank_id: number;
  file: string;
  filename?: string | null;
}

export interface ImportDipMeasurementResponse {
  code: number;
  status: boolean;
  message?: string;
}
