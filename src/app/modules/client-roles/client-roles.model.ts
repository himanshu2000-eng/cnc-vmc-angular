export interface ClientUserRolePermission {
  key: string;
  name: string;
  is_enabled: boolean;
  tooltip?: string;
}

export interface ClientUserRoleModuleGroup {
  module_name: string;
  column: number;
  permissions: ClientUserRolePermission[];
}

export interface GetClientUserRoleFormRequest {
  id: number | null;
}

export interface GetClientUserRoleFormResponse {
  code: number;
  status: boolean;
  message?: string;
  role_name?: string | null;
  access_rights: ClientUserRoleModuleGroup[];
}

export interface ClientRoleListItem {
  id: number;
  name: string;
}

export interface ClientRoleListRequest {
  id?: number | null;
  page?: number | null;
  limit?: number | null;
  column?: string | null;
  search_word?: string | null;
}

export interface ClientRoleListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records?: number;
  total_pages?: number;
  page_size?: number;
  data?: ClientRoleListItem[];
}

/** Flat create payload: name + all permission flags as true/false. */
export interface CreateClientUserRoleRequest {
  name: string;
  [permissionKey: string]: string | boolean;
}

export interface CreateClientUserRoleResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

/** Flat update payload: id + name + all permission flags as true/false. */
export interface UpdateClientUserRoleRequest {
  id: number;
  name?: string;
  [permissionKey: string]: number | string | boolean | undefined;
}

export interface UpdateClientUserRoleResponse {
  code: number;
  status: boolean;
  message?: string;
}

export interface ClientRoleMutationResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}
