import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateSubscriptionRequest,
  CreateSubscriptionResponse,
  GetCustomerDefaultAccountsResponse,
  MobileUserDropdownRequest,
  MobileUserDropdownResponse,
  SaveCustomerChartOfAccountsPayload,
  SaveCustomerChartOfAccountsResponse,
  ServiceProductDropdownResponse,
  SubscriptionFormResponse,
  SubscriptionListRequest,
  SubscriptionListResponse,
  SubscriptionMutationResponse,
  SubscriptionStatus,
  SubscriptionStatusDropdownResponse,
  SubscriptionStatusRequest,
  SubscriptionStatusResponse,
  SubscriptionChatToggleRequest,
  SubscriptionChatToggleResponse,
  TaxDropdownResponse,
  UpdateSubscriptionRequest,
  UpdateSubscriptionResponse,
} from './subscription.model';
import { GetAdminAccountDropdownResponse } from '../settings/pages/account-settings/account-settings.model';

@Injectable({
  providedIn: 'root',
})
export class SubscriptionService {
  private readonly http = inject(HttpClient);

  getSubscriptionList(request: SubscriptionListRequest): Observable<SubscriptionListResponse> {
    return this.http.post<SubscriptionListResponse>(`${environment.endpointUrl}get-subscription-list`, request);
  }

  getSubscriptionForm(recordId: number): Observable<SubscriptionFormResponse> {
    return this.http.get<SubscriptionFormResponse>(`${environment.endpointUrl}get-subscription-form/${recordId}`);
  }

  setSubscriptionStatus(status: SubscriptionStatus, request: SubscriptionStatusRequest): Observable<SubscriptionStatusResponse> {
    return this.http.post<SubscriptionStatusResponse>(`${environment.endpointUrl}set-subscription-${status}`, request);
  }

  setSubscriptionChat(request: SubscriptionChatToggleRequest): Observable<SubscriptionChatToggleResponse> {
    return this.http.post<SubscriptionChatToggleResponse>(`${environment.endpointUrl}set-subscription-chat`, request);
  }

  getSubscriptionStatusDropdown(): Observable<SubscriptionStatusDropdownResponse> {
    return this.http.get<SubscriptionStatusDropdownResponse>(`${environment.endpointUrl}get-subscription-status-dropdown`);
  }

  getMobileUserDropdown(request: MobileUserDropdownRequest): Observable<MobileUserDropdownResponse> {
    return this.http.post<MobileUserDropdownResponse>(`${environment.endpointUrl}get-dealer-list`, request);
  }

  getServiceProductDropdownList(type?: 'sales' | 'bill' | null): Observable<ServiceProductDropdownResponse> {
    return this.http.post<ServiceProductDropdownResponse>(`${environment.endpointUrl}get-service-product-dropdown-list`, {
      type: type ?? null,
    });
  }

  getTaxDropdownList(type?: 'sales' | 'bills' | null): Observable<TaxDropdownResponse> {
    return this.http.post<TaxDropdownResponse>(
      `${environment.endpointUrl}get-tax-dropdown-list`,
      type ? { type } : {},
    );
  }

  createSubscription(request: CreateSubscriptionRequest): Observable<CreateSubscriptionResponse> {
    return this.http.post<CreateSubscriptionResponse>(`${environment.endpointUrl}create-subscription`, request);
  }

  updateSubscription(request: UpdateSubscriptionRequest): Observable<UpdateSubscriptionResponse> {
    return this.http.post<UpdateSubscriptionResponse>(`${environment.endpointUrl}update-subscription`, request);
  }

  deleteSubscription(recordId: number): Observable<SubscriptionMutationResponse> {
    return this.http.get<SubscriptionMutationResponse>(`${environment.endpointUrl}delete-subscription/${recordId}`);
  }

  getCustomerDefaultAccounts(customerId: number): Observable<GetCustomerDefaultAccountsResponse> {
    return this.http.post<GetCustomerDefaultAccountsResponse>(
      `${environment.endpointUrl}get-customer-default-accounts`,
      { customer_id: customerId },
    );
  }

  getAccountTemplateDropdown(mobileUserId: number): Observable<GetAdminAccountDropdownResponse> {
    return this.http.get<GetAdminAccountDropdownResponse>(
      `${environment.endpointUrl}get-account-account-template-dropdown/${mobileUserId}`,
    );
  }

  saveCustomerChartOfAccounts(payload: SaveCustomerChartOfAccountsPayload,): Observable<SaveCustomerChartOfAccountsResponse> {
    return this.http.post<SaveCustomerChartOfAccountsResponse>(
      `${environment.endpointUrl}save-customer-chart-of-accounts`,
      payload,
    );
  }
}
