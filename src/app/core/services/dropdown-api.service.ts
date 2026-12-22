import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ColorFuelTypeDropdownListResponse,
  DropdownListResponse,
} from '../models/common.model';

/**
 * DropdownApiService
 * Central service containing shared/common dropdown API endpoints reused across multiple modules.
 */
@Injectable({
  providedIn: 'root',
})
export class DropdownApiService {
  private readonly http = inject(HttpClient);

  /**
   * GET /get-color-fuel-type-dropdown
   * Common dropdown for fuel types with assigned hex colors.
   */
  getColorFuelTypeDropdown(): Observable<ColorFuelTypeDropdownListResponse> {
    return this.http.get<ColorFuelTypeDropdownListResponse>(
      `${environment.endpointUrl}get-color-fuel-type-dropdown`,
    );
  }

  /**
   * GET /get-fuel-company-dropdown
   * Common dropdown for registered fuel companies.
   */
  getFuelCompanyDropdown(): Observable<DropdownListResponse> {
    return this.http.get<DropdownListResponse>(
      `${environment.endpointUrl}get-fuel-company-dropdown`,
    );
  }
}
