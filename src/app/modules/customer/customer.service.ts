import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
    AccountMoveStatusDropdownResponse,
    AccountPaymentMutationResponse,
    AccountPaymentStateActionRequest,
    AccountPaymentStatusDropdownResponse,
    ConfirmAccountMoveRequest,
    ConfirmAccountMoveResponse,
    CreateAccountMovePaymentRelationPayload,
    CreateAccountMovePaymentRelationResponse,
    CreateAccountMoveRequest,
    CreateAccountMoveResponse,
    CreateAccountPaymentRequest,
    createCustomerRequest,
    createCustomerResponse,
    CustomerListRequest,
    CustomerListResponse,
    DeleteAccountMovePaymentRelationResponse,
    DeleteAccountMoveResponse,
    GetAccountMoveFormResponse,
    GetAccountPaymentFormResponse,
    GetAccountPaymentListRequest,
    GetAccountPaymentListResponse,
    GetAdminAccountDropdownResponse,
    GetAvailableInvoicesForPaymentPayload,
    GetAvailableInvoicesForPaymentResponse,
    GetAvailablePaymentsForInvoicePayload,
    GetAvailablePaymentsForInvoiceResponse,
    GetAdminInvoiceBillSettlementOptionsResponse,
    GetInvoiceListPayload,
    GetInvoiceListResponse,
    GetSubscriptionDropdownListResponse,
    RegisterPaymentRequest,
    RegisterPaymentResponse,
    SettleAdminInvoiceBillRequest,
    SettleAdminInvoiceBillResponse,
    ResetAccountMoveToDraftRequest,
    ResetAccountMoveToDraftResponse,
    UpdateAccountMoveRequest,
    UpdateAccountMoveResponse,
    UpdateAccountPaymentRequest,
    UpdateCustomerDefaultAccountsPayload,
    UpdateCustomerDefaultAccountsResponse,
} from './customer.model';
import { GetCustomerDefaultAccountsResponse } from '../subscription/subscription.model';

@Injectable({ providedIn: 'root' })
export class CustomerService {
    constructor(private readonly http: HttpClient) { }

    getCustomerList(request: CustomerListRequest): Observable<CustomerListResponse> {
        return this.http.post<CustomerListResponse>(`${environment.endpointUrl}get-customer-list`, request);
    }

    createCustomer(request: createCustomerRequest): Observable<createCustomerResponse> {
        return this.http.post<createCustomerResponse>(`${environment.endpointUrl}create-customer`, request);
    }

    getInvoiceList(payload: GetInvoiceListPayload): Observable<GetInvoiceListResponse> {
        return this.http.post<GetInvoiceListResponse>(`${environment.endpointUrl}get-account-move-list`, payload);
    }

    getAccountMoveStatusDropdown(): Observable<AccountMoveStatusDropdownResponse> {
        return this.http.get<AccountMoveStatusDropdownResponse>(`${environment.endpointUrl}get-account-move-status-dropdown`);
    }

    createAccountMove(payload: CreateAccountMoveRequest): Observable<CreateAccountMoveResponse> {
        return this.http.post<CreateAccountMoveResponse>(`${environment.endpointUrl}create-account-move`, payload);
    }

    updateAccountMove(payload: UpdateAccountMoveRequest): Observable<UpdateAccountMoveResponse> {
        return this.http.post<UpdateAccountMoveResponse>(`${environment.endpointUrl}update-account-move`, payload);
    }

    confirmAccountMove(payload: ConfirmAccountMoveRequest): Observable<ConfirmAccountMoveResponse> {
        const moveId = payload.move_id ?? payload.id;
        return this.http.post<ConfirmAccountMoveResponse>(`${environment.endpointUrl}confirm-account-move`, {
            ...payload,
            id: moveId,
            move_id: moveId,
        });
    }

    resetAccountMoveToDraft(payload: ResetAccountMoveToDraftRequest): Observable<ResetAccountMoveToDraftResponse> {
        return this.http.post<ResetAccountMoveToDraftResponse>(`${environment.endpointUrl}reset-account-move-to-draft`, payload);
    }

    deleteAccountMove(recordId: number): Observable<DeleteAccountMoveResponse> {
        return this.http.get<DeleteAccountMoveResponse>(`${environment.endpointUrl}delete-account-move/${recordId}`);
    }

    getAccountMoveForm(recordId: number): Observable<GetAccountMoveFormResponse> {
        return this.http.get<GetAccountMoveFormResponse>(`${environment.endpointUrl}get-account-move-form/${recordId}`);
    }

    getClientAccountMoveForm(recordId: number): Observable<GetAccountMoveFormResponse> {
        return this.http.get<GetAccountMoveFormResponse>(`${environment.endpointUrl}get-client-account-move-form/${recordId}`);
    }

    getSubscriptionDropdownList(): Observable<GetSubscriptionDropdownListResponse> {
        return this.http.get<GetSubscriptionDropdownListResponse>(`${environment.endpointUrl}get-subscription-dropdown-list`);
    }

    getAvailablePaymentsForInvoice(payload: GetAvailablePaymentsForInvoicePayload): Observable<GetAvailablePaymentsForInvoiceResponse> {
        return this.http.post<GetAvailablePaymentsForInvoiceResponse>(`${environment.endpointUrl}get-available-payments-for-invoice`, payload);
    }

    getAdminInvoiceBillSettlementOptions(moveId: number): Observable<GetAdminInvoiceBillSettlementOptionsResponse> {
        return this.http.post<GetAdminInvoiceBillSettlementOptionsResponse>(
            `${environment.endpointUrl}get-admin-invoice-bill-settlement-options`,
            { move_id: moveId },
        );
    }

    settleAdminInvoiceBill(payload: SettleAdminInvoiceBillRequest): Observable<SettleAdminInvoiceBillResponse> {
        return this.http.post<SettleAdminInvoiceBillResponse>(
            `${environment.endpointUrl}settle-admin-invoice-bill`,
            payload,
        );
    }

    createAccountMovePaymentRelation(payload: CreateAccountMovePaymentRelationPayload): Observable<CreateAccountMovePaymentRelationResponse> {
        return this.http.post<CreateAccountMovePaymentRelationResponse>(`${environment.endpointUrl}create-account-move-payment-rel`, payload);
    }

    deleteAccountMovePaymentRelation(recordId: number): Observable<DeleteAccountMovePaymentRelationResponse> {
        return this.http.get<DeleteAccountMovePaymentRelationResponse>(`${environment.endpointUrl}delete-account-move-payment-rel/${recordId}`);
    }

    getAccountPaymentList(payload: GetAccountPaymentListRequest): Observable<GetAccountPaymentListResponse> {
        return this.http.post<GetAccountPaymentListResponse>(`${environment.endpointUrl}get-account-payment-list`, payload);
    }

    createAccountPayment(payload: CreateAccountPaymentRequest): Observable<AccountPaymentMutationResponse> {
        return this.http.post<AccountPaymentMutationResponse>(`${environment.endpointUrl}create-account-payment`, payload);
    }

    createPostedAccountPayment(payload: CreateAccountPaymentRequest): Observable<AccountPaymentMutationResponse> {
        return this.http.post<AccountPaymentMutationResponse>(`${environment.endpointUrl}create-posted-account-payment`, payload);
    }

    updateAccountPayment(payload: UpdateAccountPaymentRequest): Observable<AccountPaymentMutationResponse> {
        return this.http.post<AccountPaymentMutationResponse>(`${environment.endpointUrl}update-account-payment`, payload);
    }

    deleteAccountPayment(recordId: number): Observable<AccountPaymentMutationResponse> {
        return this.http.get<AccountPaymentMutationResponse>(`${environment.endpointUrl}delete-account-payment/${recordId}`);
    }

    getAccountPaymentForm(recordId: number): Observable<GetAccountPaymentFormResponse> {
        return this.http.get<GetAccountPaymentFormResponse>(`${environment.endpointUrl}get-account-payment-form/${recordId}`);
    }

    confirmAccountPayment(payload: AccountPaymentStateActionRequest): Observable<AccountPaymentMutationResponse> {
        return this.http.post<AccountPaymentMutationResponse>(`${environment.endpointUrl}confirm-account-payment`, payload);
    }

    cancelAccountPayment(payload: AccountPaymentStateActionRequest): Observable<AccountPaymentMutationResponse> {
        return this.http.post<AccountPaymentMutationResponse>(`${environment.endpointUrl}cancel-account-payment`, payload);
    }

    resetAccountPaymentToDraft(payload: AccountPaymentStateActionRequest): Observable<AccountPaymentMutationResponse> {
        return this.http.post<AccountPaymentMutationResponse>(`${environment.endpointUrl}reset-to-draft-account-payment`, payload);
    }

    getAvailableInvoicesForPayment(payload: GetAvailableInvoicesForPaymentPayload): Observable<GetAvailableInvoicesForPaymentResponse> {
        return this.http.post<GetAvailableInvoicesForPaymentResponse>(`${environment.endpointUrl}get-available-invoices-for-payment`, payload);
    }

    registerPayment(payload: RegisterPaymentRequest): Observable<RegisterPaymentResponse> {
        return this.http.post<RegisterPaymentResponse>(`${environment.endpointUrl}register-payment`, payload);
    }

    getPaymentStatusDropdown(): Observable<AccountPaymentStatusDropdownResponse> {
        return this.http.get<AccountPaymentStatusDropdownResponse>(`${environment.endpointUrl}get-payment-status-dropdown`);
    }

    getCustomerDefaultAccounts(customerId: number): Observable<GetCustomerDefaultAccountsResponse> {
        return this.http.post<GetCustomerDefaultAccountsResponse>(`${environment.endpointUrl}get-customer-default-accounts`, { customer_id: customerId },);
    }

    updateCustomerDefaultAccounts(payload: UpdateCustomerDefaultAccountsPayload): Observable<UpdateCustomerDefaultAccountsResponse> {
        return this.http.post<UpdateCustomerDefaultAccountsResponse>(`${environment.endpointUrl}update-customer-default-accounts`, payload,);
    }

    getAccountDropdown(): Observable<GetAdminAccountDropdownResponse> {
        return this.http.get<GetAdminAccountDropdownResponse>(`${environment.endpointUrl}get-account-account-dropdown`);
    }

    printAdminAccountMovePdf(moveId: number): Observable<Blob> {
        return this.http.post(
            `${environment.endpointUrl}print-admin-account-move-pdf`,
            { move_id: moveId },
            { responseType: 'blob' },
        );
    }

    printAdminPaymentPdf(paymentId: number): Observable<Blob> {
        return this.http.post(
            `${environment.endpointUrl}print-admin-payment-pdf`,
            { payment_id: paymentId },
            { responseType: 'blob' },
        );
    }
}
