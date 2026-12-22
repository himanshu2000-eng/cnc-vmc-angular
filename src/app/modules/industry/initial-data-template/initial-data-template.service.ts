import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { GetClientUserRoleFormResponse } from '../../../modules/client-roles/client-roles.model';
import { GetClientTaxTypeDropdownResponse } from '../../../modules/configuration/client-tax/client-tax.model';
import { GetPaymentTypeMasterDropdownResponse } from '../../master-data/pages/payment-methods/payment-methods.model';
import { GetTemplateAccountTypeDropdownResponse } from '../../master-data/pages/data-template/tabs/chart-of-accounts-tab/chart-of-accounts-tab.model';
import { GetFuelUnitDropdownResponse } from '../../products/pages/products-page/products-page.model';
import { InitialDataTemplateData, InitialDataTemplateResponse } from './initial-data-template.model';

@Injectable({
  providedIn: 'root',
})
export class InitialDataTemplateService {
  private readonly http = inject(HttpClient);

  getInitialDataTemplate(id: number | string): Observable<InitialDataTemplateResponse> {
    return this.http.get<InitialDataTemplateResponse>(`${environment.endpointUrl}get-initial-data-template/${id}`);
  }

  saveInitialDataTemplate(
    industryId: number,
    template: InitialDataTemplateData,
  ): Observable<InitialDataTemplateResponse> {
    const { payment_terms, ...rest } = template;
    return this.http.post<InitialDataTemplateResponse>(
      `${environment.endpointUrl}save-initial-template-data`,
      {
        industry_id: industryId,
        ...rest,
        chart_of_accounts: (template.chart_of_accounts || []).map(
          ({ is_default_account_in_use, ...account }) => account,
        ),
        payment_terms: payment_terms || [],
      },
    );
  }

  getTaxTypeDropdown(): Observable<GetClientTaxTypeDropdownResponse> {
    return this.http.get<GetClientTaxTypeDropdownResponse>(`${environment.endpointUrl}get-tax-type-dropdown`);
  }

  getAccountTypeDropdown(): Observable<GetTemplateAccountTypeDropdownResponse> {
    return this.http.get<GetTemplateAccountTypeDropdownResponse>(
      `${environment.endpointUrl}get-account-type-dropdown`,
    );
  }

  getPaymentTypeMasterDropdown(): Observable<GetPaymentTypeMasterDropdownResponse> {
    return this.http.get<GetPaymentTypeMasterDropdownResponse>(
      `${environment.endpointUrl}get-payment-type-master-dropdown`,
    );
  }

  getUnitDropdownTemplate(): Observable<GetFuelUnitDropdownResponse> {
    return this.http.get<GetFuelUnitDropdownResponse>(`${environment.endpointUrl}get-unit-dropdown-template`);
  }

  getRolePermissionForm(): Observable<GetClientUserRoleFormResponse> {
    return this.http.post<GetClientUserRoleFormResponse>(
      `${environment.endpointUrl}get-client-user-role-form-template`,
      { id: null },
    );
  }
}
