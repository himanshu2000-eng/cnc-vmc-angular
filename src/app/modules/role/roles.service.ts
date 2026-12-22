import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateUserRolePayload,
  CreateUserRoleResponse,
  DeleteUserRoleResponse,
  GetUserRoleListPayload,
  GetUserRoleListResponse,
  UpdateUserRolePayload,
  UpdateUserRoleResponse,
} from './roles.model';
import { withPairedSearchFilter } from '../../core/utils/api-payload.util';

@Injectable({
  providedIn: 'root'
})
export class RolesService {
  constructor(private readonly http: HttpClient) {}

  getUserRoleList(data: GetUserRoleListPayload): Observable<GetUserRoleListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetUserRoleListResponse>(`${environment.endpointUrl}get-user-role-list`, sanitizedPayload);
  }

  createUserRole(data: CreateUserRolePayload): Observable<CreateUserRoleResponse> {
    return this.http.post<CreateUserRoleResponse>(`${environment.endpointUrl}create-user-role`, data);
  }

  updateUserRole(data: UpdateUserRolePayload): Observable<UpdateUserRoleResponse> {
    return this.http.post<UpdateUserRoleResponse>(`${environment.endpointUrl}update-user-role`, data);
  }

  deleteUserRole(id: number): Observable<DeleteUserRoleResponse> {
    return this.http.get<DeleteUserRoleResponse>(`${environment.endpointUrl}delete-user-role/${id}`);
  }
}
