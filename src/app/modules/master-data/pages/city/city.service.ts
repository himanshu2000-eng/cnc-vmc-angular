import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../core/utils/api-payload.util';
import {
  CreateCityPayload,
  CreateCityResponse,
  DeleteCityResponse,
  GetCityListPayload,
  GetCityListResponse,
  UpdateCityPayload,
  UpdateCityResponse,
} from './city.model';

@Injectable()
export class CityService {
  private readonly http = inject(HttpClient);

  getCityList(data: GetCityListPayload): Observable<GetCityListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetCityListResponse>(
      `${environment.endpointUrl}get-industry-city-master-list`,
      sanitizedPayload,
    );
  }

  createCity(data: CreateCityPayload): Observable<CreateCityResponse> {
    return this.http.post<CreateCityResponse>(
      `${environment.endpointUrl}create-industry-city-master`,
      data,
    );
  }

  updateCity(data: UpdateCityPayload): Observable<UpdateCityResponse> {
    return this.http.post<UpdateCityResponse>(
      `${environment.endpointUrl}update-industry-city-master`,
      data,
    );
  }

  deleteCity(cityId: number): Observable<DeleteCityResponse> {
    return this.http.get<DeleteCityResponse>(
      `${environment.endpointUrl}delete-industry-city-master/${cityId}`,
    );
  }
}
