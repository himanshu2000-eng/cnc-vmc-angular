import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import {
  CreateTemplatePaymentTermPayload,
  GetTemplatePaymentTermListPayload,
  GetTemplatePaymentTermListResponse,
  TemplatePaymentTermMutationResponse,
  UpdateTemplatePaymentTermPayload,
} from './payment-terms-tab.model';

@Injectable()
export class DataTemplatePaymentTermsService {
  private readonly http = inject(HttpClient);

  getPaymentTermList(
    payload: GetTemplatePaymentTermListPayload,
  ): Observable<GetTemplatePaymentTermListResponse> {
    return this.http.post<GetTemplatePaymentTermListResponse>(
      `${environment.endpointUrl}get-payment-term-list-template`,
      payload,
    );
  }

  createPaymentTerm(
    payload: CreateTemplatePaymentTermPayload,
  ): Observable<TemplatePaymentTermMutationResponse> {
    return this.http.post<TemplatePaymentTermMutationResponse>(
      `${environment.endpointUrl}create-payment-term-template`,
      payload,
    );
  }

  updatePaymentTerm(
    payload: UpdateTemplatePaymentTermPayload,
  ): Observable<TemplatePaymentTermMutationResponse> {
    return this.http.post<TemplatePaymentTermMutationResponse>(
      `${environment.endpointUrl}update-payment-term-template`,
      payload,
    );
  }

  deletePaymentTerm(id: number): Observable<TemplatePaymentTermMutationResponse> {
    return this.http.get<TemplatePaymentTermMutationResponse>(
      `${environment.endpointUrl}delete-payment-term-template/${id}`,
    );
  }
}
