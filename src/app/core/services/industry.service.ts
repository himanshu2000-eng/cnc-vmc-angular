import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Industry,
  IndustryDropdownListRequest,
  IndustryDropdownListResponse,
  IndustryFormResponse,
  IndustryListRequest,
  IndustryListResponse,
  IndustryMobileUserRelationListRequest,
  IndustryMobileUserRelationListResponse,
  IndustryMutationResponse,
  GetIndustryCityDropdownResponse,
  GetIndustryRoleDropdownResponse,
  GetIndustryStateDropdownResponse,
  CreateIndustryUserRequest,
  CreateIndustryUserResponse,
  CreateIndustryRequest,
  UpdateIndustryRequest,
  UpdateIndustryUserRequest,
  UpdateIndustryUserResponse,
  DeleteIndustryUserRequest,
  DeleteIndustryUserResponse,
} from '../models/industry.model';

@Injectable({
  providedIn: 'root',
})
export class IndustryService {
  private readonly http = inject(HttpClient);
  private readonly industriesSignal = signal<Industry[]>([]);
  readonly industries = this.industriesSignal.asReadonly();

  private readonly isLoadingSignal = signal(false);
  readonly isLoading = this.isLoadingSignal.asReadonly();

  loadIndustries(): void {
    if (this.isLoadingSignal()) return;

    this.isLoadingSignal.set(true);
    this.fetchIndustries().subscribe({
      next: (stations) => {
        this.industriesSignal.set(stations);
        this.isLoadingSignal.set(false);
      },
      error: () => {
        this.isLoadingSignal.set(false);
      },
    });
  }

  fetchIndustries(): Observable<Industry[]> {
    return of([]);
  }

  getIndustryDropdownList(request: IndustryDropdownListRequest): Observable<IndustryDropdownListResponse> {
    return this.http.post<IndustryDropdownListResponse>(`${environment.endpointUrl}get-industry-dropdown-list`, request);
  }

  getIndustryList(request: IndustryListRequest): Observable<IndustryListResponse> {
    return this.http.post<IndustryListResponse>(`${environment.endpointUrl}get-industry-list`, request);
  }

  getCustomerIndustryList(customerId: number): Observable<IndustryListResponse> {
    return this.http.post<IndustryListResponse>(
      `${environment.endpointUrl}get-industry-list/${customerId}`,
      {},
    );
  }

  createIndustry(request: CreateIndustryRequest): Observable<IndustryMutationResponse> {
    return this.http.post<IndustryMutationResponse>(`${environment.endpointUrl}create-industry`, request);
  }

  getIndustryForm(recordId: number): Observable<IndustryFormResponse> {
    return this.http.get<IndustryFormResponse>(`${environment.endpointUrl}get-industry-form/${recordId}`);
  }

  getIndustryMobileUsersRelationList(
    request: IndustryMobileUserRelationListRequest,
  ): Observable<IndustryMobileUserRelationListResponse> {
    return this.http.post<IndustryMobileUserRelationListResponse>(
      `${environment.endpointUrl}get-industry-mobile-users-rel-list`,
      request,
    );
  }

  getIndustryRoleDropdown(industry_id: number): Observable<GetIndustryRoleDropdownResponse> {
    return this.http.post<GetIndustryRoleDropdownResponse>(
      `${environment.endpointUrl}get-industry-role-dropdown`, { industry_id }
    );
  }

  getStateDropdown(): Observable<GetIndustryStateDropdownResponse> {
    return this.http.get<GetIndustryStateDropdownResponse>(`${environment.endpointUrl}get-state-dropdown`);
  }

  getCityDropdown(stateId?: number | null): Observable<GetIndustryCityDropdownResponse> {
    const query = stateId ? `?state_id=${stateId}` : '';
    return this.http.get<GetIndustryCityDropdownResponse>(`${environment.endpointUrl}get-city-dropdown${query}`);
  }

  createIndustryUser(request: CreateIndustryUserRequest): Observable<CreateIndustryUserResponse> {
    return this.http.post<CreateIndustryUserResponse>(`${environment.endpointUrl}create-industry-user`, request);
  }

  updateIndustryUser(request: UpdateIndustryUserRequest): Observable<UpdateIndustryUserResponse> {
    return this.http.post<UpdateIndustryUserResponse>(`${environment.endpointUrl}update-industry-user`, request);
  }

  deleteIndustryUser(request: DeleteIndustryUserRequest): Observable<DeleteIndustryUserResponse> {
    return this.http.post<DeleteIndustryUserResponse>(`${environment.endpointUrl}delete-industry-user`, request);
  }

  updateIndustry(request: UpdateIndustryRequest): Observable<IndustryMutationResponse> {
    return this.http.post<IndustryMutationResponse>(`${environment.endpointUrl}update-industry`, request);
  }

  getIndustryBranchList(industryId: number): Observable<{ code: number; status: boolean; data?: any[]; message?: string }> {
    return this.http.post<{ code: number; status: boolean; data?: any[]; message?: string }>(
      `${environment.endpointUrl}get-industry-branch-list`,
      { industry_id: industryId, page: 1, limit: 100 },
    );
  }

  createIndustryBranch(payload: {
    industry_id: number;
    name: string;
    code?: string | null;
    phone?: string | null;
    email?: string | null;
    street?: string | null;
    state_id?: number | null;
    city_id?: number | null;
    is_default?: boolean;
  }): Observable<{ code: number; status: boolean; data?: { id: number }; message?: string }> {
    return this.http.post<{ code: number; status: boolean; data?: { id: number }; message?: string }>(
      `${environment.endpointUrl}create-industry-branch`,
      payload,
    );
  }

  updateIndustryBranch(payload: {
    id: number;
    name?: string;
    code?: string | null;
    phone?: string | null;
    email?: string | null;
    street?: string | null;
    state_id?: number | null;
    city_id?: number | null;
    is_default?: boolean;
    active?: boolean;
  }): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}update-industry-branch`,
      payload,
    );
  }

  deleteIndustryBranch(id: number): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}delete-industry-branch`,
      { id },
    );
  }

  deleteIndustry(recordId: number): Observable<IndustryMutationResponse> {
    return this.http.get<IndustryMutationResponse>(`${environment.endpointUrl}delete-industry/${recordId}`);
  }
}
