import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import {
  CreateIndustryProductPayload,
  CreateIndustryProductResponse,
  DeleteIndustryProductResponse,
  GetIndustryProductFormResponse,
  GetIndustryProductListPayload,
  GetIndustryProductListResponse,
  UpdateIndustryProductPayload,
  UpdateIndustryProductResponse,
} from '../../../../../products/pages/products-page/products-page.model';
import { withPairedSearchFilter } from '../../../../../../core/utils/api-payload.util';
import { GetTaxDropdownListResponse } from '../../../tax/tax.model';
import {
  ClientTaxDropdownTemplateType,
  GetClientTaxDropdownListTemplatePayload,
} from '../../data-template.model';

@Injectable()
export class DataTemplateProductsService {
  private readonly http = inject(HttpClient);

  getIndustryProductList(data: GetIndustryProductListPayload): Observable<GetIndustryProductListResponse> {
    const sanitizedPayload = withPairedSearchFilter(data, 'column', 'search_word');
    return this.http.post<GetIndustryProductListResponse>(
      `${environment.endpointUrl}get-industry-product-list-template`,
      sanitizedPayload,
    );
  }

  getIndustryProductForm(id: number): Observable<GetIndustryProductFormResponse> {
    return this.http.post<GetIndustryProductFormResponse>(
      `${environment.endpointUrl}get-industry-product-form-template`,
      { id },
    );
  }

  createIndustryProduct(data: CreateIndustryProductPayload): Observable<CreateIndustryProductResponse> {
    return this.http.post<CreateIndustryProductResponse>(
      `${environment.endpointUrl}create-industry-product-template`,
      data,
    );
  }

  updateIndustryProduct(data: UpdateIndustryProductPayload): Observable<UpdateIndustryProductResponse> {
    return this.http.post<UpdateIndustryProductResponse>(
      `${environment.endpointUrl}update-industry-product-template`,
      data,
    );
  }

  deleteIndustryProduct(recId: number): Observable<DeleteIndustryProductResponse> {
    return this.http.get<DeleteIndustryProductResponse>(
      `${environment.endpointUrl}delete-industry-product-template/${recId}`,
    );
  }

  getClientTaxDropdownListTemplate(
    type: ClientTaxDropdownTemplateType,
  ): Observable<GetTaxDropdownListResponse> {
    const payload: GetClientTaxDropdownListTemplatePayload = { type };
    return this.http.post<GetTaxDropdownListResponse>(
      `${environment.endpointUrl}get-client-tax-dropdown-list-template`,
      payload,
    );
  }
}
