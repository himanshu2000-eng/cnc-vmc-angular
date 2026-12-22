import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { withPairedSearchFilter } from '../../../../core/utils/api-payload.util';
import { DropdownListResponse } from '../../../../core/models/common.model';
import {
  CreateStatePayload,
  CreateStateResponse,
  DeleteStateResponse,
  GetStateListPayload,
  GetStateListResponse,
  UpdateStatePayload,
  UpdateStateResponse,
} from './states.model';

@Injectable({ providedIn: 'root' })
export class StateService {
  private readonly http = inject(HttpClient);

  getStateList(data: GetStateListPayload): Observable<GetStateListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetStateListResponse>(
      `${environment.endpointUrl}get-industry-state-master-list`,
      sanitizedPayload,
    );
  }

  createState(data: CreateStatePayload): Observable<CreateStateResponse> {
    return this.http.post<CreateStateResponse>(
      `${environment.endpointUrl}create-industry-state-master`,
      data,
    );
  }

  updateState(data: UpdateStatePayload): Observable<UpdateStateResponse> {
    return this.http.post<UpdateStateResponse>(
      `${environment.endpointUrl}update-industry-state-master`,
      data,
    );
  }

  deleteState(stateId: number): Observable<DeleteStateResponse> {
    return this.http.get<DeleteStateResponse>(
      `${environment.endpointUrl}delete-industry-state-master/${stateId}`,
    );
  }

  getStateDropdown(): Observable<DropdownListResponse> {
    return this.http.get<DropdownListResponse>(`${environment.endpointUrl}get-state-dropdown`);
  }
}
