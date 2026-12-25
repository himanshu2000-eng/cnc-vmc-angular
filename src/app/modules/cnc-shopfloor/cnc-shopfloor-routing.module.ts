import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { rbacPermissionGuard } from '../../core/guards/rbac-permission.guard';
import { CncDashboardComponent } from './pages/dashboard/cnc-dashboard.component';
import { CncMachinesComponent } from './pages/machines/cnc-machines.component';
import { CncJobsComponent } from './pages/jobs/cnc-jobs.component';
import { CncSessionsComponent } from './pages/sessions/cnc-sessions.component';
import { ManufacturingHubComponent } from './pages/manufacturing/manufacturing-hub.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', component: CncDashboardComponent, canActivate: [rbacPermissionGuard], data: { permission: 'cnc.dashboard.view' } },
  { path: 'machines', component: CncMachinesComponent, canActivate: [rbacPermissionGuard], data: { permission: 'cnc.machine.view' } },
  { path: 'jobs', component: CncJobsComponent, canActivate: [rbacPermissionGuard], data: { permission: 'cnc.job.view' } },
  { path: 'sessions', component: CncSessionsComponent, canActivate: [rbacPermissionGuard], data: { permission: 'cnc.session.view' } },
  { path: 'manufacturing', component: ManufacturingHubComponent, canActivate: [rbacPermissionGuard], data: { permission: 'manufacturing.job_type.view' } },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CncShopfloorRoutingModule {}

