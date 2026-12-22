import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import {
  CreateClientTaxPayload,
  GetClientTaxFormResponse,
  GetClientTaxListPayload,
  GetClientTaxListResponse,
  GetClientTaxTypeDropdownResponse,
  ClientTaxMutationResponse,
  UpdateClientTaxPayload,
} from '../../../../../configuration/client-tax/client-tax.model';

@Injectable()
export class DataTemplateTaxService {
  private readonly http = inject(HttpClient);

  getClientTaxList(payload: GetClientTaxListPayload): Observable<GetClientTaxListResponse> {
    return this.http.post<GetClientTaxListResponse>(
      `${environment.endpointUrl}get-client-tax-list-template`,
      payload,
    );
  }

  getClientTaxForm(recId: number): Observable<GetClientTaxFormResponse> {
    return this.http.get<GetClientTaxFormResponse>(
      `${environment.endpointUrl}get-client-tax-form-template/${recId}`,
    );
  }

  createClientTax(payload: CreateClientTaxPayload): Observable<ClientTaxMutationResponse> {
    return this.http.post<ClientTaxMutationResponse>(
      `${environment.endpointUrl}create-client-tax-template`,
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
      `${environment.endpointUrl}update-client-tax-template`,
      payload,
    );
  }

  deleteClientTax(recId: number): Observable<ClientTaxMutationResponse> {
    return this.http.get<ClientTaxMutationResponse>(
      `${environment.endpointUrl}delete-client-tax-template/${recId}`,
    );
  }
}
