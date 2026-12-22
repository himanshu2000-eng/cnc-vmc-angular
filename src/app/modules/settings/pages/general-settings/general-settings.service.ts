import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  GetGeneralSettingsResponse,
  GetMailServerSettingsResponse,
  UpdateSettingsFormPayload,
  UpdateSettingsFormResponse,
} from './general-settings.model';

@Injectable()
export class SettingsService {
  private readonly http = inject(HttpClient);

  // --- General Settings ---

  getGeneralSettings(settingId?: number | null): Observable<GetGeneralSettingsResponse> {
    const endpoint = settingId ? `get-general-settings?setting_id=${settingId}` : 'get-general-settings';
    return this.http.get<GetGeneralSettingsResponse>(`${environment.endpointUrl}${endpoint}`);
  }

  // --- Mail Server Settings ---

  getMailServerSettings(settingId?: number | null): Observable<GetMailServerSettingsResponse> {
    const endpoint = settingId ? `get-mail-server-settings?setting_id=${settingId}` : 'get-mail-server-settings';
    return this.http.get<GetMailServerSettingsResponse>(`${environment.endpointUrl}${endpoint}`);
  }

  updateSettingsForm(data: UpdateSettingsFormPayload): Observable<UpdateSettingsFormResponse> {
    return this.http.post<UpdateSettingsFormResponse>(`${environment.endpointUrl}update-settings-form`, data);
  }
}
