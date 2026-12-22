import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { AddSubscriptionComponent } from './add-subscription/add-subscription.component';
import { LoadChartOfAccountsModalComponent } from './load-chart-of-accounts-modal/load-chart-of-accounts-modal.component';
import { SubscriptionDetailsComponent } from './subscription-details/subscription-details.component';
import { SubscriptionComponent } from './subscription.component';
import { SubscriptionRoutingModule } from './subscription-routing.module';

@NgModule({
  declarations: [
    SubscriptionComponent,
    AddSubscriptionComponent,
    SubscriptionDetailsComponent,
    LoadChartOfAccountsModalComponent,
  ],
  imports: [
    CommonModule,
    SharedModule,
    SubscriptionRoutingModule,
  ],
})
export class SubscriptionModule { }
