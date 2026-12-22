import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NgOtpInputModule } from 'ng-otp-input';
import { NgbModalModule } from '@ng-bootstrap/ng-bootstrap';
import { LucideDynamicIcon } from '@lucide/angular';

import { ReportInfoComponent } from './components/report-info/report-info.component';
import { AppButtonComponent } from './components/button/app-button.component';
import { AppCardComponent } from './components/card/app-card.component';
import { AppCardContentComponent } from './components/card/card-content/app-card-content.component';
import { AppBadgeComponent } from './components/badge/app-badge.component';
import { ToastHostComponent } from './components/toast/toast-host/toast-host.component';
import { AppIconComponent } from './components/icon/app-icon.component';
import { ScrollToTopComponent } from './components/scroll-to-top/scroll-to-top.component';
import { AppLoaderComponent } from './components/loader/app-loader.component';
import { AppSearchBarComponent } from './components/search-bar/app-search-bar.component';
import { ConfirmModalComponent } from './components/confirm-modal/confirm-modal.component';
import { AppPaginationComponent } from './components/pagination/app-pagination.component';
import { AppBreadcrumbComponent } from './components/breadcrumb/app-breadcrumb.component';
import { LocalDateTimePipe } from './pipes/local-date-time.pipe';
import { CommonDropdownComponent } from './components/common-dropdown/common-dropdown.component';
import { CommonMultiDropdownComponent } from './components/common-multi-dropdown/common-multi-dropdown.component';
import { DateRangeFilterComponent } from './components/date-range-filter/date-range-filter.component';
import { LogoUploadComponent } from './components/logo-upload/logo-upload.component';
import { MultipleImageUploadComponent } from './components/multiple-image-upload/multiple-image-upload.component';
import { PaymentAllocationDetailModalComponent } from './components/payment-allocation-detail-modal/payment-allocation-detail-modal.component';
import { PaymentProofModalComponent } from './components/payment-proof-modal/payment-proof-modal.component';
import { PaymentMethodPickerComponent } from './components/payment-method-picker/payment-method-picker.component';
import { SplitPaymentModalComponent } from './components/split-payment-modal/split-payment-modal.component';
import { EntityLinkComponent } from './components/entity-link/entity-link.component';
import { EmailComposeModalComponent } from './components/email-compose-modal/email-compose-modal.component';
import { GlobalCloakroomOverlayComponent } from './components/global-cloakroom-overlay/global-cloakroom-overlay.component';
import { AdminEmailComposeModalComponent } from './components/admin-email-compose-modal/admin-email-compose-modal.component';
import { AuditHistoryModalComponent } from './components/audit-history-modal/audit-history-modal.component';
import { HistoryButtonComponent } from './components/history-button/history-button.component';
import { EmailTemplatesComponent } from '../modules/master-data/pages/email-templates/email-templates.component';
import { AdminBalanceSheetComponent } from '../modules/admin-reporting/pages/balance-sheet/balance-sheet.component';
import { GeneralLedgerComponent } from '../modules/reporting/general-ledger/general-ledger.component';
import { ClientProfitAndLossComponent } from '../modules/reporting/profit-and-loss/profit-and-loss.component';

import { ReconciledJournalItemsModalComponent } from './components/reconciled-journal-items-modal/reconciled-journal-items-modal.component';

const SHARED = [
  AppButtonComponent,
  AppCardComponent,
  AppCardContentComponent,
  AppBadgeComponent,
  ToastHostComponent,
  ScrollToTopComponent,
  AppLoaderComponent,
  AppSearchBarComponent,
  ConfirmModalComponent,
  PaymentProofModalComponent,
  PaymentMethodPickerComponent,
  SplitPaymentModalComponent,
  PaymentAllocationDetailModalComponent,
  ReconciledJournalItemsModalComponent,
  EmailComposeModalComponent,
  GlobalCloakroomOverlayComponent,
  AdminEmailComposeModalComponent,
  EmailTemplatesComponent,
  AppPaginationComponent,
  AppBreadcrumbComponent,
  LocalDateTimePipe,
  LogoUploadComponent,
  MultipleImageUploadComponent,
  EntityLinkComponent,
  AppIconComponent,
  AuditHistoryModalComponent,
  HistoryButtonComponent,
  CommonDropdownComponent,
  CommonMultiDropdownComponent,
  DateRangeFilterComponent,
  AdminBalanceSheetComponent,
  ClientProfitAndLossComponent,
  GeneralLedgerComponent,
  ReportInfoComponent,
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
