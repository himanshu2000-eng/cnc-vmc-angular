import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { AddEditClientRoleComponent } from './add-edit-client-role/add-edit-client-role.component';
import { ClientRolesComponent } from './client-roles.component';
import { ClientRolesRoutingModule } from './client-roles-routing.module';
import { PermissionMatrixComponent } from './permission-matrix/permission-matrix.component';

@NgModule({
  declarations: [
    ClientRolesComponent,
    AddEditClientRoleComponent,
    PermissionMatrixComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    SharedModule,
    ClientRolesRoutingModule,
  ],
})
export class ClientRolesModule {}
