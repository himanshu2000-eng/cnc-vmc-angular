import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { AddEditClientUserComponent } from './add-edit-client-user/add-edit-client-user.component';
import { ClientUsersComponent } from './client-users.component';
import { ClientUsersRoutingModule } from './client-users-routing.module';
import { ClientUsersService } from './client-users.service';

@NgModule({
  declarations: [ClientUsersComponent, AddEditClientUserComponent],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    SharedModule,
    ClientUsersRoutingModule,
  ],
  providers: [ClientUsersService],
})
export class ClientUsersModule {}
