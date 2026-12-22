import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { SharedModule } from '../../../shared/shared.module';
import { InitialDataTemplateModalComponent } from './initial-data-template-modal.component';
import { AddEditInitialFuelModalComponent } from './tabs/fuel-tab/add-edit-fuel-modal/add-edit-initial-fuel-modal.component';
import { InitialFuelTabComponent } from './tabs/fuel-tab/initial-fuel-tab.component';
import { AddEditInitialPaymentTypeModalComponent } from './tabs/payment-types-tab/add-edit-payment-type-modal/add-edit-initial-payment-type-modal.component';
import { InitialPaymentTypesTabComponent } from './tabs/payment-types-tab/initial-payment-types-tab.component';
import { AddEditInitialProductModalComponent } from './tabs/products-tab/add-edit-product-modal/add-edit-initial-product-modal.component';
import { InitialProductsTabComponent } from './tabs/products-tab/initial-products-tab.component';
import { AddEditInitialRoleComponent } from './tabs/roles-tab/add-edit-role/add-edit-initial-role.component';
import { InitialRolesTabComponent } from './tabs/roles-tab/initial-roles-tab.component';
import { AddEditInitialShiftTypeModalComponent } from './tabs/shift-types-tab/add-edit-shift-type-modal/add-edit-initial-shift-type-modal.component';
import { InitialShiftTypesTabComponent } from './tabs/shift-types-tab/initial-shift-types-tab.component';
import { AddEditInitialChartOfAccountsModalComponent } from './tabs/chart-of-accounts-tab/add-edit-chart-of-accounts-modal/add-edit-initial-chart-of-accounts-modal.component';
import { InitialChartOfAccountsTabComponent } from './tabs/chart-of-accounts-tab/initial-chart-of-accounts-tab.component';
import { AddEditInitialPaymentTermModalComponent } from './tabs/payment-terms-tab/add-edit-payment-term-modal/add-edit-initial-payment-term-modal.component';
import { InitialPaymentTermsTabComponent } from './tabs/payment-terms-tab/initial-payment-terms-tab.component';
import { AddEditInitialTaxModalComponent } from './tabs/tax-tab/add-edit-tax-modal/add-edit-initial-tax-modal.component';
import { InitialTaxTabComponent } from './tabs/tax-tab/initial-tax-tab.component';

@NgModule({
  declarations: [
    InitialDataTemplateModalComponent,
    InitialTaxTabComponent,
    AddEditInitialTaxModalComponent,
    InitialFuelTabComponent,
    AddEditInitialFuelModalComponent,
    InitialProductsTabComponent,
    AddEditInitialProductModalComponent,
    InitialShiftTypesTabComponent,
    AddEditInitialShiftTypeModalComponent,
    InitialRolesTabComponent,
    AddEditInitialRoleComponent,
    InitialPaymentTypesTabComponent,
    AddEditInitialPaymentTypeModalComponent,
    InitialChartOfAccountsTabComponent,
    AddEditInitialChartOfAccountsModalComponent,
    InitialPaymentTermsTabComponent,
    AddEditInitialPaymentTermModalComponent,
  ],
  imports: [CommonModule, SharedModule],
  exports: [InitialDataTemplateModalComponent],
})
export class InitialDataTemplateModule {}
