import { HttpResponse, HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable, catchError, from, map, of, skip, switchMap, take } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { isApiSuccess } from '../../../core/utils/api-error.util';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption, CommonDropdownValue } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { DateRangeFilterComponent } from '../../../shared/components/date-range-filter/date-range-filter.component';
import { DateRangeUtcResult, computeDateFilterRange } from '../../../shared/utils/date.util';
import { EntityLinkOrigin, readEntityLinkOrigin } from '../../../shared/utils/entity-route.util';
import { extractBlobErrorMessage } from '../../../shared/utils/pdf-print.util';
import {
  ClientPartnerLedgerAccountClassification,
  ClientPartnerLedgerGroup,
  ClientPartnerLedgerGrandTotal,
  ClientPartnerLedgerOverdueAdjustments,
  ClientPartnerLedgerOverdueAdjustmentsResponse,
  ClientPartnerLedgerTransaction,
} from './client-partner-ledger.model';
import { ClientPartnerLedgerService } from './client-partner-ledger.service';
import { NoOverdueStatementModalComponent } from './no-overdue-statement-modal/no-overdue-statement-modal.component';
import {
  OverdueAdjustmentAction,
  OverdueAdjustmentModalComponent,
} from './overdue-adjustment-modal/overdue-adjustment-modal.component';

import { EmailComposeModalComponent } from '../../../shared/components/email-compose-modal/email-compose-modal.component';
import { PreparedEmailData } from '../../master-data/pages/email-templates/email-templates.model';

const EMPTY_TOTAL: ClientPartnerLedgerGrandTotal = {
  initial_balance: 0,
  total_debit: 0,
  total_credit: 0,
  balance: 0,
  closing_balance: 0,
};
const INITIAL_DATE_RANGE = computeDateFilterRange('this_month');
const ACTION_MENU_WIDTH = 250;
const ACTION_MENU_HEIGHT = 160;
const VIEWPORT_GUTTER = 8;
const OVERDUE_DOWNLOAD_ERROR = 'Failed to download overdue statement PDF';

interface PendingOverduePdf {
  blob: Blob;
  fileName: string;
}

interface ClientOverdueStatementEmailData {
  has_available_adjustments?: boolean;
  overdue_count?: number;
  overdue_amount?: number;
}

type OverduePdfOutcome =
  | { kind: 'error'; message: string }
  | { kind: 'no-overdue' }
  | { kind: 'save'; blob: Blob; fileName: string }
  | {
      kind: 'adjustment';
      adjustments: ClientPartnerLedgerOverdueAdjustments;
      overdueAmount: number | null;
      overdueTransactionCount: number;
    };

@Component({
  selector: 'app-client-partner-ledger',
  templateUrl: './client-partner-ledger.component.html',
  styleUrls: ['./client-partner-ledger.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientPartnerLedgerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly partnerLedgerService = inject(ClientPartnerLedgerService);
  private readonly authService = inject(AuthService);
  private readonly topbarService = inject(TopbarService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private loadRequestId = 0;
  private partnerOptionsRequestId = 0;
  private partnerSelectionInitialized = false;
  private previewRequestId = 0;

  @ViewChild('dateFilter') private readonly dateFilterComponent?: DateRangeFilterComponent;

  origin: EntityLinkOrigin | null = null;
  readonly isLoading = signal(false);
  readonly isPreviewOpen = signal(false);
  readonly isPreviewLoading = signal(false);
  readonly isDownloadingPdf = signal(false);
  readonly downloadingLedgerPartnerId = signal<number | null>(null);
  readonly downloadingOverduePartnerId = signal<number | null>(null);
  readonly isSendingOverdueStatement = signal(false);
  /** Holds the already-received overdue PDF while the adjustment warning popup is open. */
  private readonly pendingOverduePdf = signal<PendingOverduePdf | null>(null);
  readonly isDownloadingAnyPartnerReport = computed(
    () => this.downloadingLedgerPartnerId() !== null || this.downloadingOverduePartnerId() !== null,
  );
  readonly openActionMenuPartnerId = signal<number | null>(null);
  readonly actionMenuPosition = signal({ top: 0, left: 0 });
  readonly previewTitle = signal('Document Preview');
  readonly previewHtml = signal<SafeHtml | null>(null);
  readonly selectedPreviewMoveId = signal<number | null>(null);
  readonly stationOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedStationIds = signal<number[]>([]);
  readonly isStationLoading = signal(false);
  readonly stationLoadFailed = signal(false);
  readonly accountTypeOptions: readonly CommonDropdownOption[] = [
    { id: 'receivable', value: 'receivable', name: 'Receivable' },
    { id: 'non_trade_receivable', value: 'non_trade_receivable', name: 'Non Trade Receivable' },
    { id: 'payable', value: 'payable', name: 'Payable' },
    { id: 'non_trade_payable', value: 'non_trade_payable', name: 'Non Trade Payable' },
  ];
  readonly displayOptions: readonly CommonDropdownOption[] = [
    { id: 'draft_entries', value: 'draft_entries', name: 'Draft Entries' },
    { id: 'unfold_all', value: 'unfold_all', name: 'Unfold All' },
  ];
  private readonly allFilterOptions: readonly CommonDropdownOption[] = [
    ...this.accountTypeOptions,
    ...this.displayOptions,
  ];
  readonly ledgerFilterSelection = signal<CommonDropdownValue[]>(['receivable', 'payable']);
  readonly accountTypeSelection = computed(() =>
    this.ledgerFilterSelection().filter((value) =>
      this.accountTypeOptions.some((option) => (option.value ?? option.id) === value),
    ),
  );
  readonly displaySelection = computed(() =>
    this.ledgerFilterSelection().filter((value) => value === 'draft_entries' || value === 'unfold_all'),
  );
  readonly accountClassifications = signal<ClientPartnerLedgerAccountClassification[]>([
    'receivable',
    'payable',
  ]);
  readonly includeDraftEntries = signal(false);
  readonly unfoldAll = signal(false);
  readonly partnerOptions = signal<CommonDropdownOption[]>([]);
  readonly partnerSelection = signal<CommonDropdownValue[]>([]);
  readonly isLoadingPartners = signal(false);
  readonly fromDate = signal<string | null>(INITIAL_DATE_RANGE.from_date);
  readonly toDate = signal<string | null>(INITIAL_DATE_RANGE.to_date);
  readonly groups = signal<ClientPartnerLedgerGroup[]>([]);
  readonly grandTotal = signal<ClientPartnerLedgerGrandTotal>({ ...EMPTY_TOTAL });
  readonly expandedGroups = signal<Set<string>>(new Set());
  readonly navigationPartnerId = signal<number | null>(null);

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);

    const closeActionMenuOnScroll = (): void => this.closeActionMenu();
    document.addEventListener('scroll', closeActionMenuOnScroll, true);
    this.destroyRef.onDestroy(() =>
      document.removeEventListener('scroll', closeActionMenuOnScroll, true),
    );

    const partnerId = this.parseNavigationPartnerId(this.route.snapshot.queryParamMap.get('partner_id'));
    if (partnerId !== null) {
      this.navigationPartnerId.set(partnerId);
      this.partnerSelection.set([partnerId]);
      this.partnerSelectionInitialized = true;
    }

    this.route.queryParamMap
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((queryParams) => {
        const nextPartnerId = this.parseNavigationPartnerId(queryParams.get('partner_id'));
        const previousPartnerId = this.navigationPartnerId();
        if (nextPartnerId === previousPartnerId) return;

        this.navigationPartnerId.set(nextPartnerId);
        if (nextPartnerId !== null) {
          this.partnerSelection.set([nextPartnerId]);
          this.partnerSelectionInitialized = true;
        } else if (previousPartnerId !== null) {
          this.partnerSelection.set([]);
          this.partnerSelectionInitialized = true;
        }

        this.loadPartnerLedger();
      });

    this.loadStationOptions();

    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stationId) => {
        this.selectedStationIds.set([Number(stationId)]);
        if (!this.navigationPartnerId()) {
          this.partnerSelection.set([]);
          this.partnerSelectionInitialized = true;
        }
        this.loadPartnerOptions();
        this.loadPartnerLedger();
      });
  }

  backToOrigin(): void {
    const origin = this.origin;
    if (!origin?.commands?.length) return;
    void this.router.navigate(origin.commands);
  }

  openTransactionPreview(transaction: ClientPartnerLedgerTransaction): void {
    const moveId = transaction.move_id;
    if (!moveId) return;

    const requestId = ++this.previewRequestId;
    this.isPreviewOpen.set(true);
    this.isPreviewLoading.set(true);
    this.selectedPreviewMoveId.set(moveId);
    this.previewTitle.set(transaction.reference?.trim() || `Document #${moveId}`);
    this.previewHtml.set(null);

    this.partnerLedgerService
      .previewTransaction(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.previewRequestId) return;
          this.isPreviewLoading.set(false);
          const html = response?.data?.html?.trim();
          if (!html) {
            this.previewHtml.set(null);
            this.toastService.error(response?.message || 'Document preview is empty');
            return;
          }
          this.previewHtml.set(this.sanitizer.bypassSecurityTrustHtml(html));
        },
        error: () => {
          if (requestId !== this.previewRequestId) return;
          this.isPreviewLoading.set(false);
          this.toastService.error('Failed to load document preview');
        },
      });
  }

  closeTransactionPreview(): void {
    this.previewRequestId += 1;
    this.isPreviewOpen.set(false);
    this.isPreviewLoading.set(false);
    this.isDownloadingPdf.set(false);
    this.selectedPreviewMoveId.set(null);
    this.previewTitle.set('Document Preview');
    this.previewHtml.set(null);
  }

  sendOverdueStatement(group: ClientPartnerLedgerGroup, event?: Event): void {
    event?.stopPropagation();
    if (this.isSendingOverdueStatement()) return;

    const partnerId = Number(group.partner_id);
    if (!Number.isFinite(partnerId) || partnerId <= 0) {
      this.toastService.error('Partner is required to send the overdue statement');
      return;
    }

    const industryId = this.authService.getStoredIndustryId();
    this.isSendingOverdueStatement.set(true);
    this.partnerLedgerService
      .getOverdueStatementEmail(partnerId, industryId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response?.status || !response.data) {
            this.isSendingOverdueStatement.set(false);
            this.toastService.error(response?.message || 'Failed to prepare overdue statement email');
            return;
          }

          const emailData = response.data as NonNullable<typeof response.data> &
            ClientOverdueStatementEmailData;
          const openEmailComposer = () => {
            this.isSendingOverdueStatement.set(false);
            const modalRef = this.modalService.open(EmailComposeModalComponent, {
              windowClass: 'email-compose-modal-window',
              size: 'xl',
              centered: true,
              backdrop: 'static',
            });
            modalRef.componentInstance.composeMode = 'email';
            modalRef.componentInstance.templateType = 'overdue';
            modalRef.componentInstance.partnerId = partnerId;
            modalRef.componentInstance.partnerName = group.partner_name || '';
            modalRef.componentInstance.documentNumber = 'Overdue Statement';
            modalRef.componentInstance.overdueStatementPdfLoader = (id: number) =>
              this.partnerLedgerService
                .downloadOverdueStatement(id)
                .pipe(map((response) => response.body as Blob));
            modalRef.componentInstance.preloadedEmail = emailData;
          };

          if (!emailData.has_available_adjustments) {
            openEmailComposer();
            return;
          }

          this.partnerLedgerService
            .getOverdueAdjustments(partnerId)
            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (adjustmentsResponse) => {
                if (!isApiSuccess(adjustmentsResponse) || !adjustmentsResponse.data) {
                  this.isSendingOverdueStatement.set(false);
                  this.toastService.error('Failed to load overdue statement adjustments');
                  return;
                }

                const adjustments = adjustmentsResponse.data;
                if (
                  (adjustments.advance_payments ?? []).length === 0 &&
                  (adjustments.outstanding_bills ?? []).length === 0
                ) {
                  openEmailComposer();
                  return;
                }

                this.isSendingOverdueStatement.set(false);
                this.openOverdueAdjustmentModal(
                  adjustments,
                  group.partner_name,
                  partnerId,
                  emailData.overdue_amount ?? null,
                  emailData.overdue_count ?? 0,
                  'email',
                  openEmailComposer,
                );
              },
              error: () => {
                this.isSendingOverdueStatement.set(false);
                this.toastService.error('Failed to load overdue statement adjustments');
              },
            });
        },
        error: () => {
          this.isSendingOverdueStatement.set(false);
          this.toastService.error('Failed to prepare overdue statement email');
        },
      });
  }

  downloadTransactionPdf(): void {
    const moveId = this.selectedPreviewMoveId();
    if (!moveId || this.isDownloadingPdf()) return;

    this.isDownloadingPdf.set(true);
    this.partnerLedgerService
      .downloadTransactionPdf(moveId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isDownloadingPdf.set(false);
          this.savePdfBlob(blob, `${this.previewTitle().replace(/[/\\?%*:|"<>]/g, '_') || `Document_${moveId}`}.pdf`);
        },
        error: () => {
          this.isDownloadingPdf.set(false);
          this.toastService.error('Failed to download PDF');
        },
      });
  }

  downloadPartnerLedgerReport(group: ClientPartnerLedgerGroup, event?: Event): void {
    event?.stopPropagation();
    const partnerId = group.partner_id;
    const industryIds = this.selectedStationIds();
    if (!partnerId || industryIds.length === 0 || this.downloadingLedgerPartnerId() !== null) return;

    this.downloadingLedgerPartnerId.set(partnerId);
    this.partnerLedgerService
      .downloadPartnerLedgerReport({
        industry_ids: industryIds,
        start_date: this.fromDate(),
        end_date: this.toDate(),
        include_draft: this.includeDraftEntries(),
        account_classifications: this.accountClassifications(),
        partner_id: partnerId,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.downloadingLedgerPartnerId.set(null);
          const safeName = (group.partner_name || `Partner_${partnerId}`).replace(/[/\\?%*:|"<>]/g, '_');
          this.savePdfBlob(blob, `${safeName}_Partner_Ledger.pdf`);
        },
        error: () => {
          this.downloadingLedgerPartnerId.set(null);
          this.toastService.error('Failed to download partner ledger PDF');
        },
      });
  }

  isDownloadingPartnerReport(partnerId: number): boolean {
    return (
      this.downloadingLedgerPartnerId() === partnerId ||
      this.downloadingOverduePartnerId() === partnerId
    );
  }

  isDownloadingSinglePartnerReport(partnerId: number, action: 'ledger' | 'overdue'): boolean {
    const activePartnerId =
      action === 'ledger' ? this.downloadingLedgerPartnerId() : this.downloadingOverduePartnerId();
    return activePartnerId === partnerId;
  }

  downloadOverdueStatement(group: ClientPartnerLedgerGroup, event?: Event): void {
    event?.stopPropagation();
    const partnerId = group.partner_id;
    if (!partnerId || this.downloadingOverduePartnerId() !== null) return;

    this.downloadingOverduePartnerId.set(partnerId);
    this.partnerLedgerService
      .downloadOverdueStatement(partnerId)
      .pipe(
        take(1),
        switchMap((response) => this.resolveOverduePdfOutcome(response, group, partnerId)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (outcome) => {
          this.downloadingOverduePartnerId.set(null);
          if (outcome.kind === 'error') {
            this.toastService.error(outcome.message);
            return;
          }
          if (outcome.kind === 'save') {
            this.savePdfBlob(outcome.blob, outcome.fileName);
            return;
          }
          if (outcome.kind === 'no-overdue') {
            this.openNoOverdueStatementModal(group.partner_name);
            return;
          }
          this.openOverdueAdjustmentModal(
            outcome.adjustments,
            group.partner_name,
            partnerId,
            outcome.overdueAmount,
            outcome.overdueTransactionCount,
          );
        },
        error: () => {
          this.downloadingOverduePartnerId.set(null);
          this.toastService.error(OVERDUE_DOWNLOAD_ERROR);
        },
      });
  }

  /**
   * Resolves the deferred-download decision for an overdue statement PDF.
   * The PDF is downloaded directly unless individual adjustment records load successfully.
   */
  private resolveOverduePdfOutcome(
    response: HttpResponse<Blob>,
    group: ClientPartnerLedgerGroup,
    partnerId: number,
  ): Observable<OverduePdfOutcome> {
    if (
      response.status === HttpStatusCode.NoContent ||
      this.isFalseHeader(response.headers.get('x-has-overdue-entries'))
    ) {
      return of({ kind: 'no-overdue' });
    }

    const blob = response.body;
    if (!blob?.size) return of({ kind: 'error', message: 'PDF download is empty' });

    if (blob.type.startsWith('application/json')) {
      return from(extractBlobErrorMessage({ error: blob }, OVERDUE_DOWNLOAD_ERROR)).pipe(
        map((message) => ({ kind: 'error', message })),
      );
    }

    const contentDisposition = response.headers.get('content-disposition') ?? '';
    const backendFileName = /filename="?([^";]+)"?/i.exec(contentDisposition)?.[1]?.trim();
    const safeName = (group.partner_name || `Partner_${partnerId}`).replace(/[/\\?%*:|"<>]/g, '_');
    const fileName = backendFileName || `Overdue_Statement_${safeName}.pdf`;

    const hasAdvancePayment = this.isTrueHeader(response.headers.get('x-has-advance-payment'));
    const hasOutstandingBill = this.isTrueHeader(response.headers.get('x-has-outstanding-bill'));
    const advancePaymentAmount = hasAdvancePayment
      ? this.toAmount(response.headers.get('x-advance-payment-amount'))
      : null;
    const outstandingBillAmount = hasOutstandingBill
      ? this.toAmount(response.headers.get('x-outstanding-bill-amount'))
      : null;

    if (advancePaymentAmount === null && outstandingBillAmount === null) {
      return of({ kind: 'save', blob, fileName });
    }

    // The popup defers the download: the PDF stays pending until the user confirms it.
    this.pendingOverduePdf.set({ blob, fileName });
    return this.partnerLedgerService.getOverdueAdjustments(partnerId).pipe(
      map((adjustmentsResponse) => {
        const adjustments = this.readOverdueAdjustments(adjustmentsResponse);
        if (!adjustments) {
          this.pendingOverduePdf.set(null);
          return { kind: 'save', blob, fileName } as const;
        }
        const overdueAmountHeader = response.headers.get('x-overdue-amount');
        const overdueAmount =
          overdueAmountHeader === null ? null : Number(overdueAmountHeader.replace(/,/g, '').trim());
        const overdueCountHeader = response.headers.get('x-overdue-transaction-count');
        const overdueTransactionCount = Number(overdueCountHeader ?? 0);

        return {
          kind: 'adjustment',
          adjustments,
          overdueAmount: Number.isFinite(overdueAmount) ? overdueAmount : null,
          overdueTransactionCount:
            Number.isFinite(overdueTransactionCount) && overdueTransactionCount > 0
              ? Math.trunc(overdueTransactionCount)
              : 0,
        } as const;
      }),
      catchError(() => {
        this.pendingOverduePdf.set(null);
        return of({ kind: 'save', blob, fileName } as const);
      }),
    );
  }

  /** Returns usable details only when the API succeeded and carries at least one record. */
  private readOverdueAdjustments(
    response: ClientPartnerLedgerOverdueAdjustmentsResponse,
  ): ClientPartnerLedgerOverdueAdjustments | null {
    if (!isApiSuccess(response) || !response.data) return null;

    const advancePayments = response.data.advance_payments ?? [];
    const outstandingBills = response.data.outstanding_bills ?? [];
    if (advancePayments.length === 0 && outstandingBills.length === 0) return null;

    return response.data;
  }

  private openOverdueAdjustmentModal(
    adjustments: ClientPartnerLedgerOverdueAdjustments,
    partnerName: string,
    partnerId: number,
    overdueAmount: number | null,
    overdueTransactionCount: number,
    action: OverdueAdjustmentAction = 'download',
    onContinue?: () => void,
  ): void {
    const modalRef = this.modalService.open(OverdueAdjustmentModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    const origin: EntityLinkOrigin = {
      label: 'Partner Ledger',
      commands: ['/reporting', 'partner-ledger'],
      queryParams: { partner_id: partnerId },
      iconSrc: 'assets/customer_invoice.png',
    };
    Object.assign(modalRef.componentInstance, {
      origin,
      partnerName: partnerName || null,
      advancePayments: adjustments.advance_payments ?? [],
      outstandingBills: adjustments.outstanding_bills ?? [],
      advancePaymentAmount: adjustments.advance_payment_amount ?? null,
      outstandingBillAmount: adjustments.outstanding_bill_amount ?? null,
      overdueAmount,
      overdueTransactionCount,
      action,
    });
    modalRef.result
      .then((result: OverdueAdjustmentAction) => {
        if (action === 'download' && result === 'download') {
          const pendingPdf = this.pendingOverduePdf();
          if (pendingPdf) this.savePdfBlob(pendingPdf.blob, pendingPdf.fileName);
          return;
        }
        if (action === 'email' && result === 'email') onContinue?.();
      })
      .catch(() => {})
      .finally(() => {
        if (action === 'download') this.pendingOverduePdf.set(null);
      });
  }

  private openNoOverdueStatementModal(partnerName: string): void {
    const modalRef = this.modalService.open(NoOverdueStatementModalComponent, {
      centered: true,
      backdrop: 'static',
      ariaLabelledBy: 'no-overdue-title',
    });
    modalRef.componentInstance.partnerName = partnerName || null;
    modalRef.result.catch(() => {});
  }

  private isTrueHeader(value: string | null): boolean {
    return (value ?? '').trim().toLowerCase() === 'true';
  }

  private isFalseHeader(value: string | null): boolean {
    return (value ?? '').trim().toLowerCase() === 'false';
  }

  private toAmount(value: string | null): number | null {
    if (value === null) return null;
    const amount = Number(value.replace(/,/g, '').trim());
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  }

  isActionMenuOpen(partnerId: number): boolean {
    return this.openActionMenuPartnerId() === partnerId;
  }

  toggleActionMenu(group: ClientPartnerLedgerGroup, event: MouseEvent): void {
    event.stopPropagation();
    const partnerId = group.partner_id;
    if (this.isActionMenuOpen(partnerId)) {
      this.closeActionMenu();
      return;
    }
    if (this.isDownloadingAnyPartnerReport()) return;

    const trigger = event.currentTarget as HTMLElement | null;
    if (!trigger) return;
    const triggerRect = trigger.getBoundingClientRect();
    const maxLeft = window.innerWidth - ACTION_MENU_WIDTH - VIEWPORT_GUTTER;
    const left = Math.max(
      VIEWPORT_GUTTER,
      Math.min(triggerRect.right - ACTION_MENU_WIDTH, maxLeft),
    );
    const opensBelow =
      triggerRect.bottom + 6 + ACTION_MENU_HEIGHT <= window.innerHeight - VIEWPORT_GUTTER;
    const top = Math.max(
      VIEWPORT_GUTTER,
      opensBelow ? triggerRect.bottom + 6 : triggerRect.top - ACTION_MENU_HEIGHT - 6,
    );

    this.actionMenuPosition.set({ top, left });
    this.openActionMenuPartnerId.set(partnerId);
  }

  closeActionMenu(): void {
    if (this.openActionMenuPartnerId() !== null) {
      this.openActionMenuPartnerId.set(null);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('.partner-actions')) {
      this.closeActionMenu();
    }
  }

  @HostListener('document:keydown.escape')
  onDocumentEscape(): void {
    this.closeActionMenu();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.closeActionMenu();
  }

  private savePdfBlob(blob: Blob, fileName: string): void {
    if (!blob?.size) {
      this.toastService.error('PDF download is empty');
      return;
    }
    const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
    const url = URL.createObjectURL(pdfBlob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  onDateFilterChange({ from_date, to_date }: DateRangeUtcResult): void {
    this.fromDate.set(from_date);
    this.toDate.set(to_date);
    this.loadPartnerLedger();
  }

  onLedgerFiltersChange(values: CommonDropdownValue[], source: 'account-type' | 'display'): void {
    const currentSelection = this.ledgerFilterSelection();
    const isDisplaySelection = (value: CommonDropdownValue): boolean =>
      value === 'draft_entries' || value === 'unfold_all';
    const selectionFromControl = values.filter((value) =>
      source === 'display' ? isDisplaySelection(value) : !isDisplaySelection(value),
    );
    const retainedSelection = currentSelection.filter((value) =>
      source === 'display' ? !isDisplaySelection(value) : isDisplaySelection(value),
    );
    const mergedSelection = [...retainedSelection, ...selectionFromControl];
    const accountClassifications = this.accountTypeOptions
      .filter((option) => mergedSelection.includes(option.value ?? option.id))
      .map((option) => option.value ?? option.id)
      .filter((value): value is ClientPartnerLedgerAccountClassification => typeof value === 'string');
    const includeDraft = mergedSelection.includes('draft_entries');
    const unfoldAll = mergedSelection.includes('unfold_all');
    const accountClassificationsChanged =
      accountClassifications.length !== this.accountClassifications().length ||
      accountClassifications.some((value) => !this.accountClassifications().includes(value));
    const includeDraftChanged = includeDraft !== this.includeDraftEntries();
    const unfoldAllChanged = unfoldAll !== this.unfoldAll();

    this.ledgerFilterSelection.set(
      this.allFilterOptions
        .filter((option) => mergedSelection.includes(option.value ?? option.id))
        .map((option) => option.value ?? option.id),
    );
    this.accountClassifications.set(accountClassifications);
    this.includeDraftEntries.set(includeDraft);
    this.unfoldAll.set(unfoldAll);

    if (unfoldAllChanged) {
      this.expandedGroups.set(
        unfoldAll ? new Set(this.groups().map((group) => this.groupKey(group))) : new Set(),
      );
    }

    if (accountClassificationsChanged || includeDraftChanged) {
      this.loadPartnerLedger();
    }
  }

  onPartnerIdsChange(values: CommonDropdownValue[]): void {
    const selection = values
      .map(Number)
      .filter((value) => Number.isSafeInteger(value) && value > 0);
    const previousIds = this.resolvePartnerIds();
    this.partnerSelectionInitialized = true;
    this.partnerSelection.set(selection);
    const nextIds = this.resolvePartnerIds();
    if (this.sameIdList(previousIds, nextIds)) {
      return;
    }
    this.loadPartnerLedger();
  }

  onFuelStationsChange(values: CommonDropdownValue[]): void {
    const stationIds = values
      .map(Number)
      .filter((stationId) => Number.isSafeInteger(stationId) && stationId > 0);
    this.selectedStationIds.set([...new Set(stationIds)]);
    if (!this.navigationPartnerId()) {
      this.partnerSelection.set([]);
      this.partnerSelectionInitialized = true;
    }
    this.loadPartnerOptions();
    this.loadPartnerLedger();
  }

  retryLoadFuelStations(): void {
    this.loadStationOptions();
  }

  onPreviousPeriod(): void {
    this.dateFilterComponent?.navigatePreviousPeriod(1, this.fromDate());
  }

  onNextPeriod(): void {
    this.dateFilterComponent?.navigateNextPeriod(1, this.toDate() || this.fromDate());
  }

  groupKey(group: ClientPartnerLedgerGroup): string {
    return `${group.partner_id}`;
  }

  areAllPartnersSelected(): boolean {
    const selectedIds = new Set(this.partnerSelection());
    const options = this.partnerOptions();
    return options.length > 0 && options.every((option) => selectedIds.has(option.value ?? option.id));
  }

  isNavigationPartnerSelection(): boolean {
    const navigationPartnerId = this.navigationPartnerId();
    const selection = this.partnerSelection();
    return navigationPartnerId !== null && selection.length === 1 && selection[0] === navigationPartnerId;
  }

  hasSinglePartnerSelected(): boolean {
    return this.partnerSelection().filter((value): value is number => typeof value === 'number').length === 1;
  }

  accountTypeFilterLabel(): string {
    const selectedTypes = this.accountTypeSelection();
    if (selectedTypes.length !== 1) return 'All Account Types';
    return (
      this.accountTypeOptions.find((option) => (option.value ?? option.id) === selectedTypes[0])?.name ??
      'All Account Types'
    );
  }

  isExpanded(group: ClientPartnerLedgerGroup): boolean {
    return this.expandedGroups().has(this.groupKey(group));
  }

  toggleGroup(group: ClientPartnerLedgerGroup): void {
    const next = new Set(this.expandedGroups());
    const key = this.groupKey(group);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.expandedGroups.set(next);
  }

  private resolvePartnerIds(): number[] {
    const selection = this.partnerSelection().filter(
      (value): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0,
    );
    // Partial / navigation selection => filter those partners.
    // Empty or fully selected => [] means all partners on the API.
    if (this.isNavigationPartnerSelection()) {
      return selection;
    }
    if (selection.length === 0 || this.areAllPartnersSelected()) {
      return [];
    }
    return selection;
  }

  private sameIdList(left: number[], right: number[]): boolean {
    if (left.length !== right.length) return false;
    const rightSet = new Set(right);
    return left.every((id) => rightSet.has(id));
  }

  private loadPartnerLedger(): void {
    const requestId = ++this.loadRequestId;
    const industryIds = this.selectedStationIds();
    if (industryIds.length === 0) {
      this.groups.set([]);
      this.grandTotal.set({ ...EMPTY_TOTAL });
      this.expandedGroups.set(new Set());
      this.isLoading.set(false);
      return;
    }

    this.isLoading.set(true);
    // Clear immediately so previous partner filter rows do not flash while reloading.
    this.groups.set([]);
    this.grandTotal.set({ ...EMPTY_TOTAL });
    this.expandedGroups.set(new Set());

    this.partnerLedgerService
      .getPartnerLedger({
        industry_ids: industryIds,
        start_date: this.fromDate(),
        end_date: this.toDate(),
        include_draft: this.includeDraftEntries(),
        account_classifications: this.accountClassifications(),
        partner_ids: this.resolvePartnerIds(),
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.loadRequestId) return;
          this.isLoading.set(false);
          if (response?.status) {
            const groups = response.data ?? [];
            this.groups.set(groups);
            this.grandTotal.set(response.grand_total ?? { ...EMPTY_TOTAL });
            const groupKeys = groups.map((group) => this.groupKey(group));
            this.expandedGroups.set(this.unfoldAll() ? new Set(groupKeys) : new Set());
          } else {
            this.groups.set([]);
            this.grandTotal.set({ ...EMPTY_TOTAL });
            this.toastService.error(response?.message || 'Failed to load partner ledger');
          }
        },
        error: (error) => {
          if (requestId !== this.loadRequestId) return;
          this.isLoading.set(false);
          this.groups.set([]);
          this.grandTotal.set({ ...EMPTY_TOTAL });
          this.toastService.error(error?.error?.message || 'Failed to load partner ledger');
        },
      });
  }

  private loadStationOptions(): void {
    this.isStationLoading.set(true);
    this.stationLoadFailed.set(false);
    this.topbarService
      .getAccessIndustryList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isStationLoading.set(false);
          if (!response?.status) {
            this.stationOptions.set([]);
            this.selectedStationIds.set([]);
            this.stationLoadFailed.set(true);
            this.toastService.error(response?.message || 'Failed to load fuel stations');
            return;
          }

          const stations = response.industries ?? [];
          const options = stations
            .map((station) => {
              const id = Number(station.industry_id);
              return {
                id,
                value: id,
                name: station.industry_name ?? '',
              };
            })
            .filter((station) => Number.isSafeInteger(station.id) && station.id > 0 && station.name);

          this.stationOptions.set(options);

          const preferredStationId = Number(
            this.authService.getStoredIndustryId() ?? response.selected_industry?.industry_id,
          );
          const selectedId = options.some((station) => (station.value ?? station.id) === preferredStationId)
            ? preferredStationId
            : null;
          this.selectedStationIds.set(selectedId ? [selectedId] : []);
          this.loadPartnerOptions();
          this.loadPartnerLedger();
        },
        error: (error) => {
          this.isStationLoading.set(false);
          this.stationLoadFailed.set(true);
          this.stationOptions.set([]);
          this.selectedStationIds.set([]);
          this.toastService.error(error?.error?.message || 'Failed to load fuel stations');
        },
      });
  }

  private loadPartnerOptions(): void {
    const requestId = ++this.partnerOptionsRequestId;
    const industryIds = this.selectedStationIds();
    if (industryIds.length === 0) {
      this.partnerOptions.set([]);
      if (!this.navigationPartnerId()) {
        this.partnerSelection.set([]);
        this.partnerSelectionInitialized = false;
      }
      this.isLoadingPartners.set(false);
      return;
    }

    this.isLoadingPartners.set(true);
    this.partnerLedgerService
      .getPartnerOptions({ industry_ids: industryIds })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.partnerOptionsRequestId) return;
          this.isLoadingPartners.set(false);
          if (response?.status) {
            const options = (response.data ?? []).map((partner) => ({
              id: partner.id,
              value: partner.id,
              name: partner.name || 'Unnamed partner',
            }));
            this.partnerOptions.set(options);
            if (!this.partnerSelectionInitialized) {
              this.partnerSelection.set([]);
              this.partnerSelectionInitialized = true;
            }
          } else {
            this.partnerOptions.set([]);
            this.toastService.error(response?.message || 'Failed to load partners');
          }
        },
        error: (error) => {
          if (requestId !== this.partnerOptionsRequestId) return;
          this.isLoadingPartners.set(false);
          this.partnerOptions.set([]);
          this.toastService.error(error?.error?.message || 'Failed to load partners');
        },
      });
  }

  private parseNavigationPartnerId(rawPartnerId: string | null): number | null {
    if (!rawPartnerId || !/^\d+$/.test(rawPartnerId)) return null;
    const partnerId = Number(rawPartnerId);
    return Number.isSafeInteger(partnerId) && partnerId > 0 ? partnerId : null;
  }
}
