import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CreateClientTaxPayload,
  GetClientTaxFormResponse,
  GetClientTaxListPayload,
  GetClientTaxListResponse,
  GetClientTaxTypeDropdownResponse,
  ClientTaxMutationResponse,
  UpdateClientTaxPayload,
} from './client-tax.model';
import { GetClientAccountDropdownResponse } from '../account-configuration/account-configuration.model';

@Injectable({
  providedIn: 'root',
})
export class ClientTaxService {
  private readonly http = inject(HttpClient);

  getClientTaxList(payload: GetClientTaxListPayload): Observable<GetClientTaxListResponse> {
    return this.http.post<GetClientTaxListResponse>(
      `${environment.endpointUrl}get-client-tax-list`,
      payload,
    );
  }

  getClientTaxForm(recId: number): Observable<GetClientTaxFormResponse> {
    return this.http.get<GetClientTaxFormResponse>(
      `${environment.endpointUrl}get-client-tax-form/${recId}`,
    );
  }

  getAccountDropdown(): Observable<GetClientAccountDropdownResponse> {
    return this.http.get<GetClientAccountDropdownResponse>(
      `${environment.endpointUrl}get-client-account-account-dropdown`,
    );
  }

  createClientTax(payload: CreateClientTaxPayload): Observable<ClientTaxMutationResponse> {
    return this.http.post<ClientTaxMutationResponse>(
      `${environment.endpointUrl}create-client-tax`,
      payload,
    );
  }

  getTaxTypeDropdown(): Observable<GetClientTaxTypeDropdownResponse> {
    return this.http.get<GetClientTaxTypeDropdownResponse>(
      `${environment.endpointUrl}get-tax-type-dropdown`,
    );
  }

  updateClientTax(payload: UpdateClientTaxPayload): Observable<ClientTaxMutationResponse> {
    return this.http.post<ClientTaxMutationResponse>(
      `${environment.endpointUrl}update-client-tax`,
      payload,
    );
  }

  deleteClientTax(recId: number): Observable<ClientTaxMutationResponse> {
    return this.http.get<ClientTaxMutationResponse>(
      `${environment.endpointUrl}delete-client-tax/${recId}`,
    );
  }
}
