import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../core/utils/api-payload.util';
import {
  AdminAccountFormResponse,
  AdminAccountListRequest,
  AdminAccountListResponse,
  AdminAccountMutationResponse,
  AdminAccountTypeDropdownResponse,
  CreateAdminAccountRequest,
  UpdateAdminAccountRequest,
} from './chart-of-accounts.model';

@Injectable({
  providedIn: 'root',
})
export class AdminChartOfAccountsService {
  private readonly http = inject(HttpClient);

  getAccountList(payload: AdminAccountListRequest): Observable<AdminAccountListResponse> {
    const sanitizedPayload = withPairedSearchFilter(payload, 'column', 'search_word');
    return this.http.post<AdminAccountListResponse>(
      `${environment.endpointUrl}get-account-account-list`,
      sanitizedPayload,
    );
  }

  getAccountForm(recId: number): Observable<AdminAccountFormResponse> {
    return this.http.get<AdminAccountFormResponse>(
      `${environment.endpointUrl}get-account-account-form/${recId}`,
    );
  }

  createAccount(payload: CreateAdminAccountRequest): Observable<AdminAccountMutationResponse> {
    return this.http.post<AdminAccountMutationResponse>(
      `${environment.endpointUrl}create-account-account`,
      payload,
    );
  }

  updateAccount(payload: UpdateAdminAccountRequest): Observable<AdminAccountMutationResponse> {
    return this.http.post<AdminAccountMutationResponse>(
      `${environment.endpointUrl}update-account-account`,
      payload,
    );
  }

  deleteAccount(recId: number): Observable<AdminAccountMutationResponse> {
    return this.http.get<AdminAccountMutationResponse>(
      `${environment.endpointUrl}delete-account-account/${recId}`,
    );
  }

  getAccountTypeDropdown(): Observable<AdminAccountTypeDropdownResponse> {
    return this.http.get<AdminAccountTypeDropdownResponse>(
      `${environment.endpointUrl}get-account-type-dropdown`,
    );
  }
}
