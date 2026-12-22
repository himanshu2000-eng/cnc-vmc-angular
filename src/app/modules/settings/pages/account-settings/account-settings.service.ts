import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  EditAdminAccountSettingsPayload,
  EditAdminAccountSettingsResponse,
  GetAdminAccountDropdownResponse,
  GetAdminAccountSettingsResponse,
} from './account-settings.model';

@Injectable({
  providedIn: 'root',
})
export class AdminAccountSettingsService {
  private readonly http = inject(HttpClient);

  getAccountSettings(): Observable<GetAdminAccountSettingsResponse> {
    return this.http.get<GetAdminAccountSettingsResponse>(
      `${environment.endpointUrl}get-account-settings`,
    );
  }

  updateAccountSettings(
    payload: EditAdminAccountSettingsPayload,
  ): Observable<EditAdminAccountSettingsResponse> {
    return this.http.post<EditAdminAccountSettingsResponse>(
      `${environment.endpointUrl}edit-account-settings`,
      payload,
    );
  }

  getAccountDropdown(): Observable<GetAdminAccountDropdownResponse> {
    return this.http.get<GetAdminAccountDropdownResponse>(
      `${environment.endpointUrl}get-account-account-dropdown`,
    );
  }
}
