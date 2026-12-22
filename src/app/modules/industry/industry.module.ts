import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { InitialDataTemplateModule } from './initial-data-template/initial-data-template.module';
import { AddEditIndustryComponent } from './add-edit-industry/add-edit-industry.component';
import { IndustryDetailComponent } from './industry-detail/industry-detail.component';
import { AddIndustryUserComponent } from './industry-detail/add-industry-user/add-industry-user.component';
import { IndustryComponent } from './industry.component';
import { IndustryRoutingModule } from './industry.routing.module';

@NgModule({
  declarations: [IndustryComponent, AddEditIndustryComponent, IndustryDetailComponent, AddIndustryUserComponent],
  imports: [CommonModule, SharedModule, IndustryRoutingModule, InitialDataTemplateModule],
})
export class IndustryModule { }
