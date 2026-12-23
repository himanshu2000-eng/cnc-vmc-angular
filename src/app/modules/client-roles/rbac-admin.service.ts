import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface RbacRoleSummary {
  id: number;
  name: string;
  industry_id: number | null;
  is_system_role: boolean;
  granted_count: number;
  user_count: number;
}

export interface RbacPermissionItem {
  id: number;
  permission_key: string;
  module: string;
  resource: string;
  action: string;
  description: string;
  is_reserved: boolean;
  is_active: boolean;
  is_allowed: boolean;
}

export interface RbacRoleMatrixResponse {
  status: boolean;
  data: {
    role: {
      id: number;
      name: string;
      industry_id: number | null;
      is_system_role: boolean;
    };
    permissions: RbacPermissionItem[];
  };
}

export interface RbacAuditEntry {
  id: number;
  model_name: string;
  record_id: number;
  record_label: string | null;
  action: string;
  panel_type: string;
  actor_user_id: number | null;
  actor_name: string | null;
  actor_email: string | null;
  changed_fields: {
    permission_key?: string;
    previous_value?: boolean | null;
    new_value?: boolean | null;
    target_type?: string;
    target_name?: string;
  };
  ip_address: string | null;
  created_at: string | null;
}

@Injectable({ providedIn: 'root' })
export class RbacAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.endpointUrl}rbac`;

  listRoles(): Observable<{ status: boolean; data: RbacRoleSummary[] }> {
    return this.http.get<{ status: boolean; data: RbacRoleSummary[] }>(`${this.baseUrl}/roles`);
  }

  createCustomRole(name: string, permissions: string[]): Observable<{ status: boolean; message?: string; data: { id: number; name: string } }> {
    return this.http.post<{ status: boolean; message?: string; data: { id: number; name: string } }>(
      `${this.baseUrl}/roles`,
      { name, permissions },
    );
  }

  getRolePermissions(roleId: number): Observable<RbacRoleMatrixResponse> {
    return this.http.get<RbacRoleMatrixResponse>(`${this.baseUrl}/roles/${roleId}/permissions`);
  }

  updateRolePermissions(roleId: number, permissions: Record<string, boolean>): Observable<{ status: boolean; message?: string; data: { updated_count: number } }> {
    return this.http.put<{ status: boolean; message?: string; data: { updated_count: number } }>(
      `${this.baseUrl}/roles/${roleId}/permissions`,
      { permissions },
    );
  }

  getAuditLogs(limit = 50): Observable<{ status: boolean; data: RbacAuditEntry[] }> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<{ status: boolean; data: RbacAuditEntry[] }>(`${this.baseUrl}/audit-logs`, { params });
  }
}

