import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { ClientBranchesRoutingModule } from './client-branches-routing.module';
import { ClientBranchesComponent } from './client-branches.component';

@NgModule({
  declarations: [ClientBranchesComponent],
  imports: [CommonModule, SharedModule, ClientBranchesRoutingModule],
})
export class ClientBranchesModule {}
