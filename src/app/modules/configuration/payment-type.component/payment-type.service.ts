import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CreateFuelStationPaymentTypeRequest,
  FuelStationPaymentTypeMutationResponse,
  GetDailyPaymentTypesDropdownResponse,
  GetFuelStationPaymentTypeFormResponse,
  GetFuelStationPaymentTypeListRequest,
  GetFuelStationPaymentTypeListResponse,
  GetPaymentEntriesRequest,
  GetPaymentEntriesResponse,
  GetPaymentTypeMasterDropdownResponse,
  UpdateFuelStationPaymentTypeRequest,
} from './payment-type.model';
import { GetClientAccountDropdownResponse } from '../account-configuration/account-configuration.model';

@Injectable({
  providedIn : 'root'
})
export class PaymentTypeService {
  private readonly http = inject(HttpClient);

  getPaymentTypesList(
    data: GetFuelStationPaymentTypeListRequest,
  ): Observable<GetFuelStationPaymentTypeListResponse> {
    return this.http.post<GetFuelStationPaymentTypeListResponse>(
      `${environment.endpointUrl}get-industry-payment-type-list`,
      data,
    );
  }

  getPaymentTypeForm(resId: number): Observable<GetFuelStationPaymentTypeFormResponse> {
    return this.http.post<GetFuelStationPaymentTypeFormResponse>(
      `${environment.endpointUrl}get-industry-payment-type-form`,
      { id: resId, rec_id: resId },
    );
  }

  getPaymentEntries(data: GetPaymentEntriesRequest): Observable<GetPaymentEntriesResponse> {
    return this.http.post<GetPaymentEntriesResponse>(
      `${environment.endpointUrl}get-payment-entries`,
      data,
    );
  }

  getAccountDropdown(): Observable<GetClientAccountDropdownResponse> {
    return this.http.get<GetClientAccountDropdownResponse>(
      `${environment.endpointUrl}get-client-account-account-dropdown`,
    );
  }

  getPaymentTypeMasterDropdown(): Observable<GetPaymentTypeMasterDropdownResponse> {
    return this.http.get<GetPaymentTypeMasterDropdownResponse>(
      `${environment.endpointUrl}get-payment-type-master-dropdown`,
    );
  }

  getDailyPaymentTypesDropdown(): Observable<GetDailyPaymentTypesDropdownResponse> {
    return this.http.get<GetDailyPaymentTypesDropdownResponse>(
      `${environment.endpointUrl}get-daily-payment-types-dropdown`,
    );
  }

  createFuelStationPaymentType(
    data: CreateFuelStationPaymentTypeRequest,
  ): Observable<FuelStationPaymentTypeMutationResponse> {
    return this.http.post<FuelStationPaymentTypeMutationResponse>(
      `${environment.endpointUrl}create-industry-payment-type`,
      data,
    );
  }

  updateFuelStationPaymentType(
    data: UpdateFuelStationPaymentTypeRequest,
  ): Observable<FuelStationPaymentTypeMutationResponse> {
    return this.http.post<FuelStationPaymentTypeMutationResponse>(
      `${environment.endpointUrl}update-industry-payment-type`,
      data,
    );
  }

  deleteFuelStationPaymentType(
    resId: number,
  ): Observable<FuelStationPaymentTypeMutationResponse> {
    return this.http.get<FuelStationPaymentTypeMutationResponse>(
      `${environment.endpointUrl}delete-industry-payment-type/${resId}`,
    );
  }
}
