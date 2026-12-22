export interface CityListItem {
  id: number;
  name: string;
  state_id: number | null;
  state_id_name: string | null;
}

export interface GetCityListPayload {
  page?: number;
  limit?: number;
  state_id?: number | null;
  column?: string | null;
  search_word?: string | null;
}

export interface GetCityListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: CityListItem[];
}

export interface CreateCityPayload {
  name: string;
  state_id?: number | null;
}

export interface CreateCityResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface UpdateCityPayload {
  res_id: number;
  name?: string | null;
  state_id?: number | null;
}

export interface UpdateCityResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteCityResponse {
  code: number;
  status: boolean;
  message?: string;
}
