import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { BillsComponent } from './bills/bills.component';
import { VendorPaymentDetailComponent } from './vendor-payment/vendor-payment-detail/vendor-payment-detail.component';
import { VendorComponent } from './vendor.component';
import { BillDetailsComponent } from './bills/bill-details/bill-details.component';
import { VendorPaymentComponent } from './vendor-payment/vendor-payment.component';
import { VendorDetailComponent } from './vendor-detail/vendor-detail.component';

const routes: Routes = [
  { path: '', component: VendorComponent, pathMatch: 'full' },
  { path: 'vendors', component: VendorComponent },
  { path: 'vendors/details/:id', component: VendorDetailComponent },
  { path: 'bills', component: BillsComponent },
  { path: 'bills/details/:id', component: BillDetailsComponent },
  { path: 'payments', component: VendorPaymentComponent },
  { path: 'payments/details/:id', component: VendorPaymentDetailComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class VendorRoutingModule { }
