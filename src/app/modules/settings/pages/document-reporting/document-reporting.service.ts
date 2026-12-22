import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  GetAdminReportingResponse,
  SaveAdminReportingRequest,
  SaveAdminReportingResponse,
} from './document-reporting.model';

@Injectable({
  providedIn: 'root',
})
export class AdminDocumentReportingService {
  private readonly http = inject(HttpClient);

  getAdminReporting(): Observable<GetAdminReportingResponse> {
    return this.http.get<GetAdminReportingResponse>(`${environment.endpointUrl}get-admin-reporting`);
  }

  saveAdminReporting(payload: SaveAdminReportingRequest): Observable<SaveAdminReportingResponse> {
    return this.http.post<SaveAdminReportingResponse>(
      `${environment.endpointUrl}save-admin-reporting`,
      payload,
    );
  }
}
