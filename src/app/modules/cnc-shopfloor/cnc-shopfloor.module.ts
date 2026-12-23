import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { CncShopfloorRoutingModule } from './cnc-shopfloor-routing.module';
import { CncDashboardComponent } from './pages/dashboard/cnc-dashboard.component';
import { CncMachinesComponent } from './pages/machines/cnc-machines.component';
import { CncJobsComponent } from './pages/jobs/cnc-jobs.component';
import { CncSessionsComponent } from './pages/sessions/cnc-sessions.component';

@NgModule({
  declarations: [
    CncDashboardComponent,
    CncMachinesComponent,
    CncJobsComponent,
    CncSessionsComponent,
  ],
  imports: [
    SharedModule,
    CncShopfloorRoutingModule,
  ],
})
export class CncShopfloorModule {}

