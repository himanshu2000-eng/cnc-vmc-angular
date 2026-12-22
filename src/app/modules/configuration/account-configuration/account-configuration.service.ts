import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  EditClientAccountSettingsPayload,
  EditClientAccountSettingsResponse,
  GetClientAccountDropdownResponse,
  GetClientAccountSettingsResponse,
} from './account-configuration.model';

@Injectable({
  providedIn: 'root',
})
export class AccountConfigurationService {
  private readonly http = inject(HttpClient);

  getAccountSettings(): Observable<GetClientAccountSettingsResponse> {
    return this.http.get<GetClientAccountSettingsResponse>(
      `${environment.endpointUrl}get-client-account-settings`,
    );
  }

  updateAccountSettings(
    payload: EditClientAccountSettingsPayload,
  ): Observable<EditClientAccountSettingsResponse> {
    return this.http.post<EditClientAccountSettingsResponse>(
      `${environment.endpointUrl}edit-client-account-settings`,
      payload,
    );
  }

  getAccountDropdown(): Observable<GetClientAccountDropdownResponse> {
    return this.http.get<GetClientAccountDropdownResponse>(
      `${environment.endpointUrl}get-client-account-account-dropdown`,
    );
  }
}
