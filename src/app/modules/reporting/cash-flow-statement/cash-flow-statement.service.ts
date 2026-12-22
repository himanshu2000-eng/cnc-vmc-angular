import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  GetClientCashFlowStatementAccountItemsRequest,
  GetClientCashFlowStatementAccountItemsResponse,
  GetClientCashFlowStatementRequest,
  GetClientCashFlowStatementResponse,
  PrintClientCashFlowStatementRequest,
} from './cash-flow-statement.model';

@Injectable({
  providedIn: 'root',
})
export class ClientCashFlowStatementService {
  private readonly http = inject(HttpClient);

  getCashFlowStatement(
    payload: GetClientCashFlowStatementRequest,
  ): Observable<GetClientCashFlowStatementResponse> {
    return this.http.post<GetClientCashFlowStatementResponse>(
      `${environment.endpointUrl}get-client-cash-flow-statement`,
      payload,
    );
  }

  getAccountDrilldownItems(
    payload: GetClientCashFlowStatementAccountItemsRequest,
  ): Observable<GetClientCashFlowStatementAccountItemsResponse> {
    return this.http.post<GetClientCashFlowStatementAccountItemsResponse>(
      `${environment.endpointUrl}get-client-cash-flow-statement-account-items`,
      payload,
    );
  }

  downloadCashFlowStatementPdf(
    payload: PrintClientCashFlowStatementRequest,
  ): Observable<Blob> {
    return this.http.post(
      `${environment.endpointUrl}print-client-cash-flow-statement-report`,
      payload,
      { responseType: 'blob' },
    );
  }
}
