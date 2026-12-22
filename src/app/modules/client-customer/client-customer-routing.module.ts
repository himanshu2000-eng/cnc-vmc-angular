import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientCustomerComponent } from './client-customer.component';
import { ClientCustomerDetailComponent } from './client-customer-detail/client-customer-detail.component';
import { ClientInvoicesComponent } from './client-invoices/client-invoices.component';
import { ClientInvoiceDetailsComponent } from './client-invoices/client-invoice-details/client-invoice-details.component';
import { SplitInvoiceDetailsComponent } from './client-invoices/split-invoice-details/split-invoice-details.component';
import { ClientCustomerPaymentComponent } from './client-customer-payment/client-customer-payment.component';
import { ClientCustomerPaymentDetailComponent } from './client-customer-payment/client-customer-payment-detail/client-customer-payment-detail.component';

const routes: Routes = [
  { path: '', redirectTo: 'customers', pathMatch: 'full' },
  { path: 'customers', component: ClientCustomerComponent },
  { path: 'customers/details/:id', component: ClientCustomerDetailComponent },
  { path: 'invoices', component: ClientInvoicesComponent },
  { path: 'invoices/split/:id', component: SplitInvoiceDetailsComponent },
  { path: 'invoices/details/:id', component: ClientInvoiceDetailsComponent },
  { path: 'payments', component: ClientCustomerPaymentComponent },
  { path: 'payments/details/:id', component: ClientCustomerPaymentDetailComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ClientCustomerRoutingModule {}
