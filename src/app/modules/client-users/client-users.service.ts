import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GetAllStatesResponse, GetCityListResponse } from '../../core/models/common.model';
import {
  ClientUserListRequest,
  ClientUserListResponse,
  ClientUserMutationResponse,
  CreateClientUserRequest,
  CreateClientUserResponse,
  GetClientUserFormResponse,
  GetClientUserRoleDropdownResponse,
  UpdateClientUserRequest,
  UpdateClientUserResponse,
} from './client-users.model';

@Injectable({
  providedIn: 'root',
})
export class ClientUsersService {
  private readonly http = inject(HttpClient);

  getClientUserList(request: ClientUserListRequest): Observable<ClientUserListResponse> {
    return this.http.post<ClientUserListResponse>(`${environment.endpointUrl}get-client-user-list`, request);
  }

  getClientUserRoleDropdown(): Observable<GetClientUserRoleDropdownResponse> {
    return this.http.get<GetClientUserRoleDropdownResponse>(`${environment.endpointUrl}get-client-user-role-dropdown`);
  }

  getClientUserForm(recordId: number): Observable<GetClientUserFormResponse> {
    return this.http.get<GetClientUserFormResponse>(`${environment.endpointUrl}get-client-user-form/${recordId}`);
  }

  getAllStates(): Observable<GetAllStatesResponse> {
    return this.http.get<GetAllStatesResponse>(`${environment.endpointUrl}get-state-dropdown`);
  }

  getCityDropdown(stateId?: number | null): Observable<GetCityListResponse> {
    const query = stateId ? `?state_id=${stateId}` : '';
    return this.http.get<GetCityListResponse>(`${environment.endpointUrl}get-city-dropdown${query}`);
  }

  createClientUser(request: CreateClientUserRequest): Observable<CreateClientUserResponse> {
    return this.http.post<CreateClientUserResponse>(`${environment.endpointUrl}create-client-user`, request);
  }

  updateClientUser(request: UpdateClientUserRequest): Observable<UpdateClientUserResponse> {
    return this.http.post<UpdateClientUserResponse>(`${environment.endpointUrl}update-client-user`, request);
  }

  deleteClientUser(recordId: number): Observable<ClientUserMutationResponse> {
    return this.http.get<ClientUserMutationResponse>(`${environment.endpointUrl}delete-client-user/${recordId}`);
  }
}
