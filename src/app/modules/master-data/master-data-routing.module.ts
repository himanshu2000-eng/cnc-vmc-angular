import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CountryComponent } from './pages/country/country.component';
import { StatesComponent } from './pages/states/states.component';
import { CityComponent } from './pages/city/city.component';
import { SystemProductsComponent } from './pages/system-products/system-products.component';
import { TaxComponent } from './pages/tax/tax.component';
import { AdminPaymentMethodsComponent } from './pages/payment-methods/payment-methods.component';
import { AdminPaymentTermsComponent } from './pages/payment-terms/payment-terms.component';
import { DataTemplateComponent } from './pages/data-template/data-template.component';
import { EmailTemplatesComponent } from './pages/email-templates/email-templates.component';

const routes: Routes = [
  { path: 'country', component: CountryComponent },
  { path: 'states', component: StatesComponent },
  { path: 'cities', component: CityComponent },
  { path: 'products', component: SystemProductsComponent },
  { path: 'taxes', component: TaxComponent },
  { path: 'payment-methods', component: AdminPaymentMethodsComponent },
  { path: 'payment-terms', component: AdminPaymentTermsComponent },
  { path: 'data-template', component: DataTemplateComponent },
  { path: 'data-template/:tab', component: DataTemplateComponent },
  { path: 'email-templates', component: EmailTemplatesComponent },
  { path: 'email-templates/:tab', component: EmailTemplatesComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MasterDataRoutingModule {}
