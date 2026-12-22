import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import {
  CreateFuelTypePayload,
  CreateFuelTypeResponse,
  DeleteFuelTypeResponse,
  GetFuelTypeFormResponse,
  GetFuelTypeListPayload,
  GetFuelTypeListResponse,
  GetFuelUnitDropdownResponse,
  UpdateFuelTypePayload,
  UpdateFuelTypeResponse,
} from '../../../../../products/pages/products-page/products-page.model';
import { withPairedSearchFilter } from '../../../../../../core/utils/api-payload.util';
import { GetTaxDropdownListResponse } from '../../../tax/tax.model';
import {
  ClientTaxDropdownTemplateType,
  GetClientTaxDropdownListTemplatePayload,
} from '../../data-template.model';

@Injectable()
export class DataTemplateFuelService {
  private readonly http = inject(HttpClient);

  getFuelTypeList(data: GetFuelTypeListPayload): Observable<GetFuelTypeListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetFuelTypeListResponse>(
      `${environment.endpointUrl}get-fuel-type-list-template`,
      sanitizedPayload,
    );
  }

  getFuelTypeForm(id: number): Observable<GetFuelTypeFormResponse> {
    return this.http.post<GetFuelTypeFormResponse>(
      `${environment.endpointUrl}get-fuel-type-form-template`,
      { id },
    );
  }

  createFuelType(data: CreateFuelTypePayload): Observable<CreateFuelTypeResponse> {
    return this.http.post<CreateFuelTypeResponse>(
      `${environment.endpointUrl}create-fuel-type-template`,
      data,
    );
  }

  updateFuelType(data: UpdateFuelTypePayload): Observable<UpdateFuelTypeResponse> {
    return this.http.post<UpdateFuelTypeResponse>(
      `${environment.endpointUrl}update-fuel-type-template`,
      data,
    );
  }

  deleteFuelType(recId: number): Observable<DeleteFuelTypeResponse> {
    return this.http.get<DeleteFuelTypeResponse>(
      `${environment.endpointUrl}delete-fuel-type-template/${recId}`,
    );
  }

  getClientTaxDropdownListTemplate(
    type: ClientTaxDropdownTemplateType,
  ): Observable<GetTaxDropdownListResponse> {
    const payload: GetClientTaxDropdownListTemplatePayload = { type };
    return this.http.post<GetTaxDropdownListResponse>(
      `${environment.endpointUrl}get-client-tax-dropdown-list-template`,
      payload,
    );
  }

  getUnitDropdownTemplate(): Observable<GetFuelUnitDropdownResponse> {
    return this.http.get<GetFuelUnitDropdownResponse>(
      `${environment.endpointUrl}get-unit-dropdown-template`,
    );
  }
}
