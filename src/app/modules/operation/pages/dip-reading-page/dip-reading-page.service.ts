import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  CreateDipMeasurementPayload,
  CreateDipMeasurementResponse,
  DeleteDipMeasurementResponse,
  GetDipMeasurementListPayload,
  GetDipMeasurementListResponse,
  ImportDipMeasurementPayload,
  ImportDipMeasurementResponse,
  UpdateDipMeasurementPayload,
  UpdateDipMeasurementResponse,
} from './dip-reading-page.model';
import { withPairedSearchFilter } from '../../../../core/utils/api-payload.util';

// Retained for Master Data Tank Detail Dip Chart compatibility
@Injectable()
export class DipMeasurementService {
  constructor(private readonly http: HttpClient) {}

  getDipMeasurementList(data: GetDipMeasurementListPayload): Observable<GetDipMeasurementListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetDipMeasurementListResponse>(
      `${environment.endpointUrl}get-dip-measurement-list`,
      sanitizedPayload,
    );
  }

  createDipMeasurement(data: CreateDipMeasurementPayload): Observable<CreateDipMeasurementResponse> {
    return this.http.post<CreateDipMeasurementResponse>(
      `${environment.endpointUrl}create-dip-measurement`,
      data,
    );
  }

  updateDipMeasurement(data: UpdateDipMeasurementPayload): Observable<UpdateDipMeasurementResponse> {
    return this.http.post<UpdateDipMeasurementResponse>(
      `${environment.endpointUrl}update-dip-measurement`,
      data,
    );
  }

  deleteDipMeasurement(dipId: number): Observable<DeleteDipMeasurementResponse> {
    return this.http.get<DeleteDipMeasurementResponse>(
      `${environment.endpointUrl}delete-dip-measurement/${dipId}`,
    );
  }

  importDipMeasurement(data: ImportDipMeasurementPayload): Observable<ImportDipMeasurementResponse> {
    return this.http.post<ImportDipMeasurementResponse>(
      `${environment.endpointUrl}import-dip-measurement`,
      data,
    );
  }
}
