import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateVendorRequest,
  CreateVendorResponse,
  GetAdminAccountDropdownResponse,
  VendorAccountPaymentListRequest,
  VendorAccountPaymentListResponse,
  VendorDropdownListResponse,
  VendorListRequest,
  VendorListResponse,
} from './vendor.model';
import { AccountPaymentStatusDropdownResponse } from '../customer/customer.model';

@Injectable({ providedIn: 'root' })
export class VendorService {
  private readonly http = inject(HttpClient);

  getVendorList(payload: VendorListRequest): Observable<VendorListResponse> {
    return this.http.post<VendorListResponse>(`${environment.endpointUrl}get-vendor-list`, payload);
  }

  createVendor(payload: CreateVendorRequest): Observable<CreateVendorResponse> {
    return this.http.post<CreateVendorResponse>(`${environment.endpointUrl}create-vendor`, payload);
  }

  getVendorAccountPaymentList(
    payload: VendorAccountPaymentListRequest,
  ): Observable<VendorAccountPaymentListResponse> {
    return this.http.post<VendorAccountPaymentListResponse>(
      `${environment.endpointUrl}get-vendor-account-payment-list`,
      payload,
    );
  }

  getVendorDropdownList(): Observable<VendorDropdownListResponse> {
    return this.http.post<VendorDropdownListResponse>(
      `${environment.endpointUrl}get-vendor-dropdown-list`,
      {},
    );
  }

  getPaymentStatusDropdown(): Observable<AccountPaymentStatusDropdownResponse> {
    return this.http.get<AccountPaymentStatusDropdownResponse>(`${environment.endpointUrl}get-payment-status-dropdown`);
  }

  confirmAccountPayment(payload: { id: number }): Observable<any> {
    return this.http.post(`${environment.endpointUrl}confirm-account-payment`, payload);
  }

  cancelAccountPayment(payload: { id: number }): Observable<any> {
    return this.http.post(`${environment.endpointUrl}cancel-account-payment`, payload);
  }

  resetAccountPaymentToDraft(payload: { id: number }): Observable<any> {
    return this.http.post(`${environment.endpointUrl}reset-to-draft-account-payment`, payload);
  }

  getAccountDropdown(): Observable<GetAdminAccountDropdownResponse> {
    return this.http.get<GetAdminAccountDropdownResponse>(`${environment.endpointUrl}get-account-account-dropdown`);
  }
}
