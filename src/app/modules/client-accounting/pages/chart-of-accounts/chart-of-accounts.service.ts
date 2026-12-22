import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../core/utils/api-payload.util';
import {
  AccountAccountFormResponse,
  AccountAccountListRequest,
  AccountAccountListResponse,
  AccountAccountMutationResponse,
  AccountTypeDropdownResponse,
  CreateAccountAccountRequest,
  UpdateAccountAccountRequest,
} from './chart-of-accounts.model';

@Injectable({
  providedIn: 'root',
})
export class ClientChartOfAccountsService {
  private readonly http = inject(HttpClient);

  getAccountList(payload: AccountAccountListRequest): Observable<AccountAccountListResponse> {
    const sanitizedPayload = withPairedSearchFilter(payload, 'column', 'search_word');
    return this.http.post<AccountAccountListResponse>(
      `${environment.endpointUrl}get-client-account-account-list`,
      sanitizedPayload,
    );
  }

  getAccountForm(recId: number): Observable<AccountAccountFormResponse> {
    return this.http.get<AccountAccountFormResponse>(
      `${environment.endpointUrl}get-client-account-account-form/${recId}`,
    );
  }

  createAccount(payload: CreateAccountAccountRequest): Observable<AccountAccountMutationResponse> {
    return this.http.post<AccountAccountMutationResponse>(
      `${environment.endpointUrl}create-client-account-account`,
      payload,
    );
  }

  updateAccount(payload: UpdateAccountAccountRequest): Observable<AccountAccountMutationResponse> {
    return this.http.post<AccountAccountMutationResponse>(
      `${environment.endpointUrl}update-client-account-account`,
      payload,
    );
  }

  deleteAccount(recId: number): Observable<AccountAccountMutationResponse> {
    return this.http.get<AccountAccountMutationResponse>(
      `${environment.endpointUrl}delete-client-account-account/${recId}`,
    );
  }

  getAccountTypeDropdown(): Observable<AccountTypeDropdownResponse> {
    return this.http.get<AccountTypeDropdownResponse>(
      `${environment.endpointUrl}get-client-account-type-dropdown`,
    );
  }
}
