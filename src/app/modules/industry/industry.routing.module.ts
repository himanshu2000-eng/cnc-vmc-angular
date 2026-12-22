import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { IndustryComponent } from './industry.component';
import { IndustryDetailComponent } from './industry-detail/industry-detail.component';

const routes: Routes = [
  { path: '', component: IndustryComponent, pathMatch: 'full' },
  { path: 'details/:id', component: IndustryDetailComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class IndustryRoutingModule { }
