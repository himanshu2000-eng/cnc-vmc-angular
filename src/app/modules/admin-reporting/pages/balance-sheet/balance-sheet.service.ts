import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  GetAdminBalanceSheetAccountItemsRequest,
  GetAdminBalanceSheetAccountItemsResponse,
  GetAdminBalanceSheetRequest,
  GetAdminBalanceSheetResponse,
  PrintAdminBalanceSheetRequest,
} from './balance-sheet.model';

export type BalanceSheetPanelMode = 'admin' | 'client';

@Injectable({
  providedIn: 'root',
})
export class AdminBalanceSheetService {
  private readonly http = inject(HttpClient);

  getBalanceSheet(
    payload: GetAdminBalanceSheetRequest,
    panel: BalanceSheetPanelMode = 'admin',
  ): Observable<GetAdminBalanceSheetResponse> {
    const endpoint = panel === 'client' ? 'get-client-balance-sheet' : 'get-admin-balance-sheet';
    return this.http.post<GetAdminBalanceSheetResponse>(
      `${environment.endpointUrl}${endpoint}`,
      payload,
    );
  }

  getAccountDrilldownItems(
    payload: GetAdminBalanceSheetAccountItemsRequest,
    panel: BalanceSheetPanelMode = 'admin',
  ): Observable<GetAdminBalanceSheetAccountItemsResponse> {
    const endpoint =
      panel === 'client'
        ? 'get-client-balance-sheet-account-items'
        : 'get-admin-balance-sheet-account-items';
    return this.http.post<GetAdminBalanceSheetAccountItemsResponse>(
      `${environment.endpointUrl}${endpoint}`,
      payload,
    );
  }

  downloadBalanceSheetPdf(
    payload: PrintAdminBalanceSheetRequest,
    panel: BalanceSheetPanelMode = 'admin',
  ): Observable<Blob> {
    const endpoint =
      panel === 'client'
        ? 'print-client-balance-sheet-report'
        : 'print-admin-balance-sheet-report';
    return this.http.post(
      `${environment.endpointUrl}${endpoint}`,
      payload,
      { responseType: 'blob' },
    );
  }
}
