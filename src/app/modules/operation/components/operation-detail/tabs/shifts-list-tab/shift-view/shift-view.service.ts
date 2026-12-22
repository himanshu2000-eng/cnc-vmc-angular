import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../../environments/environment';
import {
  ActiveShiftItem,
  ChangeFuelShiftStatePayload,
  ChangeFuelShiftStateResponse,
  CreateFuelShiftPaymentInvoicePayload,
  CreateFuelShiftPaymentInvoiceResponse,
  CreateProductShiftPaymentInvoicePayload,
  CreateProductShiftPaymentInvoiceResponse,
  GetAccountMoveSplitFormResponse,
  GetActiveShiftsResponse,
  GetFuelShiftFormResponse,
  GetFuelShiftStateDropdownResponse,
  SplitClientAccountMovePayload,
  SplitClientAccountMoveResponse,
} from './shift-view.model';
import { GetShiftGlobalProductOverviewResponse } from './tabs/shift-overview-tab/shift-overview-tab.model';

@Injectable({
  providedIn: 'root',
})
export class ShiftViewService {
  private readonly http = inject(HttpClient);

  getFuelShiftForm(recId: number | string): Observable<GetFuelShiftFormResponse> {
    return this.http.get<GetFuelShiftFormResponse>(
      `${environment.endpointUrl}get-fuel-shift-form/${recId}`,
    );
  }

  getShiftGlobalProductOverview(
    shiftId: number | string,
  ): Observable<GetShiftGlobalProductOverviewResponse> {
    return this.http.get<GetShiftGlobalProductOverviewResponse>(
      `${environment.endpointUrl}get-shift-global-product-overview/${shiftId}`,
    );
  }

  getFuelShiftStateDropdown(): Observable<GetFuelShiftStateDropdownResponse> {
    return this.http.get<GetFuelShiftStateDropdownResponse>(
      `${environment.endpointUrl}get-fuel-shift-state-dropdown`,
    );
  }

  changeFuelShiftState(
    payload: ChangeFuelShiftStatePayload,
  ): Observable<ChangeFuelShiftStateResponse> {
    return this.http.post<ChangeFuelShiftStateResponse>(
      `${environment.endpointUrl}change-fuel-shift-state`,
      payload,
    );
  }

  createFuelShiftPaymentInvoice(
    payload: CreateFuelShiftPaymentInvoicePayload,
  ): Observable<CreateFuelShiftPaymentInvoiceResponse> {
    return this.http.post<CreateFuelShiftPaymentInvoiceResponse>(
      `${environment.endpointUrl}create-fuel-shift-payment-invoice`,
      payload,
    );
  }

  createProductShiftPaymentInvoice(
    payload: CreateProductShiftPaymentInvoicePayload,
  ): Observable<CreateProductShiftPaymentInvoiceResponse> {
    return this.http.post<CreateProductShiftPaymentInvoiceResponse>(
      `${environment.endpointUrl}create-product-shift-payment-invoice`,
      payload,
    );
  }

  getAccountMoveSplitForm(
    payload: { rec_id?: number | string; move_id?: number | string } | number | string,
  ): Observable<GetAccountMoveSplitFormResponse> {
    const rawId =
      typeof payload === 'object' && payload !== null
        ? ((payload as Record<string, unknown>)['rec_id'] ?? (payload as Record<string, unknown>)['move_id'])
        : payload;
    const numericId = Number(rawId);
    const body = {
      rec_id: numericId,
    };
    return this.http.post<GetAccountMoveSplitFormResponse>(
      `${environment.endpointUrl}get-account-move-split-form`,
      body,
    );
  }

  splitClientAccountMove(
    payload: SplitClientAccountMovePayload,
  ): Observable<SplitClientAccountMoveResponse> {
    return this.http.post<SplitClientAccountMoveResponse>(
      `${environment.endpointUrl}split-client-account-move`,
      payload,
    );
  }

  getActiveShifts(): Observable<GetActiveShiftsResponse> {
    return this.http.get<GetActiveShiftsResponse>(
      `${environment.endpointUrl}get-active-shifts`,
    );
  }
}
