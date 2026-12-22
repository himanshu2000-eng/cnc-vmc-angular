import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../../../core/utils/api-payload.util';
import {
  CreateTemplateAccountPayload,
  GetTemplateAccountFormResponse,
  GetTemplateAccountListPayload,
  GetTemplateAccountListResponse,
  GetTemplateAccountTypeDropdownResponse,
  TemplateAccountMutationResponse,
  UpdateTemplateAccountPayload,
} from './chart-of-accounts-tab.model';

@Injectable()
export class DataTemplateChartOfAccountsService {
  private readonly http = inject(HttpClient);

  getAccountList(payload: GetTemplateAccountListPayload): Observable<GetTemplateAccountListResponse> {
    const sanitizedPayload = withPairedSearchFilter(payload, 'column', 'search_word');
    return this.http.post<GetTemplateAccountListResponse>(
      `${environment.endpointUrl}get-client-account-account-list-template`,
      sanitizedPayload,
    );
  }

  getAccountForm(id: number): Observable<GetTemplateAccountFormResponse> {
    return this.http.post<GetTemplateAccountFormResponse>(
      `${environment.endpointUrl}get-client-account-account-form-template`,
      { id },
    );
  }

  createAccount(payload: CreateTemplateAccountPayload): Observable<TemplateAccountMutationResponse> {
    return this.http.post<TemplateAccountMutationResponse>(
      `${environment.endpointUrl}create-client-account-account-template`,
      payload,
    );
  }

  updateAccount(payload: UpdateTemplateAccountPayload): Observable<TemplateAccountMutationResponse> {
    return this.http.post<TemplateAccountMutationResponse>(
      `${environment.endpointUrl}update-client-account-account-template`,
      payload,
    );
  }

  deleteAccount(recId: number): Observable<TemplateAccountMutationResponse> {
    return this.http.get<TemplateAccountMutationResponse>(
      `${environment.endpointUrl}delete-client-account-account-template/${recId}`,
    );
  }

  getAccountTypeDropdown(): Observable<GetTemplateAccountTypeDropdownResponse> {
    return this.http.get<GetTemplateAccountTypeDropdownResponse>(
      `${environment.endpointUrl}get-account-type-dropdown`,
    );
  }
}
