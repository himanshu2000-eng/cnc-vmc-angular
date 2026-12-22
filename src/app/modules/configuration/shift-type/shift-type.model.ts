export class ShiftTypeListRequest {
  column: string | null;
  limit?: number;
  page: number;
  search_word: string | null;
}

export interface ShiftTypeListResponse {
  code: number;
  status: boolean;
  total_records: number;
  total_pages: number;
  page_size: number;
  data: ShiftTypeListItem[];
}

export interface ShiftTypeListItem {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
}

export interface ShiftTypeAssignedFiller {
  id?: number | string | null;
  user_id?: number | string | null;
  filler_id?: number | string | null;
  name?: string | null;
  user_name?: string | null;
  full_name?: string | null;
  mobile_user_name?: string | null;
  role_name?: string | null;
  user_role_name?: string | null;
}

export interface ShiftTypeFormData extends ShiftTypeListItem {
  filler_ids?: number[];
  assigned_fillers?: ShiftTypeAssignedFiller[];
  fillers?: ShiftTypeAssignedFiller[];
}

export interface ShiftTypeFormResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: ShiftTypeFormData;
}

export interface CreateShiftTypePayload {
  name: string;
  start_time: string;
  end_time: string;
  filler_ids: number[];
}

export interface UpdateShiftTypePayload {
  id: number;
  name?: string;
  start_time?: string;
  end_time?: string;
  filler_ids?: number[];
}

export interface ShiftTypeMutationResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface ShiftTypeFillerOption {
  id: string;
  name: string;
  role_name?: string;
}
