import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CustomerComponent } from './customer.component';
import { PaymentComponent } from './payment/payment.component';
import { PaymentDetailComponent } from './payment/payment-detail/payment-detail.component';
import { InvoiceComponent } from './invoice/invoice.component';
import { InvoiceDetailsComponent } from './invoice/invoice-details/invoice-details.component';
import { CustomerDetailComponent } from './customer-detail/customer-detail.component';

const routes: Routes = [
    { path: '', component: CustomerComponent },
    { path: 'customers', component: CustomerComponent },
    { path: 'customers/details/:id', component: CustomerDetailComponent },
    { path: 'invoices', component: InvoiceComponent },
    { path: 'invoices/details/:id', component: InvoiceDetailsComponent },
    { path: 'payments', component: PaymentComponent },
    { path: 'payments/details/:id', component: PaymentDetailComponent },
];

@NgModule({
    imports: [RouterModule.forChild(routes)],
    exports: [RouterModule],
})
export class CustomerRoutingModule { }
