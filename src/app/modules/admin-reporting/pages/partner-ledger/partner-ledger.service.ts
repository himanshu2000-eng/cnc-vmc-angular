import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  AdminPartnerLedgerPayload,
  AdminPartnerLedgerPartnersResponse,
  AdminPartnerLedgerPreviewResponse,
  AdminPartnerLedgerReportPdfPayload,
  AdminPartnerLedgerResponse,
} from './partner-ledger.model';

@Injectable({
  providedIn: 'root',
})
export class AdminPartnerLedgerService {
  private readonly http = inject(HttpClient);

  getAdminPartnerLedger(payload: AdminPartnerLedgerPayload): Observable<AdminPartnerLedgerResponse> {
    return this.http.post<AdminPartnerLedgerResponse>(
      `${environment.endpointUrl}get-admin-partner-ledger`,
      payload,
    );
  }

  getAdminPartnerOptions(): Observable<AdminPartnerLedgerPartnersResponse> {
    return this.http.get<AdminPartnerLedgerPartnersResponse>(
      `${environment.endpointUrl}get-admin-partners`,
    );
  }

  previewTransaction(moveId: number): Observable<AdminPartnerLedgerPreviewResponse> {
    return this.http.post<AdminPartnerLedgerPreviewResponse>(
      `${environment.endpointUrl}preview-admin-partner-ledger-transaction`,
      { move_id: moveId },
    );
  }

  downloadTransactionPdf(moveId: number): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}download-admin-partner-ledger-transaction`,
      { move_id: moveId },
      { responseType: 'blob' },
    );
  }

  downloadPartnerLedgerReport(payload: AdminPartnerLedgerReportPdfPayload): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-admin-partner-ledger-report`,
      payload,
      { responseType: 'blob' },
    );
  }
}
