import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { GetClientAccountDropdownResponse } from '../../configuration/account-configuration/account-configuration.model';
import {
  VatLedgerSummaryPayload,
  VatLedgerSummaryResponse,
  UnifiedVatLedgerListPayload,
  UnifiedVatLedgerListResponse,
  CreateVatStatementPayload,
  CreateVatStatementResponse,
  VatStatementFormResponse,
  VatStatementListPayload,
  VatStatementListResponse,
  VatStatementActionPayload,
  PayVatStatementPayload,
  CreateVatRefundPayload,
  CreateVatAdjustmentPayload,
  VatStatementActionResponse,
  GetTaxClosingEntryFormResponse,
} from './vat-report.model';

@Injectable({
  providedIn: 'root',
})
export class VatReportService {
  private readonly http = inject(HttpClient);
  protected readonly reportType: string = 'vat';

  getVatLedgerSummary(payload: VatLedgerSummaryPayload = {}): Observable<VatLedgerSummaryResponse> {
    return this.http.post<VatLedgerSummaryResponse>(
      `${environment.endpointUrl}get-report-summary`,
      { ...payload, report_type: this.reportType },
    );
  }

  getVatLedgerEntriesList(payload: UnifiedVatLedgerListPayload): Observable<UnifiedVatLedgerListResponse> {
    return this.http.post<UnifiedVatLedgerListResponse>(
      `${environment.endpointUrl}get-report-entries`,
      { ...payload, report_type: this.reportType },
    );
  }

  createVatStatement(payload: CreateVatStatementPayload): Observable<CreateVatStatementResponse> {
    return this.http.post<CreateVatStatementResponse>(
      `${environment.endpointUrl}create-report-statement`,
      { ...payload, report_type: this.reportType },
    );
  }

  getVatStatementForm(id: number | string): Observable<VatStatementFormResponse> {
    return this.http.post<VatStatementFormResponse>(
      `${environment.endpointUrl}get-report-form`,
      { statement_id: id },
    );
  }

  getVatStatementList(payload: VatStatementListPayload): Observable<VatStatementListResponse> {
    return this.http.post<VatStatementListResponse>(
      `${environment.endpointUrl}get-statement-list`,
      { ...payload, report_type: this.reportType },
    );
  }

  markInReviewVatStatement(payload: VatStatementActionPayload): Observable<VatStatementActionResponse> {
    return this.http.post<VatStatementActionResponse>(
      `${environment.endpointUrl}mark-in-review-tax-statement`,
      payload,
    );
  }

  validateVatStatement(payload: VatStatementActionPayload): Observable<VatStatementActionResponse> {
    return this.http.post<VatStatementActionResponse>(
      `${environment.endpointUrl}validate-tax-statement`,
      payload,
    );
  }

  submitVatStatement(payload: VatStatementActionPayload): Observable<VatStatementActionResponse> {
    return this.http.post<VatStatementActionResponse>(
      `${environment.endpointUrl}submit-tax-statement`,
      payload,
    );
  }

  resetVatStatementToDraft(payload: VatStatementActionPayload): Observable<VatStatementActionResponse> {
    return this.http.post<VatStatementActionResponse>(
      `${environment.endpointUrl}reset-tax-statement-to-draft`,
      payload,
    );
  }

  payVatStatement(payload: PayVatStatementPayload): Observable<VatStatementActionResponse> {
    return this.http.post<VatStatementActionResponse>(
      `${environment.endpointUrl}pay-tax-statement`,
      payload,
    );
  }

  createVatRefund(payload: CreateVatRefundPayload): Observable<VatStatementActionResponse> {
    return this.http.post<VatStatementActionResponse>(
      `${environment.endpointUrl}create-vat-refund`,
      { ...payload, report_type: this.reportType },
    );
  }

  createVatAdjustment(payload: CreateVatAdjustmentPayload): Observable<VatStatementActionResponse> {
    return this.http.post<VatStatementActionResponse>(
      `${environment.endpointUrl}create-tax-adjustment`,
      payload,
    );
  }

  getAccountDropdown(): Observable<GetClientAccountDropdownResponse> {
    return this.http.get<GetClientAccountDropdownResponse>(
      `${environment.endpointUrl}get-client-account-account-dropdown`,
    );
  }

  getTaxRefundList(payload: { statement_id?: number | null; page?: number; limit?: number; search_word?: string }): Observable<any> {
    return this.http.post<any>(
      `${environment.endpointUrl}get-tax-refund-list`,
      payload,
    );
  }

  getTaxRefundForm(moveId: number | string): Observable<any> {
    return this.http.post<any>(
      `${environment.endpointUrl}get-tax-refund-form`,
      { move_id: Number(moveId), id: Number(moveId) },
    );
  }

  getClosingEntryForm(closingMoveId: number | string): Observable<GetTaxClosingEntryFormResponse> {
    return this.http.post<GetTaxClosingEntryFormResponse>(
      `${environment.endpointUrl}get-closing-entry-form`,
      { closing_move_id: Number(closingMoveId), id: Number(closingMoveId) },
    );
  }

  confirmClosingEntry(moveId: number): Observable<any> {
    return this.http.post<any>(
      `${environment.endpointUrl}confirm-client-account-move`,
      { id: moveId },
    );
  }

  resetClosingEntryToDraft(moveId: number): Observable<any> {
    return this.http.post<any>(
      `${environment.endpointUrl}reset-client-account-move-to-draft`,
      { id: moveId },
    );
  }
}
