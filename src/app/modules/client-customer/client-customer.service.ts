import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  GetAllStatesResponse,
  GetCityListResponse,
} from '../../core/models/common.model';
import {
  ClientAccountPaymentMutationResponse,
  ClientAccountPaymentStateActionRequest,
  ClientAccountPaymentStatusDropdownResponse,
  ClientCustomerListRequest,
  ClientCustomerListResponse,
  CreateClientAccountPaymentRequest,
  CreateClientCustomerRequest,
  CreateClientCustomerResponse,
  DeleteClientCustomerRequest,
  DeleteClientCustomerResponse,
  GetClientAccountPaymentFormResponse,
  GetClientAccountDropdownResponse,
  GetClientAvailableInvoicesForPaymentRequest,
  GetClientAvailableInvoicesForPaymentResponse,
  GetClientInvoiceBillSettlementOptionsResponse,
  SettleClientInvoiceBillRequest,
  SettleClientInvoiceBillResponse,
  GetClientCustomerFormResponse,
  GetClientCustomerPaymentListRequest,
  GetClientCustomerPaymentListResponse,
  GetFuelStationCustomersResponse,
  UpdateClientAccountPaymentRequest,
  UpdateClientCustomerRequest,
  UpdateClientCustomerResponse,
  CreateCustomerVehicleRequest,
  CreateCustomerVehicleResponse,
  UpdateCustomerVehicleRequest,
  UpdateCustomerVehicleResponse,
  DeleteCustomerVehicleResponse,
  GetCustomerVehicleListRequest,
  GetCustomerVehicleListResponse,
} from './client-customer.model';

@Injectable({
  providedIn: 'root',
})
export class ClientCustomerService {
  private readonly http = inject(HttpClient);

  getClientCustomerList(request: ClientCustomerListRequest): Observable<ClientCustomerListResponse> {
    return this.http.post<ClientCustomerListResponse>(`${environment.endpointUrl}get-client-customer-list`, request);
  }

  getClientCustomerForm(recordId: number): Observable<GetClientCustomerFormResponse> {
    return this.http.get<GetClientCustomerFormResponse>(`${environment.endpointUrl}get-client-customer-form/${recordId}`);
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

  createClientCustomer(request: CreateClientCustomerRequest): Observable<CreateClientCustomerResponse> {
    return this.http.post<CreateClientCustomerResponse>(`${environment.endpointUrl}create-client-customer`, request);
  }

  updateClientCustomer(request: UpdateClientCustomerRequest): Observable<UpdateClientCustomerResponse> {
    return this.http.post<UpdateClientCustomerResponse>(`${environment.endpointUrl}update-client-customer`, request);
  }

  deleteClientCustomer(recordId: number): Observable<DeleteClientCustomerResponse> {
    const payload: DeleteClientCustomerRequest = {
      rec_id: recordId,
      is_customer: true,
    };
    return this.http.post<DeleteClientCustomerResponse>(
      `${environment.endpointUrl}delete-client-customer`,
      payload,
    );
  }

  getCustomerDropdownList(): Observable<GetFuelStationCustomersResponse> {
    return this.http.get<GetFuelStationCustomersResponse>(`${environment.endpointUrl}get-industry-customers`);
  }

  getClientCustomerPaymentList(
    request: GetClientCustomerPaymentListRequest,
  ): Observable<GetClientCustomerPaymentListResponse> {
    return this.http.post<GetClientCustomerPaymentListResponse>(
      `${environment.endpointUrl}get-client-account-payment-list`,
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

  createClientAccountPayment(
    request: CreateClientAccountPaymentRequest,
  ): Observable<ClientAccountPaymentMutationResponse> {
    return this.http.post<ClientAccountPaymentMutationResponse>(
      `${environment.endpointUrl}create-client-account-payment`,
      request,
    );
  }

  createClientPostedAccountPayment(
    request: CreateClientAccountPaymentRequest,
  ): Observable<ClientAccountPaymentMutationResponse> {
    return this.http.post<ClientAccountPaymentMutationResponse>(
      `${environment.endpointUrl}create-client-posted-account-payment`,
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

  getCustomerVehicleList(request: GetCustomerVehicleListRequest): Observable<GetCustomerVehicleListResponse> {
    return this.http.post<GetCustomerVehicleListResponse>(
      `${environment.endpointUrl}get-customer-vehicle-list`,
      request,
    );
  }

  createCustomerVehicle(request: CreateCustomerVehicleRequest): Observable<CreateCustomerVehicleResponse> {
    return this.http.post<CreateCustomerVehicleResponse>(
      `${environment.endpointUrl}create-customer-vehicle`,
      request,
    );
  }

  updateCustomerVehicle(request: UpdateCustomerVehicleRequest): Observable<UpdateCustomerVehicleResponse> {
    return this.http.post<UpdateCustomerVehicleResponse>(
      `${environment.endpointUrl}update-customer-vehicle`,
      request,
    );
  }

  deleteCustomerVehicle(recordId: number): Observable<DeleteCustomerVehicleResponse> {
    return this.http.get<DeleteCustomerVehicleResponse>(
      `${environment.endpointUrl}delete-customer-vehicle/${recordId}`,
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
