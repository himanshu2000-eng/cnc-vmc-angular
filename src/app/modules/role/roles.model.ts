// --- User Roles Models ---

/**
 * User role list item from POST /get-user-role-list `data[]`.
 */
export interface UserRoleListItem {
  id: number;
  name: string;
  admin_manage_users?: boolean;
  admin_manage_roles?: boolean;
  admin_manage_master_data?: boolean;
  admin_manage_subscription?: boolean;
  admin_manage_settings?: boolean;
}

/** POST /get-user-role-list request payload. */
export interface GetUserRoleListPayload {
  id?: number | null;
  search_word?: string | null;
  column?: string | null;
  page?: number;
  limit?: number;
}

/** POST /get-user-role-list response. */
export interface GetUserRoleListResponse {
  code: number;
  status: boolean;
  message?: string;
  total_records: number;
  total_pages: number;
  page_size: number;
  data: UserRoleListItem[];
}

/** POST /create-user-role request payload. */
export interface CreateUserRolePayload {
  name: string;
  admin_manage_users?: boolean;
  admin_manage_roles?: boolean;
  admin_manage_master_data?: boolean;
  admin_manage_subscription?: boolean;
  admin_manage_settings?: boolean;
}

/** POST /create-user-role response. */
export interface CreateUserRoleResponse {
  code: number;
  status: boolean;
  message?: string;
  data?: { id: number };
}

/** POST /update-user-role request payload. */
export interface UpdateUserRolePayload extends Partial<CreateUserRolePayload> {
  id: number;
}

/** POST /update-user-role response. */
export interface UpdateUserRoleResponse {
  code: number;
  status: boolean;
  message?: string;
}

/** GET /delete-user-role/{rec_id} response. */
export interface DeleteUserRoleResponse {
  code: number;
  status: boolean;
  message?: string;
}
