import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CncDashboardComponent } from './pages/dashboard/cnc-dashboard.component';
import { CncMachinesComponent } from './pages/machines/cnc-machines.component';
import { CncJobsComponent } from './pages/jobs/cnc-jobs.component';
import { CncSessionsComponent } from './pages/sessions/cnc-sessions.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', component: CncDashboardComponent },
  { path: 'machines', component: CncMachinesComponent },
  { path: 'jobs', component: CncJobsComponent },
  { path: 'sessions', component: CncSessionsComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CncShopfloorRoutingModule {}

