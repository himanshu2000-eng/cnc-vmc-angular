import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { MasterDataRoutingModule } from './master-data-routing.module';
import { CountryComponent } from './pages/country/country.component';
import { AddEditCountryComponent } from './pages/country/add-edit-country/add-edit-country.component';
import { StatesComponent } from './pages/states/states.component';
import { AddEditStatesComponent } from './pages/states/add-edit-states/add-edit-states.component';
import { CityComponent } from './pages/city/city.component';
import { AddEditCityComponent } from './pages/city/add-edit-city/add-edit-city.component';
import { CountryService } from './pages/country/country.service';
import { StateService } from './pages/states/states.service';
import { CityService } from './pages/city/city.service';
import { SystemProductsComponent } from './pages/system-products/system-products.component';
import { AddEditSystemProductComponent } from './pages/system-products/add-edit-system-product/add-edit-system-product.component';
import { SystemProductsService } from './pages/system-products/system-products.service';
import { TaxComponent } from './pages/tax/tax.component';
import { AddEditAdminTaxComponent } from './pages/tax/add-edit-admin-tax/add-edit-admin-tax.component';
import { TaxService } from './pages/tax/tax.service';
import { AdminPaymentMethodsComponent } from './pages/payment-methods/payment-methods.component';
import { AddEditAdminPaymentMethodComponent } from './pages/payment-methods/add-edit-admin-payment-method/add-edit-admin-payment-method.component';
import { AdminPaymentMethodsService } from './pages/payment-methods/payment-methods.service';
import { AdminPaymentTermsComponent } from './pages/payment-terms/payment-terms.component';
import { AddEditAdminPaymentTermComponent } from './pages/payment-terms/add-edit-admin-payment-term/add-edit-admin-payment-term.component';
import { AdminPaymentTermsService } from './pages/payment-terms/payment-terms.service';

import { DataTemplateComponent } from './pages/data-template/data-template.component';
import { DataTemplateTaxTabComponent } from './pages/data-template/tabs/tax-tab/tax-tab.component';
import { DataTemplateFuelTabComponent } from './pages/data-template/tabs/fuel-tab/fuel-tab.component';
import { DataTemplateProductsTabComponent } from './pages/data-template/tabs/products-tab/products-tab.component';
import { DataTemplateShiftTypesTabComponent } from './pages/data-template/tabs/shift-types-tab/shift-types-tab.component';
import { DataTemplateRolesTabComponent } from './pages/data-template/tabs/roles-tab/roles-tab.component';
import { DataTemplatePaymentMethodsTabComponent } from './pages/data-template/tabs/payment-methods-tab/payment-methods-tab.component';
import { DataTemplatePaymentTermsTabComponent } from './pages/data-template/tabs/payment-terms-tab/payment-terms-tab.component';
import { DataTemplateChartOfAccountsTabComponent } from './pages/data-template/tabs/chart-of-accounts-tab/chart-of-accounts-tab.component';

import { AddEditTemplateTaxModalComponent } from './pages/data-template/tabs/tax-tab/add-edit-tax-modal/add-edit-tax-modal.component';
import { AddEditTemplateFuelModalComponent } from './pages/data-template/tabs/fuel-tab/add-edit-fuel-modal/add-edit-fuel-modal.component';
import { AddEditTemplateProductModalComponent } from './pages/data-template/tabs/products-tab/add-edit-product-modal/add-edit-product-modal.component';
import { AddEditTemplateShiftTypeModalComponent } from './pages/data-template/tabs/shift-types-tab/add-edit-shift-type-modal/add-edit-shift-type-modal.component';
import { AddEditTemplateRoleModalComponent } from './pages/data-template/tabs/roles-tab/add-edit-role-modal/add-edit-role-modal.component';
import { AddEditTemplatePaymentMethodModalComponent } from './pages/data-template/tabs/payment-methods-tab/add-edit-payment-method-modal/add-edit-payment-method-modal.component';
import { AddEditTemplatePaymentTermModalComponent } from './pages/data-template/tabs/payment-terms-tab/add-edit-payment-term-modal/add-edit-payment-term-modal.component';
import { AddEditTemplateChartOfAccountsModalComponent } from './pages/data-template/tabs/chart-of-accounts-tab/add-edit-chart-of-accounts-modal/add-edit-chart-of-accounts-modal.component';

import { DataTemplateTaxService } from './pages/data-template/tabs/tax-tab/tax-tab.service';
import { DataTemplateFuelService } from './pages/data-template/tabs/fuel-tab/fuel-tab.service';
import { DataTemplateProductsService } from './pages/data-template/tabs/products-tab/products-tab.service';
import { DataTemplateShiftTypesService } from './pages/data-template/tabs/shift-types-tab/shift-types-tab.service';
import { DataTemplateRolesService } from './pages/data-template/tabs/roles-tab/roles-tab.service';
import { DataTemplatePaymentMethodsService } from './pages/data-template/tabs/payment-methods-tab/payment-methods-tab.service';
import { DataTemplatePaymentTermsService } from './pages/data-template/tabs/payment-terms-tab/payment-terms-tab.service';
import { DataTemplateChartOfAccountsService } from './pages/data-template/tabs/chart-of-accounts-tab/chart-of-accounts-tab.service';
import { EmailTemplatesService } from './pages/email-templates/email-templates.service';

@NgModule({
  declarations: [
    CountryComponent,
    AddEditCountryComponent,
    StatesComponent,
    AddEditStatesComponent,
    CityComponent,
    AddEditCityComponent,
    SystemProductsComponent,
    AddEditSystemProductComponent,
    TaxComponent,
    AddEditAdminTaxComponent,
    AdminPaymentMethodsComponent,
    AddEditAdminPaymentMethodComponent,
    AdminPaymentTermsComponent,
    AddEditAdminPaymentTermComponent,
    DataTemplateComponent,
    DataTemplateTaxTabComponent,
    DataTemplateFuelTabComponent,
    DataTemplateProductsTabComponent,
    DataTemplateShiftTypesTabComponent,
    DataTemplateRolesTabComponent,
    DataTemplatePaymentMethodsTabComponent,
    DataTemplateChartOfAccountsTabComponent,
    DataTemplatePaymentTermsTabComponent,
    AddEditTemplateTaxModalComponent,
    AddEditTemplateFuelModalComponent,
    AddEditTemplateProductModalComponent,
    AddEditTemplateShiftTypeModalComponent,
    AddEditTemplateRoleModalComponent,
    AddEditTemplatePaymentMethodModalComponent,
    AddEditTemplateChartOfAccountsModalComponent,
    AddEditTemplatePaymentTermModalComponent,
  ],
  imports: [SharedModule, MasterDataRoutingModule],
  providers: [
    CountryService,
    StateService,
    CityService,
    SystemProductsService,
    TaxService,
    AdminPaymentMethodsService,
    AdminPaymentTermsService,
    DataTemplateTaxService,
    DataTemplateFuelService,
    DataTemplateProductsService,
    DataTemplateShiftTypesService,
    DataTemplateRolesService,
    DataTemplatePaymentMethodsService,
    DataTemplateChartOfAccountsService,
    DataTemplatePaymentTermsService,
    EmailTemplatesService,
  ],
})
export class MasterDataModule {}
