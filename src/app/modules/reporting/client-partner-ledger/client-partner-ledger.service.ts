import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ClientPartnerLedgerOverdueAdjustmentsResponse,
  ClientPartnerLedgerPayload,
  ClientPartnerLedgerPartnersResponse,
  ClientPartnerLedgerPreviewResponse,
  ClientPartnerLedgerReportPdfPayload,
  ClientPartnerLedgerResponse,
  ClientPartnersPayload,
} from './client-partner-ledger.model';
import { GetPreparedEmailResponse } from '../../master-data/pages/email-templates/email-templates.model';

@Injectable({
  providedIn: 'root',
})
export class ClientPartnerLedgerService {
  private readonly http = inject(HttpClient);

  getPartnerLedger(payload: ClientPartnerLedgerPayload): Observable<ClientPartnerLedgerResponse> {
    return this.http.post<ClientPartnerLedgerResponse>(
      `${environment.endpointUrl}get-partner-ledger`,
      payload,
    );
  }

  getPartnerOptions(payload: ClientPartnersPayload): Observable<ClientPartnerLedgerPartnersResponse> {
    return this.http.post<ClientPartnerLedgerPartnersResponse>(
      `${environment.endpointUrl}get-client-partners`,
      payload,
    );
  }

  previewTransaction(moveId: number): Observable<ClientPartnerLedgerPreviewResponse> {
    return this.http.post<ClientPartnerLedgerPreviewResponse>(
      `${environment.endpointUrl}preview-client-partner-ledger-transaction`,
      { move_id: moveId },
    );
  }

  downloadTransactionPdf(moveId: number): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}download-client-partner-ledger-transaction`,
      { move_id: moveId },
      { responseType: 'blob' },
    );
  }

  downloadPartnerLedgerReport(payload: ClientPartnerLedgerReportPdfPayload): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-partner-ledger-report`,
      payload,
      { responseType: 'blob' },
    );
  }

  downloadOverdueStatement(partnerId: number): Observable<HttpResponse<Blob>> {
    return this.http.post(
      `${environment.endpointUrl}download-client-overdue-statement`,
      { partner_id: partnerId },
      { observe: 'response', responseType: 'blob' },
    );
  }

  getOverdueStatementEmail(
    partnerId: number,
    industryId?: number | null,
  ): Observable<GetPreparedEmailResponse> {
    return this.http.post<GetPreparedEmailResponse>(
      `${environment.endpointUrl}get-client-overdue-statement-email`,
      { partner_id: partnerId, industry_id: industryId ?? null },
    );
  }

  getOverdueAdjustments(
    partnerId: number,
  ): Observable<ClientPartnerLedgerOverdueAdjustmentsResponse> {
    return this.http.post<ClientPartnerLedgerOverdueAdjustmentsResponse>(
      `${environment.endpointUrl}get-client-overdue-adjustments`,
      { partner_id: partnerId },
    );
  }
}
