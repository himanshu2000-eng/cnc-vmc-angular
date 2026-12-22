import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedModule } from '../../shared/shared.module';
import { CustomerComponent } from './customer.component';
import { CustomerRoutingModule } from './customer.routing.module';
import { AddEditCustomerComponent } from './add-edit-customer/add-edit-customer.component';
import { AddUpdateInvoiceComponent } from './invoice/add-update-invoice/add-update-invoice.component';
import { InvoiceComponent } from './invoice/invoice.component';
import { InvoiceDetailsComponent } from './invoice/invoice-details/invoice-details.component';
import { MakePaymentComponent } from './invoice/make-payment/make-payment.component';
import { RegisterPaymentComponent } from './invoice/register-payment/register-payment.component';
import { ApplyInvoicePaymentComponent } from './payment/apply-invoice-payment/apply-invoice-payment.component';
import { CustomerDetailComponent } from './customer-detail/customer-detail.component';
import { PaymentComponent } from './payment/payment.component';
import { AddUpdatePaymentComponent } from './payment/add-update-payment/add-update-payment.component';
import { PaymentDetailComponent } from './payment/payment-detail/payment-detail.component';
import { SettleAdminInvoiceBillComponent } from './invoice/settle-admin-invoice-bill/settle-admin-invoice-bill.component';

@NgModule({
  declarations: [
    CustomerComponent,
    AddEditCustomerComponent,
    InvoiceComponent,
    AddUpdateInvoiceComponent,
    InvoiceDetailsComponent,
    MakePaymentComponent,
    RegisterPaymentComponent,
    PaymentComponent,
    AddUpdatePaymentComponent,
    PaymentDetailComponent,
    ApplyInvoicePaymentComponent,
    CustomerDetailComponent,
    SettleAdminInvoiceBillComponent,
  ],
  imports: [CommonModule, SharedModule, CustomerRoutingModule],
})
export class CustomerModule {}
