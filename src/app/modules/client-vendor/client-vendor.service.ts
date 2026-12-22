import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GetAllStatesResponse, GetCityListResponse } from '../../core/models/common.model';
import {
  ClientAccountPaymentMutationResponse,
  ClientAccountPaymentStateActionRequest,
  ClientAccountPaymentStatusDropdownResponse,
  ClientVendorListRequest,
  ClientVendorListResponse,
  CreateClientCustomerVendorRequest,
  CreateClientCustomerVendorResponse,
  DeleteClientCustomerVendorRequest,
  DeleteClientCustomerVendorResponse,
  GetClientAccountDropdownResponse,
  GetClientAccountPaymentFormResponse,
  GetClientAvailableInvoicesForPaymentRequest,
  GetClientAvailableInvoicesForPaymentResponse,
  GetClientInvoiceBillSettlementOptionsResponse,
  GetClientCustomerVendorFormResponse,
  GetClientVendorPaymentListRequest,
  GetClientVendorPaymentListResponse,
  GetFuelStationVendorsResponse,
  UpdateClientAccountPaymentRequest,
  UpdateClientCustomerVendorRequest,
  UpdateClientCustomerVendorResponse,
  SettleClientInvoiceBillRequest,
  SettleClientInvoiceBillResponse,
} from './client-vendor.model';

@Injectable({
  providedIn: 'root',
})
export class ClientVendorService {
  private readonly http = inject(HttpClient);

  getClientVendorList(request: ClientVendorListRequest): Observable<ClientVendorListResponse> {
    return this.http.post<ClientVendorListResponse>(`${environment.endpointUrl}get-client-customer-list`, request);
  }

  getClientVendorForm(recordId: number): Observable<GetClientCustomerVendorFormResponse> {
    return this.http.get<GetClientCustomerVendorFormResponse>(`${environment.endpointUrl}get-client-customer-form/${recordId}`);
  }

  getAllStates(): Observable<GetAllStatesResponse> {
    return this.http.get<GetAllStatesResponse>(`${environment.endpointUrl}get-state-dropdown`);
  }

  getCityDropdown(stateId?: number | null): Observable<GetCityListResponse> {
    const query = stateId ? `?state_id=${stateId}` : '';
    return this.http.get<GetCityListResponse>(`${environment.endpointUrl}get-city-dropdown${query}`);
  }

  getAccountDropdown(): Observable<GetClientAccountDropdownResponse> {
    return this.http.get<GetClientAccountDropdownResponse>(
      `${environment.endpointUrl}get-client-account-account-dropdown`,
    );
  }

  createClientVendor(request: CreateClientCustomerVendorRequest): Observable<CreateClientCustomerVendorResponse> {
    return this.http.post<CreateClientCustomerVendorResponse>(`${environment.endpointUrl}create-client-customer`, request);
  }

  updateClientVendor(request: UpdateClientCustomerVendorRequest): Observable<UpdateClientCustomerVendorResponse> {
    return this.http.post<UpdateClientCustomerVendorResponse>(`${environment.endpointUrl}update-client-customer`, request);
  }

  deleteClientVendor(recordId: number): Observable<DeleteClientCustomerVendorResponse> {
    const payload: DeleteClientCustomerVendorRequest = {
      rec_id: recordId,
      is_vendor: true,
    };
    return this.http.post<DeleteClientCustomerVendorResponse>(
      `${environment.endpointUrl}delete-client-customer`,
      payload,
    );
  }

  getVendorDropdownList(): Observable<GetFuelStationVendorsResponse> {
    return this.http.get<GetFuelStationVendorsResponse>(`${environment.endpointUrl}get-industry-vendors`);
  }

  getClientVendorPaymentList(
    request: GetClientVendorPaymentListRequest,
  ): Observable<GetClientVendorPaymentListResponse> {
    return this.http.post<GetClientVendorPaymentListResponse>(
      `${environment.endpointUrl}get-client-vendor-account-payment-list`,
      request,
    );
  }

  getClientAccountPaymentForm(recordId: number): Observable<GetClientAccountPaymentFormResponse> {
    return this.http.get<GetClientAccountPaymentFormResponse>(
      `${environment.endpointUrl}get-client-account-payment-form/${recordId}`,
    );
  }

  getClientAvailableInvoicesForPayment(
    request: GetClientAvailableInvoicesForPaymentRequest,
  ): Observable<GetClientAvailableInvoicesForPaymentResponse> {
    return this.http.post<GetClientAvailableInvoicesForPaymentResponse>(
      `${environment.endpointUrl}get-client-available-invoices-for-payment`,
      request,
    );
  }

  getClientInvoiceBillSettlementOptions(moveId: number): Observable<GetClientInvoiceBillSettlementOptionsResponse> {
    return this.http.post<GetClientInvoiceBillSettlementOptionsResponse>(
      `${environment.endpointUrl}get-client-invoice-bill-settlement-options`,
      { move_id: moveId },
    );
  }

  settleClientInvoiceBill(request: SettleClientInvoiceBillRequest): Observable<SettleClientInvoiceBillResponse> {
    return this.http.post<SettleClientInvoiceBillResponse>(
      `${environment.endpointUrl}settle-client-invoice-bill`,
      request,
    );
  }

  updateClientAccountPayment(
    request: UpdateClientAccountPaymentRequest,
  ): Observable<ClientAccountPaymentMutationResponse> {
    return this.http.post<ClientAccountPaymentMutationResponse>(
      `${environment.endpointUrl}update-client-account-payment`,
      request,
    );
  }

  deleteClientAccountPayment(recordId: number): Observable<ClientAccountPaymentMutationResponse> {
    return this.http.get<ClientAccountPaymentMutationResponse>(
      `${environment.endpointUrl}delete-client-account-payment/${recordId}`,
    );
  }

  confirmClientAccountPayment(
    request: ClientAccountPaymentStateActionRequest,
  ): Observable<ClientAccountPaymentMutationResponse> {
    return this.http.post<ClientAccountPaymentMutationResponse>(
      `${environment.endpointUrl}confirm-client-account-payment`,
      request,
    );
  }

  cancelClientAccountPayment(
    request: ClientAccountPaymentStateActionRequest,
  ): Observable<ClientAccountPaymentMutationResponse> {
    return this.http.post<ClientAccountPaymentMutationResponse>(
      `${environment.endpointUrl}cancel-client-account-payment`,
      request,
    );
  }

  resetClientAccountPaymentToDraft(
    request: ClientAccountPaymentStateActionRequest,
  ): Observable<ClientAccountPaymentMutationResponse> {
    return this.http.post<ClientAccountPaymentMutationResponse>(
      `${environment.endpointUrl}reset-to-draft-client-account-payment`,
      request,
    );
  }

  getClientPaymentStatusDropdown(): Observable<ClientAccountPaymentStatusDropdownResponse> {
    return this.http.get<ClientAccountPaymentStatusDropdownResponse>(
      `${environment.endpointUrl}get-client-payment-status-dropdown`,
    );
  }

  printPaymentPdf(paymentId: number): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-payment-pdf`,
      { payment_id: paymentId },
      { responseType: 'blob' },
    );
  }
}
