import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  AdminPaymentTypeMutationResponse,
  CreateAdminPaymentTypeRequest,
  GetAdminPaymentTypeListRequest,
  GetAdminPaymentTypeListResponse,
  GetPaymentTypeMasterDropdownResponse,
  UpdateAdminPaymentTypeRequest,
} from './payment-methods.model';
import { GetAdminAccountDropdownResponse } from '../../../settings/pages/account-settings/account-settings.model';

@Injectable({
  providedIn: 'root',
})
export class AdminPaymentMethodsService {
  private readonly http = inject(HttpClient);

  getPaymentMethodsList(
    data: GetAdminPaymentTypeListRequest,
  ): Observable<GetAdminPaymentTypeListResponse> {
    return this.http.post<GetAdminPaymentTypeListResponse>(
      `${environment.endpointUrl}get-admin-payment-type-list`,
      data,
    );
  }

  getPaymentTypeMasterDropdown(): Observable<GetPaymentTypeMasterDropdownResponse> {
    return this.http.get<GetPaymentTypeMasterDropdownResponse>(
      `${environment.endpointUrl}get-payment-type-master-dropdown`,
    );
  }

  getAdminPaymentTypeDropdown(): Observable<GetAdminPaymentTypeListResponse> {
    return this.http.get<GetAdminPaymentTypeListResponse>(
      `${environment.endpointUrl}get-admin-payment-type-dropdown`,
    );
  }

  getAccountDropdown(): Observable<GetAdminAccountDropdownResponse> {
    return this.http.get<GetAdminAccountDropdownResponse>(
      `${environment.endpointUrl}get-account-account-dropdown`,
    );
  }

  createPaymentMethod(
    data: CreateAdminPaymentTypeRequest,
  ): Observable<AdminPaymentTypeMutationResponse> {
    return this.http.post<AdminPaymentTypeMutationResponse>(
      `${environment.endpointUrl}create-admin-payment-type`,
      data,
    );
  }

  updatePaymentMethod(
    data: UpdateAdminPaymentTypeRequest,
  ): Observable<AdminPaymentTypeMutationResponse> {
    return this.http.post<AdminPaymentTypeMutationResponse>(
      `${environment.endpointUrl}update-admin-payment-type`,
      data,
    );
  }

  deletePaymentMethod(recId: number): Observable<AdminPaymentTypeMutationResponse> {
    return this.http.get<AdminPaymentTypeMutationResponse>(
      `${environment.endpointUrl}delete-admin-payment-type/${recId}`,
    );
  }
}
