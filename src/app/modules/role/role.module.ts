import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { RoleRoutingModule } from './role-routing.module';
import { RolesComponent } from './roles.component';
import { SharedModule } from '../../shared/shared.module';
import { AddEditRoleComponent } from './add-edit-role/add-edit-role.component';
import { RolesService } from './roles.service';

@NgModule({
  declarations: [RolesComponent, AddEditRoleComponent],
  imports: [CommonModule, RoleRoutingModule, SharedModule],
  providers: [RolesService]
})
export class RoleModule {}
