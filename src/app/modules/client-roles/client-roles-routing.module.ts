import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { rbacPermissionGuard } from '../../core/guards/rbac-permission.guard';
import { ClientRolesComponent } from './client-roles.component';
import { AddEditClientRoleComponent } from './add-edit-client-role/add-edit-client-role.component';
import { PermissionMatrixComponent } from './permission-matrix/permission-matrix.component';

const routes: Routes = [
  { path: '', component: ClientRolesComponent },
  {
    path: 'permissions',
    component: PermissionMatrixComponent,
    canActivate: [rbacPermissionGuard],
    data: { permission: 'cnc.permission.manage' },
  },
  { path: 'create', component: AddEditClientRoleComponent },
  { path: 'edit/:id', component: AddEditClientRoleComponent },
  { path: 'details', redirectTo: 'create', pathMatch: 'full' },
  { path: 'details/:id', component: AddEditClientRoleComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ClientRolesRoutingModule {}
