import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  SystemProductFormResponse,
  SystemProductListRequest,
  SystemProductListResponse,
  SystemProductMutationResponse,
  SystemProductPayload,
} from './system-products.model';
import { GetAdminAccountDropdownResponse } from '../../../settings/pages/account-settings/account-settings.model';

@Injectable()
export class SystemProductsService {
  private readonly http = inject(HttpClient);
  getList(request: SystemProductListRequest): Observable<SystemProductListResponse> {
    return this.http.post<SystemProductListResponse>(
      `${environment.endpointUrl}get-system-product-list`,
      request,
    );
  }
  getForm(id: number): Observable<SystemProductFormResponse> {
    return this.http.post<SystemProductFormResponse>(
      `${environment.endpointUrl}get-system-product-form`,
      { id },
    );
  }
  getAccountDropdown(): Observable<GetAdminAccountDropdownResponse> {
    return this.http.get<GetAdminAccountDropdownResponse>(
      `${environment.endpointUrl}get-account-account-dropdown`,
    );
  }
  create(payload: SystemProductPayload): Observable<SystemProductMutationResponse> {
    return this.http.post<SystemProductMutationResponse>(
      `${environment.endpointUrl}create-system-product`,
      payload,
    );
  }
  update(id: number, payload: SystemProductPayload): Observable<SystemProductMutationResponse> {
    return this.http.post<SystemProductMutationResponse>(
      `${environment.endpointUrl}update-system-product`,
      { id, ...payload },
    );
  }
  delete(id: number): Observable<SystemProductMutationResponse> {
    return this.http.get<SystemProductMutationResponse>(
      `${environment.endpointUrl}delete-system-product/${id}`,
    );
  }
}
