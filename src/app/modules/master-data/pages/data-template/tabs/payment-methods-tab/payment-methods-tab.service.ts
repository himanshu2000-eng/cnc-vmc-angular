import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../../../core/utils/api-payload.util';
import {
  AdminPaymentTypeMutationResponse,
  CreateAdminPaymentTypeRequest,
  GetAdminPaymentTypeListRequest,
  GetAdminPaymentTypeListResponse,
  GetPaymentTypeMasterDropdownResponse,
  UpdateAdminPaymentTypeRequest,
} from '../../../payment-methods/payment-methods.model';
import { PaymentTypeTemplateFormResponse } from './payment-methods-tab.model';

@Injectable()
export class DataTemplatePaymentMethodsService {
  private readonly http = inject(HttpClient);

  getPaymentTypeList(data: GetAdminPaymentTypeListRequest): Observable<GetAdminPaymentTypeListResponse> {
    return this.http.post<GetAdminPaymentTypeListResponse>(
      `${environment.endpointUrl}get-payment-type-list-template`,
      withPairedSearchFilter(data, 'column', 'search_word'),
    );
  }

  getPaymentTypeMasterDropdown(): Observable<GetPaymentTypeMasterDropdownResponse> {
    return this.http.get<GetPaymentTypeMasterDropdownResponse>(
      `${environment.endpointUrl}get-payment-type-master-dropdown`,
    );
  }

  getPaymentTypeForm(id: number): Observable<PaymentTypeTemplateFormResponse> {
    return this.http.post<PaymentTypeTemplateFormResponse>(
      `${environment.endpointUrl}get-payment-type-form-template`,
      { id },
    );
  }

  createPaymentType(data: CreateAdminPaymentTypeRequest): Observable<AdminPaymentTypeMutationResponse> {
    return this.http.post<AdminPaymentTypeMutationResponse>(
      `${environment.endpointUrl}create-payment-type-template`,
      data,
    );
  }

  updatePaymentType(data: UpdateAdminPaymentTypeRequest): Observable<AdminPaymentTypeMutationResponse> {
    return this.http.post<AdminPaymentTypeMutationResponse>(
      `${environment.endpointUrl}update-payment-type-template`,
      data,
    );
  }

  deletePaymentType(id: number): Observable<AdminPaymentTypeMutationResponse> {
    return this.http.get<AdminPaymentTypeMutationResponse>(
      `${environment.endpointUrl}delete-payment-type-template/${id}`,
    );
  }
}
