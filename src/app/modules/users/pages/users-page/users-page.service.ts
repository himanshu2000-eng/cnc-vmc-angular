import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { GetAllStatesResponse, GetCityListResponse } from '../../../../core/models/common.model';
import {
  AdminDeactivate2FARequest,
  AdminDeactivate2FAResponse,
  CreateUserInput,
  CreateUserRequest,
  CreateUserResponse,
  CreateMobileUserFuelStationRelationRequest,
  CreateMobileUserFuelStationRelationResponse,
  DeleteMobileUserFuelStationRelationResponse,
  DeleteFuelstationUserResponse,
  GetMobileUserFuelStationRelationsRequest,
  GetMobileUserFuelStationRelationsResponse,
  GetMobileUserFormResponse,
  GetUserListRequest,
  GetUserListResponse,
  GetUserRoleDropdownListResponse,
  UpdateUserRequest,
  UpdateUserResponse,
  UpdateMobileUserProfileRequest,
  UpdateMobileUserProfileResponse,
} from './users-page.model';
import { AuthService } from '../../../../core/services/auth.service';
import { withPairedSearchFilter } from '../../../../core/utils/api-payload.util';

@Injectable({
  providedIn: 'root'
})
export class UsersService {
  constructor(
    private readonly http: HttpClient,
    private readonly authService: AuthService,
  ) { }

  getUserList(data: GetUserListRequest): Observable<GetUserListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetUserListResponse>(`${environment.endpointUrl}get-user-list`, sanitizedPayload);
  }

  getMobileUserForm(recordId: number): Observable<GetMobileUserFormResponse> {
    return this.http.get<GetMobileUserFormResponse>(`${environment.endpointUrl}get-mobile-user-form/${recordId}`);
  }

  getMobileUserFuelStationRelations(
    data: GetMobileUserFuelStationRelationsRequest,
  ): Observable<GetMobileUserFuelStationRelationsResponse> {
    return this.http.post<GetMobileUserFuelStationRelationsResponse>(
      `${environment.endpointUrl}get-mobile-users-fuel-station-rel-list`,
      data,
    );
  }

  createMobileUserFuelStationRelation(
    data: CreateMobileUserFuelStationRelationRequest,
  ): Observable<CreateMobileUserFuelStationRelationResponse> {
    return this.http.post<CreateMobileUserFuelStationRelationResponse>(
      `${environment.endpointUrl}create-mobile-users-fuel-station-rel`,
      data,
    );
  }

  deleteMobileUserFuelStationRelation(
    recordId: number,
  ): Observable<DeleteMobileUserFuelStationRelationResponse> {
    return this.http.get<DeleteMobileUserFuelStationRelationResponse>(
      `${environment.endpointUrl}delete-mobile-users-fuel-station-rel/${recordId}`,
    );
  }

  createUser(data: CreateUserInput | CreateUserRequest): Observable<CreateUserResponse> {
    const payload: CreateUserRequest = {
      document: data.document ?? null,
      name: data.name.trim(),
      email: data.email.trim(),
      mobile_number: data.mobile_number?.trim() || '',
      industry_id: data.industry_id ?? this.authService.getStoredFuelStationId(),
      user_role_id: data.user_role_id || null,
      street: data.street?.trim() || '',
      city_id: data.city_id || null,
      state_id: data.state_id || null,
      is_active: data.is_active ?? true,
      is_dealer: data.is_dealer ?? false,
      is_fuel_customer: data.is_fuel_customer ?? false,
      is_fuel_vendor: data.is_fuel_vendor ?? false,
      is_super_user: data.is_super_user ?? false,
    };
    return this.http.post<CreateUserResponse>(`${environment.endpointUrl}create-user`, payload);
  }

  updateUser(data: UpdateUserRequest): Observable<UpdateUserResponse> {
    return this.http.post<UpdateUserResponse>(`${environment.endpointUrl}update-user`, data);
  }

  adminUpdateMobileUserProfile(
    data: UpdateMobileUserProfileRequest,
    userId?: number | null,
  ): Observable<UpdateMobileUserProfileResponse> {
    // const query = userId ? `?user_id=${userId}` : '';
    return this.http.post<UpdateMobileUserProfileResponse>(
      `${environment.endpointUrl}admin-update-mobile-user-profile`,
      data,
    );
  }

  clientUpdateMobileUserProfile(
    data: UpdateMobileUserProfileRequest,
    userId?: number | null,
  ): Observable<UpdateMobileUserProfileResponse> {
    // const query = userId ? `?user_id=${userId}` : '';
    return this.http.post<UpdateMobileUserProfileResponse>(
      `${environment.endpointUrl}client-update-mobile-user-profile`,
      data,
    );
  }

  deleteUser(id: number): Observable<DeleteFuelstationUserResponse> {
    return this.http.get<DeleteFuelstationUserResponse>(`${environment.endpointUrl}delete-user/${id}`);
  }

  getAllStates(): Observable<GetAllStatesResponse> {
    return this.http.get<GetAllStatesResponse>(`${environment.endpointUrl}get-state-dropdown`);
  }

  getCityDropdown(stateId?: number | null): Observable<GetCityListResponse> {
    const query = stateId ? `?state_id=${stateId}` : '';
    return this.http.get<GetCityListResponse>(`${environment.endpointUrl}get-city-dropdown${query}`);
  }

  getUserRoleDropdownList(): Observable<GetUserRoleDropdownListResponse> {
    return this.http.get<GetUserRoleDropdownListResponse>(`${environment.endpointUrl}get-user-role-dropdown-list`);
  }

  deactivate2FA(data: AdminDeactivate2FARequest): Observable<AdminDeactivate2FAResponse> {
    return this.http.post<AdminDeactivate2FAResponse>(`${environment.endpointUrl}admin-deactivate-2fa`, data);
  }
}
