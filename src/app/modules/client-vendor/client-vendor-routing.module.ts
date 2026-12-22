import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientVendorComponent } from './client-vendor.component';
import { ClientVendorDetailComponent } from './client-vendor-detail/client-vendor-detail.component';
import { ClientBillsComponent } from './client-bills/client-bills.component';
import { ClientBillDetailsComponent } from './client-bills/client-bill-details/client-bill-details.component';
import { ClientVendorPaymentComponent } from './client-vendor-payment/client-vendor-payment.component';
import { ClientVendorPaymentDetailComponent } from './client-vendor-payment/client-vendor-payment-detail/client-vendor-payment-detail.component';

const routes: Routes = [
  { path: '', redirectTo: 'vendors', pathMatch: 'full' },
  { path: 'vendors', component: ClientVendorComponent },
  { path: 'vendors/details/:id', component: ClientVendorDetailComponent },
  { path: 'bills', component: ClientBillsComponent },
  { path: 'bills/details/:id', component: ClientBillDetailsComponent },
  { path: 'payments', component: ClientVendorPaymentComponent },
  { path: 'payments/details/:id', component: ClientVendorPaymentDetailComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ClientVendorRoutingModule {}
