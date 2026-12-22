import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PaymentTypeComponent } from './payment-type.component/payment-type.component';
import { ClientTaxComponent } from './client-tax/client-tax.component';
import { ReportConfigurationComponent } from './report-configuration/report-configuration.component';
import { AccountConfigurationComponent } from './account-configuration/account-configuration.component';
import { PaymentTypeDetailComponent } from './payment-type.component/payment-type-detail/payment-type-detail.component';
import { PaymentTermComponent } from './payment-term/payment-term.component';

const routes: Routes = [
  { path: '', redirectTo: 'payment-methods', pathMatch: 'full' },
  { path: 'payment-methods/details/:id', component: PaymentTypeDetailComponent },
  { path: 'payment-methods', component: PaymentTypeComponent },
  { path: 'client-taxes', component: ClientTaxComponent },
  { path: 'report', component: ReportConfigurationComponent },
  { path: 'accounts', component: AccountConfigurationComponent },
  { path: 'payment-terms', component: PaymentTermComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConfigurationRoutingModule {}
