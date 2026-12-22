import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  CreateInternalTransferRequest,
  CreateInternalTransferResponse,
  DeleteInternalTransferResponse,
  GetInternalTransferFormResponse,
  GetInternalTransferListRequest,
  GetInternalTransferListResponse,
  UpdateInternalTransferRequest,
  UpdateInternalTransferResponse,
} from './internal-transfers.model';

@Injectable({
  providedIn: 'root',
})
export class InternalTransfersService {
  private readonly http = inject(HttpClient);

  getInternalTransfers(payload: GetInternalTransferListRequest): Observable<GetInternalTransferListResponse> {
    return this.http.post<GetInternalTransferListResponse>(
      `${environment.endpointUrl}get-internal-transfer-list`,
      payload,
    );
  }

  getInternalTransferForm(recId: number): Observable<GetInternalTransferFormResponse> {
    return this.http.get<GetInternalTransferFormResponse>(
      `${environment.endpointUrl}get-internal-transfer-form/${recId}`,
    );
  }

  createInternalTransfer(payload: CreateInternalTransferRequest): Observable<CreateInternalTransferResponse> {
    return this.http.post<CreateInternalTransferResponse>(
      `${environment.endpointUrl}create-internal-transfer-move`,
      payload,
    );
  }

  updateInternalTransfer(payload: UpdateInternalTransferRequest): Observable<UpdateInternalTransferResponse> {
    return this.http.post<UpdateInternalTransferResponse>(
      `${environment.endpointUrl}update-internal-transfer-move`,
      payload,
    );
  }

  deleteInternalTransfer(recId: number): Observable<DeleteInternalTransferResponse> {
    return this.http.get<DeleteInternalTransferResponse>(
      `${environment.endpointUrl}delete-internal-transfer-move/${recId}`,
    );
  }

  confirmInternalTransfer(id: number): Observable<{ code?: number; status?: boolean; message?: string }> {
    return this.http.post<{ code?: number; status?: boolean; message?: string }>(
      `${environment.endpointUrl}confirm-client-account-move`,
      { id },
    );
  }

  resetInternalTransferToDraft(id: number): Observable<{ code?: number; status?: boolean; message?: string }> {
    return this.http.post<{ code?: number; status?: boolean; message?: string }>(
      `${environment.endpointUrl}reset-client-account-move-to-draft`,
      { id },
    );
  }
}
