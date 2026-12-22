import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  GeneralLedgerExportFormat,
  GeneralLedgerExportRequest,
  GeneralLedgerReportFilters,
  GeneralLedgerResponse,
  GeneralLedgerTransactionsRequest,
  GeneralLedgerTransactionsResponse,
} from './general-ledger.model';

@Injectable({
  providedIn: 'root',
})
export class GeneralLedgerService {
  private readonly http = inject(HttpClient);

  getGeneralLedger(filters: GeneralLedgerReportFilters): Observable<GeneralLedgerResponse> {
    return this.http.post<GeneralLedgerResponse>(
      `${environment.endpointUrl}reports/general-ledger`,
      filters,
    );
  }

  getAccountTransactions(
    payload: GeneralLedgerTransactionsRequest,
  ): Observable<GeneralLedgerTransactionsResponse> {
    return this.http.post<GeneralLedgerTransactionsResponse>(
      `${environment.endpointUrl}reports/general-ledger/transactions`,
      payload,
    );
  }

  exportGeneralLedger(
    filters: GeneralLedgerReportFilters,
    format: GeneralLedgerExportFormat,
    accountId?: number,
  ): Observable<Blob> {
    const payload: GeneralLedgerExportRequest = { ...filters, format };
    if (typeof accountId === 'number' && Number.isFinite(accountId)) {
      payload.account_id = accountId;
    }
    return this.http.post(`${environment.endpointUrl}reports/general-ledger/export`, payload, {
      responseType: 'blob',
    });
  }

  /** Saves an exported report blob using the browser download flow. */
  downloadBlob(blob: Blob, filename: string): void {
    if (!blob || blob.size === 0) {
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
