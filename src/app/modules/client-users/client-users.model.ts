import { LogoDocument } from '../../shared/components/logo-upload/logo-upload.model';

export interface GetClientUserRoleDropdownResponse {
  code?: number;
  status?: boolean;
  message?: string;
  data?: { id: number; name: string }[];
}

export interface ClientUserListItem {
  id: number;
  name: string;
  email: string;
  mobile_number?: string | null;
  user_role_name?: string | null;
  role?: string;
  user_role_id?: number | null;
  industry_id?: number | null;
  industry_name?: string | null;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  city?: string | null;
  state_id?: number | null;
  image_url?: string | null;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
  is_dealer?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_super_user?: boolean;
}

export interface ClientUserFormData {
  id: number;
  name: string;
  email: string;
  mobile_number?: string | null;
  industry_id?: number | null;
  industry_name?: string | null;
  user_role_id?: number | null;
  user_role_name?: string | null;
  role?: string;
  street?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  city?: string | null;
  state_id?: number | null;
  image_url?: string | null;
  is_active?: boolean;
  is_cloakroom_invited?: boolean;
  is_dealer?: boolean;
  is_fuel_customer?: boolean;
  is_fuel_vendor?: boolean;
  is_super_user?: boolean;
}

export interface GetClientUserFormResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: ClientUserFormData;
}

export interface ClientUserListRequest {
  active?: boolean;
  column?: string | null;
  id?: number | null;
  limit?: number | null;
  page: number;
  search_word?: string | null;
}

export interface ClientUserListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: ClientUserListItem[];
}

export interface CreateClientUserRequest {
  document?: LogoDocument | null;
  name: string;
  email: string;
  mobile_number?: string | null;
  user_role_id?: number | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  is_active?: boolean | null;
  is_dealer?: boolean | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
  is_super_user?: boolean | null;
}

export interface CreateClientUserResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

export interface UpdateClientUserRequest {
  id: number;
  name?: string;
  email?: string;
  mobile_number?: string | null;
  user_role_id?: number | null;
  street?: string | null;
  city_id?: number | null;
  state_id?: number | null;
  is_active?: boolean | null;
  is_dealer?: boolean | null;
  is_fuel_customer?: boolean | null;
  is_fuel_vendor?: boolean | null;
  is_super_user?: boolean | null;
}

export interface UpdateClientUserResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

export interface ClientUserMutationResponse {
  code?: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}
