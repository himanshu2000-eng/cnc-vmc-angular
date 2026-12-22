import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SubscriptionComponent } from './subscription.component';
import { SubscriptionDetailsComponent } from './subscription-details/subscription-details.component';

const routes: Routes = [
  { path: '', component: SubscriptionComponent },
  { path: 'details/:id', component: SubscriptionDetailsComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SubscriptionRoutingModule { }
