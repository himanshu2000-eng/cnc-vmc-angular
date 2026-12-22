import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { GetDirectJournalEntryReconciledItemsResponse } from '../../../../shared/components/reconciled-journal-items-modal/reconciled-journal-items.model';
import {
  AdminAccountMoveStatusDropdownResponse,
  CreateJournalEntryRequest,
  CreateJournalEntryResponse,
  GetAccountDropdownResponse,
  GetAdminAccountJournalEntryListRequest,
  GetAdminAccountJournalEntryListResponse,
  GetAdminJournalEntryReconciliationListResponse,
  GetAvailableJournalEntryPaymentsResponse,
  GetJournalEntryDetailResponse,
  GetPartnersDropdownResponse,
  ReconcileAdminJournalEntryRequest,
  ReconcileAdminJournalEntryResponse,
  UpdateJournalEntryRequest,
  UpdateJournalEntryResponse,
} from './journal-entries.model';

@Injectable({
  providedIn: 'root',
})
export class AdminJournalEntriesService {
  private readonly http = inject(HttpClient);

  getAccountJournalEntryList(
    payload: GetAdminAccountJournalEntryListRequest,
  ): Observable<GetAdminAccountJournalEntryListResponse> {
    return this.http.post<GetAdminAccountJournalEntryListResponse>(
      `${environment.endpointUrl}get-account-journal-entry-list`,
      payload,
    );
  }

  getAccountMoveStatusDropdown(): Observable<AdminAccountMoveStatusDropdownResponse> {
    return this.http.get<AdminAccountMoveStatusDropdownResponse>(
      `${environment.endpointUrl}get-account-move-status-dropdown`,
    );
  }

  getAccountDropdown(): Observable<GetAccountDropdownResponse> {
    return this.http.get<GetAccountDropdownResponse>(
      `${environment.endpointUrl}get-account-account-dropdown`,
    );
  }

  getPartnersDropdown(): Observable<GetPartnersDropdownResponse> {
    return this.http.get<GetPartnersDropdownResponse>(
      `${environment.endpointUrl}get-admin-partners`,
    );
  }

  createJournalEntry(payload: CreateJournalEntryRequest): Observable<CreateJournalEntryResponse> {
    return this.http.post<CreateJournalEntryResponse>(
      `${environment.endpointUrl}create-account-journal-entry`,
      payload,
    );
  }

  updateJournalEntry(payload: UpdateJournalEntryRequest): Observable<UpdateJournalEntryResponse> {
    return this.http.post<UpdateJournalEntryResponse>(
      `${environment.endpointUrl}update-account-journal-entry`,
      payload,
    );
  }

  getJournalEntryDetails(moveId: number): Observable<GetJournalEntryDetailResponse> {
    return this.http.get<GetJournalEntryDetailResponse>(
      `${environment.endpointUrl}get-account-journal-entry-details/${moveId}`,
    );
  }

  getDirectJournalEntryReconciledItems(
    moveId: number,
    directOnly: boolean,
  ): Observable<GetDirectJournalEntryReconciledItemsResponse> {
    return this.http.get<GetDirectJournalEntryReconciledItemsResponse>(
      `${environment.endpointUrl}get-admin-direct-journal-entry-reconciled-items/${moveId}`,
      { params: { direct_only: directOnly } },
    );
  }

  getAvailablePayments(moveId: number): Observable<GetAvailableJournalEntryPaymentsResponse> {
    return this.http.get<GetAvailableJournalEntryPaymentsResponse>(
      `${environment.endpointUrl}get-admin-direct-je-reconciled-payments/${moveId}`,
    );
  }

  reconcilePayment(moveId: number, paymentId: number): Observable<{ status: boolean; message?: string }> {
    return this.http.post<{ status: boolean; message?: string }>(
      `${environment.endpointUrl}reconcile-admin-direct-je-payment`,
      { move_id: moveId, payment_id: paymentId },
    );
  }

  unreconcileDirectJePayment(
    moveId: number,
    paymentId: number,
  ): Observable<{ code?: number; status?: boolean; message?: string }> {
    return this.http.post<{ code?: number; status?: boolean; message?: string }>(
      `${environment.endpointUrl}unreconcile-admin-direct-je-payment`,
      { move_id: moveId, payment_id: paymentId },
    );
  }

  getAdminJournalEntryReconciliationList(
    moveId: number,
  ): Observable<GetAdminJournalEntryReconciliationListResponse> {
    return this.http.post<GetAdminJournalEntryReconciliationListResponse>(
      `${environment.endpointUrl}get-admin-journal-entry-reconciliation-list`,
      { move_id: moveId },
    );
  }

  reconcileAdminJournalEntry(
    payload: ReconcileAdminJournalEntryRequest,
  ): Observable<ReconcileAdminJournalEntryResponse> {
    return this.http.post<ReconcileAdminJournalEntryResponse>(
      `${environment.endpointUrl}reconcile-admin-journal-entry`,
      payload,
    );
  }

  unreconcileAdminJournalEntry(
    moveId: number,
    selection: { move_line_ids: number[] } | { partial_reconcile_ids: number[] },
  ): Observable<{ code?: number; status?: boolean; message?: string }> {
    return this.http.post<{ code?: number; status?: boolean; message?: string }>(
      `${environment.endpointUrl}unreconcile-admin-journal-entry`,
      { move_id: moveId, ...selection },
    );
  }

  unreconcileNetOff(moveId: number, journalEntryId: number): Observable<{ status: boolean; message?: string }> {
    return this.http.post<{ status: boolean; message?: string }>(
      `${environment.endpointUrl}unreconcile-admin-net-off`,
      { move_id: moveId, journal_entry_id: journalEntryId },
    );
  }

  confirmJournalEntry(moveId: number): Observable<{ status?: boolean; message?: string }> {
    return this.http.post<{ status?: boolean; message?: string }>(
      `${environment.endpointUrl}confirm-account-journal-entry`,
      { move_id: moveId },
    );
  }

  draftJournalEntry(moveId: number): Observable<{ status?: boolean; message?: string }> {
    return this.http.post<{ status?: boolean; message?: string }>(
      `${environment.endpointUrl}draft-account-journal-entry`,
      { move_id: moveId },
    );
  }

  deleteJournalEntry(moveId: number): Observable<{ status?: boolean; message?: string }> {
    return this.http.get<{ status?: boolean; message?: string }>(
      `${environment.endpointUrl}delete-account-journal-entry/${moveId}`,
    );
  }
}
