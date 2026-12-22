import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConfigurationRoutingModule } from './configuration-routing.module';
import { SharedModule } from '../../shared/shared.module';
import { PaymentTypeComponent } from './payment-type.component/payment-type.component';
import { PaymentTypeService } from './payment-type.component/payment-type.service';
import { AddEditPaymentTypeComponent } from './payment-type.component/add-edit-payment-type/add-edit-payment-type.component';
import { ClientTaxComponent } from './client-tax/client-tax.component';
import { AddEditClientTaxComponent } from './client-tax/add-edit-client-tax/add-edit-client-tax.component';
import { ClientTaxService } from './client-tax/client-tax.service';
import { ReportConfigurationComponent } from './report-configuration/report-configuration.component';
import { ReportConfigurationService } from './report-configuration/report-configuration.service';
import { AccountConfigurationComponent } from './account-configuration/account-configuration.component';
import { AccountConfigurationService } from './account-configuration/account-configuration.service';
import { PaymentTypeDetailComponent } from './payment-type.component/payment-type-detail/payment-type-detail.component';
import { PaymentTermComponent } from './payment-term/payment-term.component';
import { AddEditPaymentTermComponent } from './payment-term/add-edit-payment-term/add-edit-payment-term.component';
import { PaymentTermService } from './payment-term/payment-term.service';

@NgModule({
  declarations: [
    PaymentTypeComponent,
    AddEditPaymentTypeComponent,
    ClientTaxComponent,
    AddEditClientTaxComponent,
    ReportConfigurationComponent,
    AccountConfigurationComponent,
    PaymentTypeDetailComponent,
    PaymentTermComponent,
    AddEditPaymentTermComponent,
  ],
  imports: [CommonModule, ConfigurationRoutingModule, SharedModule],
  providers: [
    PaymentTypeService,
    ClientTaxService,
    ReportConfigurationService,
    AccountConfigurationService,
    PaymentTermService,
  ],
})
export class ConfigurationModule {}
