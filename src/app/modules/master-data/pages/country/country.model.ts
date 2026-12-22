export interface CountryListItem {
  id: number;
  name: string;
}

export interface GetCountryListPayload {
  page?: number;
  limit?: number;
  column?: string | null;
  search_word?: string | null;
}

export interface GetCountryListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: CountryListItem[];
}

export interface CreateCountryPayload {
  name: string;
}

export interface CreateCountryResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface UpdateCountryPayload {
  res_id: number;
  name?: string | null;
}

export interface UpdateCountryResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface DeleteCountryResponse {
  code: number;
  status: boolean;
  message?: string;
}
