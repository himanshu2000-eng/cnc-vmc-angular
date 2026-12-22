import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  AdminPaymentTermMutationResponse,
  CreateAdminPaymentTermRequest,
  GetAdminPaymentTermDropdownResponse,
  GetAdminPaymentTermListRequest,
  GetAdminPaymentTermListResponse,
  UpdateAdminPaymentTermRequest,
} from './payment-terms.model';

@Injectable({
  providedIn: 'root',
})
export class AdminPaymentTermsService {
  private readonly http = inject(HttpClient);

  getPaymentTermsList(
    data: GetAdminPaymentTermListRequest,
  ): Observable<GetAdminPaymentTermListResponse> {
    return this.http.post<GetAdminPaymentTermListResponse>(
      `${environment.endpointUrl}get-admin-payment-term-list`,
      data,
    );
  }

  createPaymentTerm(
    data: CreateAdminPaymentTermRequest,
  ): Observable<AdminPaymentTermMutationResponse> {
    return this.http.post<AdminPaymentTermMutationResponse>(
      `${environment.endpointUrl}create-admin-payment-term`,
      data,
    );
  }

  updatePaymentTerm(
    data: UpdateAdminPaymentTermRequest,
  ): Observable<AdminPaymentTermMutationResponse> {
    return this.http.post<AdminPaymentTermMutationResponse>(
      `${environment.endpointUrl}update-admin-payment-term`,
      data,
    );
  }

  deletePaymentTerm(recId: number): Observable<AdminPaymentTermMutationResponse> {
    return this.http.get<AdminPaymentTermMutationResponse>(
      `${environment.endpointUrl}delete-admin-payment-term/${recId}`,
    );
  }

  getPaymentTermDropdown(): Observable<GetAdminPaymentTermDropdownResponse> {
    return this.http.get<GetAdminPaymentTermDropdownResponse>(
      `${environment.endpointUrl}get-admin-payment-term-dropdown`,
    );
  }
}
