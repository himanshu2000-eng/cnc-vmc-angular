import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ClientBranchesComponent } from './client-branches.component';

const routes: Routes = [{ path: '', component: ClientBranchesComponent }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ClientBranchesRoutingModule {}
