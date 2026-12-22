import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SharedModule } from '../../shared/shared.module';
import { ReportingRoutingModule } from './reporting-routing.module';
import { GstReportComponent } from './gst-report/gst-report.component';
import { GstStatementListComponent } from './gst-statement-list/gst-statement-list.component';
import { GstStatementComponent } from './gst-statement/gst-statement.component';
import { AddGstPaymentModalComponent } from './gst-statement/add-gst-payment-modal/add-gst-payment-modal.component';
import { AddGstRefundModalComponent } from './gst-statement/add-gst-refund-modal/add-gst-refund-modal.component';
import { AddGstAdjustmentModalComponent } from './gst-statement/add-gst-adjustment-modal/add-gst-adjustment-modal.component';
import { TaxClosingEntryDetailComponent } from './tax-closing-entry-detail/tax-closing-entry-detail.component';
import { ClientPartnerLedgerComponent } from './client-partner-ledger/client-partner-ledger.component';
import { NoOverdueStatementModalComponent } from './client-partner-ledger/no-overdue-statement-modal/no-overdue-statement-modal.component';
import { OverdueAdjustmentModalComponent } from './client-partner-ledger/overdue-adjustment-modal/overdue-adjustment-modal.component';
import { TaxRefundListModalComponent } from './tax-refund-list-modal/tax-refund-list-modal.component';
import { TaxRefundListComponent } from './tax-refund-list/tax-refund-list.component';
import { ClientCashFlowStatementComponent } from './cash-flow-statement/cash-flow-statement.component';

@NgModule({
  declarations: [
    GstReportComponent,
    GstStatementComponent,
    GstStatementListComponent,
    AddGstPaymentModalComponent,
    AddGstRefundModalComponent,
    AddGstAdjustmentModalComponent,
    TaxClosingEntryDetailComponent,
    ClientPartnerLedgerComponent,
    NoOverdueStatementModalComponent,
    OverdueAdjustmentModalComponent,
    TaxRefundListModalComponent,
    TaxRefundListComponent,
    ClientCashFlowStatementComponent,
  ],
  imports: [CommonModule, FormsModule, ReportingRoutingModule, SharedModule],
  exports: [
    GstReportComponent,
    GstStatementComponent,
    GstStatementListComponent,
    AddGstPaymentModalComponent,
    AddGstRefundModalComponent,
    AddGstAdjustmentModalComponent,
    TaxClosingEntryDetailComponent,
    ClientPartnerLedgerComponent,
    NoOverdueStatementModalComponent,
    OverdueAdjustmentModalComponent,
    TaxRefundListModalComponent,
    TaxRefundListComponent,
    ClientCashFlowStatementComponent,
  ],
})
export class ReportingModule {}
