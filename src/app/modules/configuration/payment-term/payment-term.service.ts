import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ClientPaymentTermMutationResponse,
  CreateClientPaymentTermPayload,
  GetClientPaymentTermDropdownResponse,
  GetClientPaymentTermListPayload,
  GetClientPaymentTermListResponse,
  UpdateClientPaymentTermPayload,
} from './payment-term.model';

@Injectable({
  providedIn: 'root',
})
export class PaymentTermService {
  private readonly http = inject(HttpClient);

  getPaymentTermList(
    payload: GetClientPaymentTermListPayload,
  ): Observable<GetClientPaymentTermListResponse> {
    return this.http.post<GetClientPaymentTermListResponse>(
      `${environment.endpointUrl}get-client-payment-term-list`,
      payload,
    );
  }

  createPaymentTerm(
    payload: CreateClientPaymentTermPayload,
  ): Observable<ClientPaymentTermMutationResponse> {
    return this.http.post<ClientPaymentTermMutationResponse>(
      `${environment.endpointUrl}create-client-payment-term`,
      payload,
    );
  }

  updatePaymentTerm(
    payload: UpdateClientPaymentTermPayload,
  ): Observable<ClientPaymentTermMutationResponse> {
    return this.http.post<ClientPaymentTermMutationResponse>(
      `${environment.endpointUrl}update-client-payment-term`,
      payload,
    );
  }

  deletePaymentTerm(id: number): Observable<ClientPaymentTermMutationResponse> {
    return this.http.get<ClientPaymentTermMutationResponse>(
      `${environment.endpointUrl}delete-client-payment-term/${id}`,
    );
  }

  getPaymentTermDropdown(): Observable<GetClientPaymentTermDropdownResponse> {
    return this.http.get<GetClientPaymentTermDropdownResponse>(
      `${environment.endpointUrl}get-client-payment-term-dropdown`,
    );
  }
}
