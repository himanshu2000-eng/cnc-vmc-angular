import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ClientBranchItem {
  id: number;
  industry_id: number;
  name: string;
  code?: string | null;
  street?: string | null;
  state_id?: number | null;
  state_name?: string | null;
  city_id?: number | null;
  city_name?: string | null;
  phone?: string | null;
  email?: string | null;
  is_default?: boolean;
  active?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ClientBranchesService {
  private readonly http = inject(HttpClient);

  getBranches(): Observable<{ code: number; status: boolean; data?: ClientBranchItem[] }> {
    return this.http.post<{ code: number; status: boolean; data?: ClientBranchItem[] }>(
      `${environment.endpointUrl}get-client-branch-list`,
      { page: 1, limit: 100 },
    );
  }

  getStateDropdown(): Observable<{ code: number; status: boolean; data?: { id: number; name: string }[] }> {
    return this.http.get<{ code: number; status: boolean; data?: { id: number; name: string }[] }>(
      `${environment.endpointUrl}get-state-dropdown`,
    );
  }

  getCityDropdown(stateId?: number | null): Observable<{ code: number; status: boolean; data?: { id: number; name: string }[] }> {
    const query = stateId ? `?state_id=${stateId}` : '';
    return this.http.get<{ code: number; status: boolean; data?: { id: number; name: string }[] }>(
      `${environment.endpointUrl}get-city-dropdown${query}`,
    );
  }

  updateBranch(payload: {
    id: number;
    name?: string;
    code?: string | null;
    street?: string | null;
    state_id?: number | null;
    city_id?: number | null;
    phone?: string | null;
    email?: string | null;
    active?: boolean;
  }): Observable<{ code: number; status: boolean; message?: string }> {
    return this.http.post<{ code: number; status: boolean; message?: string }>(
      `${environment.endpointUrl}update-client-branch`,
      payload,
    );
  }
}
