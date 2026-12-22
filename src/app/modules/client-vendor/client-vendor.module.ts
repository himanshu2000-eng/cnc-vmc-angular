import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { AddEditClientVendorComponent } from './add-edit-client-vendor/add-edit-client-vendor.component';
import { ClientVendorComponent } from './client-vendor.component';
import { ClientVendorDetailComponent } from './client-vendor-detail/client-vendor-detail.component';
import { ClientVendorRoutingModule } from './client-vendor-routing.module';
import { ClientBillsComponent } from './client-bills/client-bills.component';
import { AddUpdateClientBillComponent } from './client-bills/add-update-client-bill/add-update-client-bill.component';
import { ClientBillDetailsComponent } from './client-bills/client-bill-details/client-bill-details.component';
import { MakeClientBillPaymentComponent } from './client-bills/make-client-bill-payment/make-client-bill-payment.component';
import { SettleClientBillInvoiceComponent } from './client-bills/settle-client-bill-invoice/settle-client-bill-invoice.component';
import { RegisterClientBillPaymentComponent } from './client-bills/register-client-bill-payment/register-client-bill-payment.component';
import { ClientVendorPaymentComponent } from './client-vendor-payment/client-vendor-payment.component';
import { ClientVendorPaymentDetailComponent } from './client-vendor-payment/client-vendor-payment-detail/client-vendor-payment-detail.component';
import { ApplyClientVendorPaymentToBillComponent } from './client-vendor-payment/apply-client-vendor-payment-to-bill/apply-client-vendor-payment-to-bill.component';

@NgModule({
  declarations: [
    ClientVendorComponent,
    AddEditClientVendorComponent,
    ClientVendorDetailComponent,
    ClientBillsComponent,
    AddUpdateClientBillComponent,
    ClientBillDetailsComponent,
    MakeClientBillPaymentComponent,
    SettleClientBillInvoiceComponent,
    RegisterClientBillPaymentComponent,
    ClientVendorPaymentComponent,
    ClientVendorPaymentDetailComponent,
    ApplyClientVendorPaymentToBillComponent,
  ],
  imports: [CommonModule, SharedModule, ClientVendorRoutingModule],
})
export class ClientVendorModule {}
