import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  CreateTaxPayload,
  GetAdminAccountDropdownResponse,
  GetTaxDropdownListResponse,
  GetTaxListPayload,
  GetTaxListResponse,
  GetTaxTypeDropdownResponse,
  TaxMutationResponse,
  UpdateTaxPayload,
} from './tax.model';

@Injectable()
export class TaxService {
  private readonly http = inject(HttpClient);

  getTaxList(payload: GetTaxListPayload): Observable<GetTaxListResponse> {
    return this.http.post<GetTaxListResponse>(`${environment.endpointUrl}get-tax-list`, payload);
  }

  createTax(payload: CreateTaxPayload): Observable<TaxMutationResponse> {
    return this.http.post<TaxMutationResponse>(`${environment.endpointUrl}create-tax`, payload);
  }

  getTaxTypeDropdown(): Observable<GetTaxTypeDropdownResponse> {
    return this.http.get<GetTaxTypeDropdownResponse>(`${environment.endpointUrl}get-tax-type-dropdown`);
  }

  getTaxDropdownList(type?: 'sales' | 'bills' | null): Observable<GetTaxDropdownListResponse> {
    return this.http.post<GetTaxDropdownListResponse>(
      `${environment.endpointUrl}get-tax-dropdown-list`,
      type ? { type } : {},
    );
  }

  updateTax(payload: UpdateTaxPayload): Observable<TaxMutationResponse> {
    return this.http.post<TaxMutationResponse>(`${environment.endpointUrl}update-tax`, payload);
  }

  deleteTax(id: number): Observable<TaxMutationResponse> {
    return this.http.get<TaxMutationResponse>(`${environment.endpointUrl}delete-tax/${id}`);
  }

  getAccountDropdown(): Observable<GetAdminAccountDropdownResponse> {
    return this.http.get<GetAdminAccountDropdownResponse>(`${environment.endpointUrl}get-account-account-dropdown`);
  }
}
