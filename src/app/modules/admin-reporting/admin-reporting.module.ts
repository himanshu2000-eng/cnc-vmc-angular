import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { AdminReportingRoutingModule } from './admin-reporting-routing.module';
import { AdminPartnerLedgerComponent } from './pages/partner-ledger/partner-ledger.component';

@NgModule({
  declarations: [AdminPartnerLedgerComponent],
  imports: [SharedModule, AdminReportingRoutingModule],
})
export class AdminReportingModule {}
