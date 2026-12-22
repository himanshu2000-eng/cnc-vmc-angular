import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NgOtpInputModule } from 'ng-otp-input';
import { NgbModalModule } from '@ng-bootstrap/ng-bootstrap';
import { LucideDynamicIcon } from '@lucide/angular';

import { AdminBalanceSheetComponent } from './../modules/admin-reporting/pages/balance-sheet/balance-sheet.component';
import { AdminEmailComposeModalComponent } from './components/admin-email-compose-modal/admin-email-compose-modal.component';
import { AppBreadcrumbComponent } from './components/breadcrumb/app-breadcrumb.component';
import { AppIconComponent } from './components/icon/app-icon.component';
import { AppLoaderComponent } from './components/loader/app-loader.component';
import { AppPaginationComponent } from './components/pagination/app-pagination.component';
import { AppSearchBarComponent } from './components/search-bar/app-search-bar.component';
import { AuditHistoryModalComponent } from './components/audit-history-modal/audit-history-modal.component';
import { ClientProfitAndLossComponent } from './../modules/reporting/profit-and-loss/profit-and-loss.component';
import { CommonDropdownComponent } from './components/common-dropdown/common-dropdown.component';
import { CommonMultiDropdownComponent } from './components/common-multi-dropdown/common-multi-dropdown.component';
import { ConfirmModalComponent } from './components/confirm-modal/confirm-modal.component';
import { DateRangeFilterComponent } from './components/date-range-filter/date-range-filter.component';
import { EntityLinkComponent } from './components/entity-link/entity-link.component';
import { GeneralLedgerComponent } from './../modules/reporting/general-ledger/general-ledger.component';
import { HistoryButtonComponent } from './components/history-button/history-button.component';
import { LocalDateTimePipe } from './pipes/local-date-time.pipe';
import { LogoUploadComponent } from './components/logo-upload/logo-upload.component';
import { PaymentAllocationDetailModalComponent } from './components/payment-allocation-detail-modal/payment-allocation-detail-modal.component';
import { ReconciledJournalItemsModalComponent } from './components/reconciled-journal-items-modal/reconciled-journal-items-modal.component';
import { ReportInfoComponent } from './components/report-info/report-info.component';
import { ToastHostComponent } from './components/toast/toast-host/toast-host.component';

const SHARED = [
  AdminBalanceSheetComponent,
  AdminEmailComposeModalComponent,
  AppBreadcrumbComponent,
  AppIconComponent,
  AppLoaderComponent,
  AppPaginationComponent,
  AppSearchBarComponent,
  AuditHistoryModalComponent,
  ClientProfitAndLossComponent,
  CommonDropdownComponent,
  CommonMultiDropdownComponent,
  ConfirmModalComponent,
  DateRangeFilterComponent,
  EntityLinkComponent,
  GeneralLedgerComponent,
  HistoryButtonComponent,
  LocalDateTimePipe,
  LogoUploadComponent,
  PaymentAllocationDetailModalComponent,
  ReconciledJournalItemsModalComponent,
  ReportInfoComponent,
  ToastHostComponent,
];
@NgModule({
  declarations: SHARED,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    RouterModule,
    NgOtpInputModule,
    NgbModalModule,
    LucideDynamicIcon,
  ],
  exports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    RouterModule,
    NgOtpInputModule,
    NgbModalModule,
    ...SHARED,
  ],
})
export class SharedModule { }
