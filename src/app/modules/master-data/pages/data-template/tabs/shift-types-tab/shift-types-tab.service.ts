import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../../../core/utils/api-payload.util';
import {
  ShiftTypeFormResponse,
  ShiftTypeListRequest,
  ShiftTypeListResponse,
  ShiftTypeMutationResponse,
} from '../../../../../configuration/shift-type/shift-type.model';

@Injectable()
export class DataTemplateShiftTypesService {
  private readonly http = inject(HttpClient);

  getFuelShiftTypesList(data: ShiftTypeListRequest): Observable<ShiftTypeListResponse> {
    return this.http.post<ShiftTypeListResponse>(
      `${environment.endpointUrl}get-fuel-shift-type-list-template`,
      withPairedSearchFilter(data, 'column', 'search_word'),
    );
  }

  getFuelShiftTypeForm(recordId: number): Observable<ShiftTypeFormResponse> {
    return this.http.get<ShiftTypeFormResponse>(
      `${environment.endpointUrl}get-fuel-shift-type-form-template/${recordId}`,
    );
  }

  createFuelShiftType(data: {
    name: string;
    start_time: string;
    end_time: string;
  }): Observable<ShiftTypeMutationResponse> {
    return this.http.post<ShiftTypeMutationResponse>(
      `${environment.endpointUrl}create-fuel-shift-type-template`,
      data,
    );
  }

  updateFuelShiftType(data: {
    id: number;
    name?: string;
    start_time?: string;
    end_time?: string;
  }): Observable<ShiftTypeMutationResponse> {
    return this.http.post<ShiftTypeMutationResponse>(
      `${environment.endpointUrl}update-fuel-shift-type-template`,
      data,
    );
  }

  deleteFuelShiftType(recId: number): Observable<ShiftTypeMutationResponse> {
    return this.http.get<ShiftTypeMutationResponse>(
      `${environment.endpointUrl}delete-fuel-shift-type-template/${recId}`,
    );
  }
}
