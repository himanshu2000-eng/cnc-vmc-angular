import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { GetDirectJournalEntryReconciledItemsResponse } from '../../../../shared/components/reconciled-journal-items-modal/reconciled-journal-items.model';
import {
  AccountMoveStatusDropdownResponse,
  CreateJournalEntryRequest,
  CreateJournalEntryResponse,
  GetAccountDropdownResponse,
  GetClientAccountJournalEntryListRequest,
  GetClientAccountJournalEntryListResponse,
  GetClientJournalEntryReconciliationListResponse,
  GetJournalEntryDetailResponse,
  GetPartnersDropdownResponse,
  GetAvailableJournalEntryPaymentsResponse,
  GetAvailablePaymentJournalEntriesResponse,
  ReconcileClientJournalEntryRequest,
  ReconcileClientJournalEntryResponse,
  UpdateJournalEntryRequest,
  UpdateJournalEntryResponse,
} from './journal-entries.model';

@Injectable({
  providedIn: 'root',
})
export class ClientJournalEntriesService {
  private readonly http = inject(HttpClient);

  getClientAccountJournalEntryList(
    payload: GetClientAccountJournalEntryListRequest,
  ): Observable<GetClientAccountJournalEntryListResponse> {
    return this.http.post<GetClientAccountJournalEntryListResponse>(
      `${environment.endpointUrl}get-client-account-journal-entry-list`,
      payload,
    );
  }

  getAccountMoveStatusDropdown(): Observable<AccountMoveStatusDropdownResponse> {
    return this.http.get<AccountMoveStatusDropdownResponse>(
      `${environment.endpointUrl}get-account-move-status-dropdown`,
    );
  }

  getAccountDropdown(): Observable<GetAccountDropdownResponse> {
    return this.http.get<GetAccountDropdownResponse>(
      `${environment.endpointUrl}get-client-account-account-dropdown`,
    );
  }

  getPartnersDropdown(payload: { industry_ids: number[] }): Observable<GetPartnersDropdownResponse> {
    return this.http.post<GetPartnersDropdownResponse>(
      `${environment.endpointUrl}get-client-partners`,
      payload,
    );
  }

  createJournalEntry(payload: CreateJournalEntryRequest): Observable<CreateJournalEntryResponse> {
    return this.http.post<CreateJournalEntryResponse>(
      `${environment.endpointUrl}create-client-account-journal-entry`,
      payload,
    );
  }

  updateJournalEntry(payload: UpdateJournalEntryRequest): Observable<UpdateJournalEntryResponse> {
    return this.http.post<UpdateJournalEntryResponse>(
      `${environment.endpointUrl}update-client-account-journal-entry`,
      payload,
    );
  }

  getJournalEntryDetails(moveId: number): Observable<GetJournalEntryDetailResponse> {
    return this.http.get<GetJournalEntryDetailResponse>(
      `${environment.endpointUrl}get-client-account-journal-entry-details/${moveId}`,
    );
  }

  getDirectJournalEntryReconciledItems(
    moveId: number,
    directOnly = false,
  ): Observable<GetDirectJournalEntryReconciledItemsResponse> {
    return this.http.get<GetDirectJournalEntryReconciledItemsResponse>(
      `${environment.endpointUrl}get-direct-journal-entry-reconciled-items/${moveId}`,
      directOnly ? { params: { direct_only: true } } : {},
    );
  }

  getAvailablePayments(moveId: number): Observable<GetAvailableJournalEntryPaymentsResponse> {
    return this.http.get<GetAvailableJournalEntryPaymentsResponse>(
      `${environment.endpointUrl}get-client-direct-je-reconciled-payments/${moveId}`,
    );
  }

  getAvailableJournalEntriesForPayment(paymentId: number): Observable<GetAvailablePaymentJournalEntriesResponse> {
    return this.http.post<GetAvailablePaymentJournalEntriesResponse>(
      `${environment.endpointUrl}get-client-payment-reconcilable-direct-journal-entries`,
      { payment_id: paymentId },
    );
  }

  reconcilePayment(
    moveId: number,
    paymentId: number,
    sourceLineIds?: readonly number[],
  ): Observable<{ status: boolean; message?: string }> {
    return this.http.post<{ status: boolean; message?: string }>(
      `${environment.endpointUrl}reconcile-client-direct-je-payment`,
      { move_id: moveId, payment_id: paymentId, source_line_ids: sourceLineIds },
    );
  }

  unreconcileDirectJePayment(
    moveId: number,
    paymentId: number,
  ): Observable<{ code?: number; status?: boolean; message?: string }> {
    return this.http.post<{ code?: number; status?: boolean; message?: string }>(
      `${environment.endpointUrl}unreconcile-client-direct-je-payment`,
      { move_id: moveId, payment_id: paymentId },
    );
  }

  getClientJournalEntryReconciliationList(
    moveId: number,
  ): Observable<GetClientJournalEntryReconciliationListResponse> {
    return this.http.post<GetClientJournalEntryReconciliationListResponse>(
      `${environment.endpointUrl}get-client-journal-entry-reconciliation-list`,
      { move_id: moveId },
    );
  }

  reconcileClientJournalEntry(
    payload: ReconcileClientJournalEntryRequest,
  ): Observable<ReconcileClientJournalEntryResponse> {
    return this.http.post<ReconcileClientJournalEntryResponse>(
      `${environment.endpointUrl}reconcile-client-journal-entry`,
      payload,
    );
  }

  unreconcileNetOff(
    moveId: number,
    journalEntryId: number,
  ): Observable<{ status: boolean; message?: string }> {
    return this.http.post<{ status: boolean; message?: string }>(
      `${environment.endpointUrl}unreconcile-client-net-off`,
      { move_id: moveId, journal_entry_id: journalEntryId },
    );
  }

  unreconcileClientJournalEntry(
    moveId: number,
    selection: { move_line_ids: number[] } | { partial_reconcile_ids: number[] },
  ): Observable<{ code?: number; status?: boolean; message?: string }> {
    return this.http.post<{ code?: number; status?: boolean; message?: string }>(
      `${environment.endpointUrl}unreconcile-client-journal-entry`,
      { move_id: moveId, ...selection },
    );
  }

  confirmJournalEntry(moveId: number): Observable<{ status?: boolean; message?: string }> {
    return this.http.post<{ status?: boolean; message?: string }>(
      `${environment.endpointUrl}confirm-client-account-journal-entry`,
      { move_id: moveId },
    );
  }

  draftJournalEntry(moveId: number): Observable<{ status?: boolean; message?: string }> {
    return this.http.post<{ status?: boolean; message?: string }>(
      `${environment.endpointUrl}draft-client-account-journal-entry`,
      { move_id: moveId },
    );
  }

  deleteJournalEntry(moveId: number): Observable<{ status?: boolean; message?: string }> {
    return this.http.get<{ status?: boolean; message?: string }>(
      `${environment.endpointUrl}delete-client-account-journal-entry/${moveId}`,
    );
  }
}
