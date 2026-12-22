import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../core/utils/api-payload.util';
import { DropdownListResponse } from '../../../../core/models/common.model';
import {
  CreateCountryPayload,
  CreateCountryResponse,
  DeleteCountryResponse,
  GetCountryListPayload,
  GetCountryListResponse,
  UpdateCountryPayload,
  UpdateCountryResponse,
} from './country.model';

@Injectable()
export class CountryService {
  private readonly http = inject(HttpClient);

  getCountryList(data: GetCountryListPayload): Observable<GetCountryListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetCountryListResponse>(
      `${environment.endpointUrl}get-country-master-list`,
      sanitizedPayload,
    );
  }

  createCountry(data: CreateCountryPayload): Observable<CreateCountryResponse> {
    return this.http.post<CreateCountryResponse>(
      `${environment.endpointUrl}create-country-master`,
      data,
    );
  }

  updateCountry(data: UpdateCountryPayload): Observable<UpdateCountryResponse> {
    return this.http.post<UpdateCountryResponse>(
      `${environment.endpointUrl}update-country-master`,
      data,
    );
  }

  deleteCountry(countryId: number): Observable<DeleteCountryResponse> {
    return this.http.get<DeleteCountryResponse>(
      `${environment.endpointUrl}delete-country-master/${countryId}`,
    );
  }

  getCountryDropdown(): Observable<DropdownListResponse> {
    return this.http.get<DropdownListResponse>(`${environment.endpointUrl}get-country-dropdown`);
  }
}
