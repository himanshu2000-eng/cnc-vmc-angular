import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  GetReportSettingsResponse,
  UpdateReportSettingsPayload,
  UpdateReportSettingsResponse,
} from './report-configuration.model';

@Injectable({
  providedIn: 'root',
})
export class ReportConfigurationService {
  private readonly http = inject(HttpClient);

  getReportSettings(): Observable<GetReportSettingsResponse> {
    return this.http.get<GetReportSettingsResponse>(
      `${environment.endpointUrl}get-report-settings`
    );
  }

  updateReportSettings(payload: UpdateReportSettingsPayload): Observable<UpdateReportSettingsResponse> {
    return this.http.post<UpdateReportSettingsResponse>(
      `${environment.endpointUrl}update-report-settings`,
      payload
    );
  }
}
