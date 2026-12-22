export interface StateListItem {
  id: number;
  name: string;
  country_id: number | null;
  country_id_name: string | null;
}

export interface GetStateListPayload {
  page?: number;
  limit?: number;
  country_id?: number | null;
  column?: string | null;
  search_word?: string | null;
}

export interface GetStateListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: StateListItem[];
}

export interface CreateStatePayload {
  name: string;
  country_id?: number | null;
}

export interface CreateStateResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface UpdateStatePayload {
  res_id: number;
  name?: string | null;
  country_id?: number | null;
}

export interface UpdateStateResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteStateResponse {
  code: number;
  status: boolean;
  message?: string;
}
