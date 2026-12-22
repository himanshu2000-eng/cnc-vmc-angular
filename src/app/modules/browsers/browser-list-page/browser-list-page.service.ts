import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { withPairedSearchFilter } from '../../../core/utils/api-payload.util';
import {
  BrowserDetailsRequest,
  BrowserDetailsResponse,
  BrowserFormResponse,
  BrowserFuelTypesDropdownResponse,
  BrowserListRequest,
  BrowserListResponse,
  BrowserLoadingMutationResponse,
  BrowserMutationResponse,
  BrowserStatusDropdownResponse,
  BrowserTransferTargetsRequest,
  BrowserTransferTargetsResponse,
  BrowserTransfersListRequest,
  BrowserTransfersListResponse,
  BrowserVehiclesDropdownResponse,
  ConfirmCompleteBrowserRequest,
  CreateBrowserDataRequest,
  CreateBrowserLoadingRequest,
  CreateBrowserPublicPaymentInvoicePayload,
  CreateBrowserPublicPaymentInvoiceResponse,
  CreateBrowserResponse,
  CreateBrowserTransferRequest,
  CreateBrowserTransferResponse,
  GetBrowserLoadingFormResponse,
  GetBrowserLoadingListRequest,
  GetBrowserLoadingListResponse,
  GetLoadableBrowsersDropdownRequest,
  GetLoadableBrowsersDropdownResponse,
  UpdateBrowserDataRequest,
  UpdateBrowserDataResponse,
  UpdateBrowserLoadingRequest,
  UpdateBrowserTransferRequest,
} from './browser-list-page.model';

@Injectable({
  providedIn: 'root',
})
export class BrowsersService {
  private readonly http = inject(HttpClient);

  getFuelstationBrowsersList(request: BrowserListRequest): Observable<BrowserListResponse> {
    return this.http.post<BrowserListResponse>(
      `${environment.endpointUrl}get-fuelstation-browsers-list`,
      request,
    );
  }

  getBrowserStatusDropdown(): Observable<BrowserStatusDropdownResponse> {
    return this.http.get<BrowserStatusDropdownResponse>(
      `${environment.endpointUrl}get-browser-status-dropdown`,
    );
  }

  getFuelstationBrowserForm(browserId: number): Observable<BrowserFormResponse> {
    return this.http.get<BrowserFormResponse>(
      `${environment.endpointUrl}get-fuelstation-browser-form/${browserId}`,
    );
  }

  createBrowserData(request: CreateBrowserDataRequest): Observable<CreateBrowserResponse> {
    return this.http.post<CreateBrowserResponse>(
      `${environment.endpointUrl}create-fuelstation-browser`,
      request,
    );
  }

  getFuelstationBrowserVehiclesDropdown(): Observable<BrowserVehiclesDropdownResponse> {
    return this.http.get<BrowserVehiclesDropdownResponse>(
      `${environment.endpointUrl}get-fuelstation-browser-vehicle-dropdown`,
    );
  }

  getFuelstationBrowserFuelTypesDropdown(): Observable<BrowserFuelTypesDropdownResponse> {
    return this.http.get<BrowserFuelTypesDropdownResponse>(
      `${environment.endpointUrl}get-fuelstation-tank-with-nozzles-dropdown`,
    );
  }

  getFuelstationBrowserDetails(request: BrowserDetailsRequest): Observable<BrowserDetailsResponse> {
    return this.http.post<BrowserDetailsResponse>(
      `${environment.endpointUrl}get-fuelstation-browser-details`,
      request,
    );
  }

  updateBrowserData(request: UpdateBrowserDataRequest): Observable<UpdateBrowserDataResponse> {
    return this.http.post<UpdateBrowserDataResponse>(
      `${environment.endpointUrl}update-fuelstation-browser`,
      request,
    );
  }

  deleteBrowserData(recordId: number): Observable<BrowserMutationResponse> {
    return this.http.get<BrowserMutationResponse>(
      `${environment.endpointUrl}delete-fuelstation-browser/${recordId}`,
    );
  }

  confirmBrowserData(request: ConfirmCompleteBrowserRequest): Observable<BrowserMutationResponse> {
    return this.http.post<BrowserMutationResponse>(
      `${environment.endpointUrl}confirm-fuelstation-browser`,
      request,
    );
  }

  completeBrowserData(request: ConfirmCompleteBrowserRequest): Observable<BrowserMutationResponse> {
    return this.http.post<BrowserMutationResponse>(
      `${environment.endpointUrl}complete-fuelstation-browser`,
      request,
    );
  }

  getBrowserTransfersList(request: BrowserTransfersListRequest): Observable<BrowserTransfersListResponse> {
    return this.http.post<BrowserTransfersListResponse>(
      `${environment.endpointUrl}get-browser-transfers-list`,
      request,
    );
  }

  getBrowserTransferTargets(request: BrowserTransferTargetsRequest): Observable<BrowserTransferTargetsResponse> {
    return this.http.post<BrowserTransferTargetsResponse>(
      `${environment.endpointUrl}get-browser-transfer-targets`,
      request,
    );
  }

  createBrowserTransfer(request: CreateBrowserTransferRequest): Observable<CreateBrowserTransferResponse> {
    return this.http.post<CreateBrowserTransferResponse>(
      `${environment.endpointUrl}create-browser-transfer`,
      request,
    );
  }

  updateBrowserTransfer(request: UpdateBrowserTransferRequest): Observable<CreateBrowserTransferResponse> {
    return this.http.post<CreateBrowserTransferResponse>(
      `${environment.endpointUrl}update-browser-transfer`,
      request,
    );
  }

  deleteBrowserTransfer(recordId: number): Observable<BrowserMutationResponse> {
    return this.http.get<BrowserMutationResponse>(
      `${environment.endpointUrl}delete-browser-transfer/${recordId}`,
    );
  }

  createBrowserPublicPaymentInvoice(
    payload: CreateBrowserPublicPaymentInvoicePayload,
  ): Observable<CreateBrowserPublicPaymentInvoiceResponse> {
    return this.http.post<CreateBrowserPublicPaymentInvoiceResponse>(
      `${environment.endpointUrl}create-browser-public-payment-invoice`,
      payload,
    );
  }

  getBrowserLoadingList(request: GetBrowserLoadingListRequest): Observable<GetBrowserLoadingListResponse> {
    return this.http.post<GetBrowserLoadingListResponse>(
      `${environment.endpointUrl}get-browser-loading-list`,
      withPairedSearchFilter(request),
    );
  }

  getBrowserLoadingForm(recId: number): Observable<GetBrowserLoadingFormResponse> {
    return this.http.get<GetBrowserLoadingFormResponse>(
      `${environment.endpointUrl}get-browser-loading-form/${recId}`,
    );
  }

  createBrowserLoading(request: CreateBrowserLoadingRequest): Observable<BrowserLoadingMutationResponse> {
    return this.http.post<BrowserLoadingMutationResponse>(
      `${environment.endpointUrl}create-browser-loading`,
      request,
    );
  }

  updateBrowserLoading(request: UpdateBrowserLoadingRequest): Observable<BrowserLoadingMutationResponse> {
    return this.http.post<BrowserLoadingMutationResponse>(
      `${environment.endpointUrl}update-browser-loading`,
      request,
    );
  }

  deleteBrowserLoading(recId: number): Observable<BrowserMutationResponse> {
    return this.http.get<BrowserMutationResponse>(
      `${environment.endpointUrl}delete-browser-loading/${recId}`,
    );
  }

  getLoadableBrowsersDropdown(
    request: GetLoadableBrowsersDropdownRequest = {},
  ): Observable<GetLoadableBrowsersDropdownResponse> {
    return this.http.post<GetLoadableBrowsersDropdownResponse>(
      `${environment.endpointUrl}get-loadable-browsers-dropdown`,
      request,
    );
  }
}
