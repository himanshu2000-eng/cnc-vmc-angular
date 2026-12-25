import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { CncShopfloorRoutingModule } from './cnc-shopfloor-routing.module';
import { CncDashboardComponent } from './pages/dashboard/cnc-dashboard.component';
import { CncMachinesComponent } from './pages/machines/cnc-machines.component';
import { CncJobsComponent } from './pages/jobs/cnc-jobs.component';
import { CncSessionsComponent } from './pages/sessions/cnc-sessions.component';
import { ManufacturingHubComponent } from './pages/manufacturing/manufacturing-hub.component';

@NgModule({
  declarations: [
    CncDashboardComponent,
    CncMachinesComponent,
    CncJobsComponent,
    CncSessionsComponent,
    ManufacturingHubComponent,
  ],
  imports: [
    SharedModule,
    CncShopfloorRoutingModule,
  ],
})
export class CncShopfloorModule {}

