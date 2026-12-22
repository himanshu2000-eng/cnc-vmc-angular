import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ClientRoleListRequest,
  ClientRoleListResponse,
  ClientRoleMutationResponse,
  CreateClientUserRoleRequest,
  CreateClientUserRoleResponse,
  GetClientUserRoleFormRequest,
  GetClientUserRoleFormResponse,
  UpdateClientUserRoleRequest,
  UpdateClientUserRoleResponse,
} from './client-roles.model';

@Injectable({
  providedIn: 'root',
})
export class ClientRolesService {
  private readonly http = inject(HttpClient);

  getClientUserRoleList(request: ClientRoleListRequest): Observable<ClientRoleListResponse> {
    return this.http.post<ClientRoleListResponse>(
      `${environment.endpointUrl}get-client-user-role-list`,
      request,
    );
  }

  getClientUserRoleForm(
    request: GetClientUserRoleFormRequest,
  ): Observable<GetClientUserRoleFormResponse> {
    return this.http.post<GetClientUserRoleFormResponse>(
      `${environment.endpointUrl}get-client-user-role-form`,
      request,
    );
  }

  createClientUserRole(
    request: CreateClientUserRoleRequest,
  ): Observable<CreateClientUserRoleResponse> {
    return this.http.post<CreateClientUserRoleResponse>(
      `${environment.endpointUrl}create-client-user-role`,
      request,
    );
  }

  updateClientUserRole(
    request: UpdateClientUserRoleRequest,
  ): Observable<UpdateClientUserRoleResponse> {
    return this.http.post<UpdateClientUserRoleResponse>(
      `${environment.endpointUrl}update-client-user-role`,
      request,
    );
  }

  deleteClientUserRole(recordId: number): Observable<ClientRoleMutationResponse> {
    return this.http.get<ClientRoleMutationResponse>(
      `${environment.endpointUrl}delete-client-user-role/${recordId}`,
    );
  }
}
