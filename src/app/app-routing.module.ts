import { inject, NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { ClientAccessRightsGuard } from './core/guards/client-access-rights.guard';
import { AuthService } from './core/services/auth.service';
import { ErpLayoutComponent } from './layout/components/erp-layout/erp-layout.component';
import { NotFoundPageComponent } from './layout/pages/not-found/not-found-page.component';

const routes: Routes = [
  { path: '', loadChildren: () => import('./modules/auth/auth.module').then(m => m.AuthModule) },
  { path: 'auth', loadChildren: () => import('./modules/auth/auth.module').then(m => m.AuthModule) },
  { path: 'user', loadChildren: () => import('./modules/auth/auth.module').then(m => m.AuthModule) },
  {
    path: '', component: ErpLayoutComponent, canActivate: [authGuard, ClientAccessRightsGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: () => inject(AuthService).getRedirectUrl().replace(/^\//, '') },
      { path: 'subscriptions', loadChildren: () => import('./modules/subscription/subscription.module').then(m => m.SubscriptionModule) },
      { path: 'roles', loadChildren: () => import('./modules/role/role.module').then(m => m.RoleModule) },
      { path: 'users', loadChildren: () => import('./modules/users/users.module').then(m => m.UsersModule) },
      { path: 'customers', loadChildren: () => import('./modules/customer/customer.module').then(m => m.CustomerModule) },
      { path: 'vendors', loadChildren: () => import('./modules/vendor/vendor.module').then(m => m.VendorModule) },
      { path: 'industries', loadChildren: () => import('./modules/industry/industry.module').then(m => m.IndustryModule) },
      { path: 'accounting', loadChildren: () => import('./modules/accounting/accounting.module').then(m => m.AccountingModule) },
      { path: 'admin-reporting', loadChildren: () => import('./modules/admin-reporting/admin-reporting.module').then(m => m.AdminReportingModule) },
      { path: 'master-data', loadChildren: () => import('./modules/master-data/master-data.module').then(m => m.MasterDataModule) },
      { path: 'settings', loadChildren: () => import('./modules/settings/settings.module').then(m => m.SettingsModule) },
      { path: 'cnc', loadChildren: () => import('./modules/cnc-shopfloor/cnc-shopfloor.module').then(m => m.CncShopfloorModule) },
      { path: 'client-roles', loadChildren: () => import('./modules/client-roles/client-roles.module').then(m => m.ClientRolesModule) },
      { path: 'client-users', loadChildren: () => import('./modules/client-users/client-users.module').then(m => m.ClientUsersModule) },
      { path: 'client-branches', loadChildren: () => import('./modules/client-branches/client-branches.module').then(m => m.ClientBranchesModule) },
      { path: 'profile', loadChildren: () => import('./modules/profile/profile.module').then(m => m.ProfileModule) },
      { path: '**', component: NotFoundPageComponent },
    ],
  },
  { path: '**', component: NotFoundPageComponent },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
