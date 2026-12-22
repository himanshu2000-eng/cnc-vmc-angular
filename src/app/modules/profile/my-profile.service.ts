import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  GetClientIndustryDataResponse,
  GetIndustryReportingResponse,
  GetMyProfileResponse,
  SaveClientIndustryDataRequest,
  SaveClientIndustryDataResponse,
  SaveIndustryReportingRequest,
  SaveIndustryReportingResponse,
  UpdateMyProfileRequest,
  UpdateMyProfileResponse,
} from './my-profile.model';

@Injectable({ providedIn: 'root' })
export class MyProfileService {
  private readonly http = inject(HttpClient);

  getMyProfile(): Observable<GetMyProfileResponse> {
    return this.http.get<GetMyProfileResponse>(`${environment.endpointUrl}get-my-profile`);
  }

  updateMyProfile(payload: UpdateMyProfileRequest): Observable<UpdateMyProfileResponse> {
    return this.http.post<UpdateMyProfileResponse>(`${environment.endpointUrl}update-my-profile`, payload);
  }

  getIndustryReporting(industryId: number): Observable<GetIndustryReportingResponse> {
    return this.http.post<GetIndustryReportingResponse>(
      `${environment.endpointUrl}get-client-industry-reporting`,
      { industry_id: industryId }
    );
  }

  saveIndustryReporting(payload: SaveIndustryReportingRequest): Observable<SaveIndustryReportingResponse> {
    return this.http.post<SaveIndustryReportingResponse>(
      `${environment.endpointUrl}save-client-industry-reporting`,
      payload
    );
  }

  getClientIndustryData(industryId: number): Observable<GetClientIndustryDataResponse> {
    return this.http.post<GetClientIndustryDataResponse>(
      `${environment.endpointUrl}get-client-industry-data`,
      { industry_id: industryId }
    );
  }

  saveClientIndustryData(payload: SaveClientIndustryDataRequest): Observable<SaveClientIndustryDataResponse> {
    return this.http.post<SaveClientIndustryDataResponse>(
      `${environment.endpointUrl}save-client-industry-data`,
      payload
    );
  }
}
