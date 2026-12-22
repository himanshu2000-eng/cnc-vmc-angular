import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedModule } from '../../shared/shared.module';
import { ClientCustomerComponent } from './client-customer.component';
import { ClientCustomerRoutingModule } from './client-customer-routing.module';
import { AddEditClientCustomerComponent } from './add-edit-client-customer/add-edit-client-customer.component';
import { ClientCustomerDetailComponent } from './client-customer-detail/client-customer-detail.component';
import { ClientInvoicesComponent } from './client-invoices/client-invoices.component';
import { AddUpdateClientInvoiceComponent } from './client-invoices/add-update-client-invoice/add-update-client-invoice.component';
import { ClientInvoiceDetailsComponent } from './client-invoices/client-invoice-details/client-invoice-details.component';
import { MakeClientInvoicePaymentComponent } from './client-invoices/make-client-invoice-payment/make-client-invoice-payment.component';
import { SettleClientInvoiceBillComponent } from './client-invoices/settle-client-invoice-bill/settle-client-invoice-bill.component';
import { RegisterClientInvoicePaymentComponent } from './client-invoices/register-client-invoice-payment/register-client-invoice-payment.component';
import { ClientCustomerPaymentComponent } from './client-customer-payment/client-customer-payment.component';
import { ClientCustomerPaymentDetailComponent } from './client-customer-payment/client-customer-payment-detail/client-customer-payment-detail.component';
import { ApplyClientCustomerPaymentToInvoiceComponent } from './client-customer-payment/apply-client-customer-payment-to-invoice/apply-client-customer-payment-to-invoice.component';
import { SplitInvoiceDetailsComponent } from './client-invoices/split-invoice-details/split-invoice-details.component';
import { SplitByAmountModalComponent } from './client-invoices/split-by-amount-modal/split-by-amount-modal.component';
import { AddEditCustomerVehicleComponent } from './add-edit-customer-vehicle/add-edit-customer-vehicle.component';

@NgModule({
  declarations: [
    ClientCustomerComponent,
    AddEditClientCustomerComponent,
    ClientCustomerDetailComponent,
    AddEditCustomerVehicleComponent,
    ClientInvoicesComponent,
    AddUpdateClientInvoiceComponent,
    ClientInvoiceDetailsComponent,
    SplitInvoiceDetailsComponent,
    SplitByAmountModalComponent,
    MakeClientInvoicePaymentComponent,
    SettleClientInvoiceBillComponent,
    RegisterClientInvoicePaymentComponent,
    ClientCustomerPaymentComponent,
    ClientCustomerPaymentDetailComponent,
    ApplyClientCustomerPaymentToInvoiceComponent,
  ],
  imports: [CommonModule, SharedModule, ClientCustomerRoutingModule],
})
export class ClientCustomerModule {}
