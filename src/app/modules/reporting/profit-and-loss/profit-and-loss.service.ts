import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  GetClientProfitAndLossAccountItemsRequest,
  GetClientProfitAndLossAccountItemsResponse,
  GetClientProfitAndLossRequest,
  GetClientProfitAndLossResponse,
  PrintClientProfitAndLossRequest,
} from './profit-and-loss.model';

export type ProfitAndLossPanelMode = 'admin' | 'client';

@Injectable({
  providedIn: 'root',
})
export class ClientProfitAndLossService {
  private readonly http = inject(HttpClient);

  getProfitAndLoss(
    payload: GetClientProfitAndLossRequest,
    panel: ProfitAndLossPanelMode = 'client',
  ): Observable<GetClientProfitAndLossResponse> {
    const endpoint = panel === 'admin' ? 'get-admin-profit-and-loss' : 'get-client-profit-and-loss';
    return this.http.post<GetClientProfitAndLossResponse>(
      `${environment.endpointUrl}${endpoint}`,
      payload,
    );
  }

  getAccountDrilldownItems(
    payload: GetClientProfitAndLossAccountItemsRequest,
    panel: ProfitAndLossPanelMode = 'client',
  ): Observable<GetClientProfitAndLossAccountItemsResponse> {
    const endpoint =
      panel === 'admin'
        ? 'get-admin-profit-and-loss-account-items'
        : 'get-client-profit-and-loss-account-items';
    return this.http.post<GetClientProfitAndLossAccountItemsResponse>(
      `${environment.endpointUrl}${endpoint}`,
      payload,
    );
  }

  downloadProfitAndLossPdf(
    payload: PrintClientProfitAndLossRequest,
    panel: ProfitAndLossPanelMode = 'client',
  ): Observable<Blob> {
    const endpoint =
      panel === 'admin'
        ? 'print-admin-profit-and-loss-report'
        : 'print-client-profit-and-loss-report';
    return this.http.post(
      `${environment.endpointUrl}${endpoint}`,
      payload,
      { responseType: 'blob' },
    );
  }
}
