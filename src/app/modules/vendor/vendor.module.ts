import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { CityService } from '../master-data/pages/city/city.service';
import { UsersService } from '../users/pages/users-page/users-page.service';
import { AddUpdateVendorComponent } from './add-update-vendor/add-update-vendor.component';
import { AddUpdateVendorPaymentComponent } from './vendor-payment/add-update-vendor-payment/add-update-vendor-payment.component';
import { BillsComponent } from './bills/bills.component';
import { VendorComponent } from './vendor.component';
import { VendorPaymentDetailComponent } from './vendor-payment/vendor-payment-detail/vendor-payment-detail.component';
import { VendorRoutingModule } from './vendor-routing.module';
import { VendorService } from './vendor.service';
import { AddUpdateBillComponent } from './bills/add-update-bill/add-update-bill.component';
import { BillDetailsComponent } from './bills/bill-details/bill-details.component';
import { MakeBillPaymentComponent } from './bills/make-bill-payment/make-bill-payment.component';
import { RegisterBillPaymentComponent } from './bills/register-bill-payment/register-bill-payment.component';
import { VendorPaymentComponent } from './vendor-payment/vendor-payment.component';
import { ApplyVendorPaymentToBillComponent } from './vendor-payment/apply-vendor-payment-to-bill/apply-vendor-payment-to-bill.component';
import { VendorDetailComponent } from './vendor-detail/vendor-detail.component';
import { SettleAdminBillInvoiceComponent } from './bills/settle-admin-bill-invoice/settle-admin-bill-invoice.component';

@NgModule({
  declarations: [
    VendorComponent,
    AddUpdateVendorComponent,
    VendorDetailComponent,
    BillsComponent,
    AddUpdateBillComponent,
    BillDetailsComponent,
    MakeBillPaymentComponent,
    RegisterBillPaymentComponent,
    VendorPaymentComponent,
    AddUpdateVendorPaymentComponent,
    VendorPaymentDetailComponent,
    ApplyVendorPaymentToBillComponent,
    SettleAdminBillInvoiceComponent,
  ],
  imports: [SharedModule, VendorRoutingModule],
  providers: [VendorService, CityService, UsersService],
})
export class VendorModule {}
