import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { ENTITY_LINK_ORIGIN_KEY } from '../../../shared/utils/entity-route.util';
import { AddGstPaymentModalComponent } from './add-gst-payment-modal/add-gst-payment-modal.component';
import { AddGstRefundModalComponent } from './add-gst-refund-modal/add-gst-refund-modal.component';
import { AddGstAdjustmentModalComponent } from './add-gst-adjustment-modal/add-gst-adjustment-modal.component';
import { PayVatStatementPayload, UnifiedVatLedgerListItem, VatStatementActionPayload, VatStatementFormData } from '../vat-report/vat-report.model';
import { GstReportService } from '../gst-report/gst-report.service';

@Component({
  selector: 'app-gst-statement',
  templateUrl: './gst-statement.component.html',
  styleUrls: ['./gst-statement.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GstStatementComponent implements OnInit {
  private readonly gstReportService = inject(GstReportService);
  private readonly modalService = inject(NgbModal);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statementId = signal<number | null>(null);
  readonly statementIds = signal<number[]>([]);
  readonly statement = signal<VatStatementFormData | null>(null);

  readonly isLoading = signal(false);
  readonly isInReviewing = signal(false);
  readonly isValidating = signal(false);
  readonly isSubmitting = signal(false);
  readonly isResettingToDraft = signal(false);
  readonly isActionLoading = computed(
    () => this.isInReviewing() || this.isValidating() || this.isSubmitting() || this.isResettingToDraft(),
  );

  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);

  private readonly filteredLines = computed(() => {
    const term = this.searchQuery().trim().toLowerCase();
    const lines = (this.statement()?.lines ?? []).filter((line) => {
      const ref = (line.move_name || '').toUpperCase();
      // Tax refund, adjustment and closing entries all belong to the statement
      // ledger so it stays in sync with the parent report ledger.
      // Closing entry and payment items (tax netting, Tax Payable clearing and the
      // Cash/Bank payment line) must stay visible in the ledger.
      if (line.is_entry || line.is_payment || line.is_closing) return true;
      return (
        !ref.startsWith('TAX/CLOSING/') &&
        !ref.startsWith('TAX-PAY/') &&
        !ref.startsWith('TAX/')
      );
    });
    if (!term) return lines;
    return lines.filter((line) =>
      [line.move_name, line.account_name, line.name].some((value) => value?.toLowerCase().includes(term)),
    );
  });

  readonly totalRecords = computed(() => this.filteredLines().length);

  readonly ledgerList = computed(() => {
    const size = this.pageSize();
    if (size === this.allPageSize) return this.filteredLines();
    const start = (this.currentPage() - 1) * size;
    return this.filteredLines().slice(start, start + size);
  });

  readonly emptyListMessage = computed(() =>
    this.searchQuery().trim()
      ? 'No entries match your search criteria'
      : 'No ledger entries recorded for this statement',
  );

  private get status(): string {
    return this.statement()?.status?.toLowerCase().trim() ?? 'draft';
  }

  ngOnInit(): void {
    const stateIds = history.state?.statementIds;
    if (Array.isArray(stateIds) && stateIds.length) {
      this.statementIds.set(stateIds);
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = Number(params.get('id'));
      if (id && Number.isFinite(id)) {
        this.statementId.set(id);
        this.loadStatementForm(id);
        this.ensureStatementIds();
      } else {
        this.toastService.error('Invalid GST Statement ID');
        this.goBack();
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/reporting/gst']);
  }

  navigateToStatementsList(): void {
    this.router.navigate(['/reporting/gst-statements']);
  }

  openClosingEntry(moveId: number | null | undefined): void {
    if (!moveId) return;
    const stmt = this.statement();
    const stmtId = this.statementId() || stmt?.id || stmt?.statement_id;
    void this.router.navigate(['/reporting/gst-statement', stmtId, 'closing-entry', moveId], {
      state: {
        statementId: stmtId,
        statementName: stmt?.name || `GST Statement #${stmtId}`,
        reportType: 'gst',
        closingMoveName: stmt?.closing_move_name,
      },
    });
  }

  /** Opens the record (invoice, bill, journal entry or statement entry) behind a ledger row. */
  openLedgerRecord(item: UnifiedVatLedgerListItem): void {
    const moveId = Number(item.move_id);
    if (!Number.isFinite(moveId) || moveId <= 0) return;

    // Moves generated by the statement (closing, tax payment, adjustment) open the
    // statement's closing-entry record, exactly like the GST/VAT report ledger.
    if (this.isStatementMove(item)) {
      this.openClosingEntry(moveId);
      return;
    }

    const moveType = (item.move_type ?? '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
    if (['invoice', 'out invoice'].includes(moveType)) {
      void this.router.navigate(['/client-customers', 'invoices', 'details', moveId], {
        state: this.ledgerLinkState(),
      });
      return;
    }
    if (['bill', 'in bill', 'vendor bill', 'in invoice'].includes(moveType)) {
      void this.router.navigate(['/client-vendor', 'bills', 'details', moveId], {
        state: this.ledgerLinkState(),
      });
      return;
    }

    // Journal entries (and anything unclassified) open their journal-items record.
    void this.router.navigate(['/client-accounting', 'journal-entries', 'details', moveId], {
      state: this.ledgerLinkState(),
    });
  }

  canOpenLedgerRecord(item: UnifiedVatLedgerListItem): boolean {
    return Number(item.move_id) > 0;
  }

  private isStatementMove(item: UnifiedVatLedgerListItem): boolean {
    if (item.is_entry === true || item.is_closing === true || item.is_payment === true) return true;
    const moveName = (item.move_name ?? '').trim().toUpperCase();
    return ['TAX/', 'TAX-PAY/', 'TAX-REFUND/', 'TAX-ADJ/'].some((prefix) => moveName.startsWith(prefix));
  }

  private ledgerLinkState(): Record<string, unknown> {
    const stmt = this.statement();
    const stmtId = this.statementId() || stmt?.id || stmt?.statement_id;
    return {
      [ENTITY_LINK_ORIGIN_KEY]: {
        label: 'GST Statement',
        commands: stmtId ? ['/reporting/gst-statement', stmtId] : ['/reporting/gst-statements'],
        iconSrc: 'assets/configuration/client-vat.png',
      },
    };
  }

  openPayment(paymentOrMoveId?: number | null): void {
    const stmt = this.statement();
    const stmtId = this.statementId() || stmt?.id || stmt?.statement_id;
    const targetId = stmt?.payment_id || paymentOrMoveId;
    if (!targetId) return;

    void this.router.navigate(['/client-vendor', 'payments', 'details', targetId], {
      state: {
        statementId: stmtId,
        statementName: stmt?.name || `GST Statement #${stmtId}`,
        returnUrl: `/reporting/gst-statement/${stmtId}`,
        reportType: 'gst',
      },
    });
  }

  openRefund(): void {
    const stmt = this.statement();
    if (!stmt) return;
    const stmtId = this.statementId() || stmt?.id || stmt?.statement_id;
    if (!stmtId) return;

    const count = stmt.refund_count ?? 0;
    const singlePaymentId = stmt.refund_payment_id;
    const singleMoveId = stmt.refund_move_id;

    if (count === 1 && singlePaymentId) {
      void this.router.navigate(['/client-vendor', 'payments', 'details', singlePaymentId], {
        state: {
          statementId: stmtId,
          statementName: stmt?.name || `GST Statement #${stmtId}`,
          returnUrl: `/reporting/gst-statement/${stmtId}`,
          reportType: 'gst',
          isRefund: true,
        },
      });
      return;
    }

    if (count === 1 && singleMoveId) {
      void this.router.navigate(['/reporting/gst-statement', stmtId, 'closing-entry', singleMoveId], {
        state: {
          statementId: stmtId,
          statementName: stmt?.name || `GST Statement #${stmtId}`,
          reportType: 'gst',
          isRefund: true,
        },
      });
      return;
    }

    void this.router.navigate(['/reporting/gst-statement', stmtId, 'refunds'], {
      state: {
        statementId: stmtId,
        statementName: stmt?.name || `GST Statement #${stmtId}`,
        reportType: 'gst',
      },
    });
  }

  canNavigatePrevious(): boolean {
    const ids = this.statementIds(), id = this.statementId();
    return Boolean(id && ids.indexOf(id) > 0);
  }

  canNavigateNext(): boolean {
    const ids = this.statementIds(), id = this.statementId();
    const idx = id ? ids.indexOf(id) : -1;
    return idx >= 0 && idx < ids.length - 1;
  }

  onPreviousStatement(): void {
    this.navigateAdjacent(-1);
  }

  onNextStatement(): void {
    this.navigateAdjacent(1);
  }

  private navigateAdjacent(step: -1 | 1): void {
    const ids = this.statementIds(), id = this.statementId();
    const targetId = ids[ids.indexOf(id ?? 0) + step];
    if (targetId) {
      void this.router.navigate(['/reporting/gst-statement', targetId], {
        state: { statementIds: ids },
      });
    }
  }

  private ensureStatementIds(): void {
    if (this.statementIds().length) return;
    this.gstReportService
      .getVatStatementList({ page: 1, limit: 1000, from_date: null, to_date: null, industry_id: null })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        if (res?.status && Array.isArray(res.data)) {
          this.statementIds.set(res.data.map((item) => item.id));
        }
      });
  }

  getStatusTone(status?: string | null): string {
    const s = status?.toLowerCase().trim();
    if (s === 'in review' || s === 'in_review') return 'in-review';
    if (s === 'reviewed') return 'reviewed';
    if (['paid', 'submitted', 'posted', 'confirmed'].includes(s || '')) return 'submitted';
    if (s === 'cancel' || s === 'cancelled') return 'cancel';
    return 'draft';
  }

  getStateLabel(status?: string | null): string {
    return status ? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Draft';
  }

  isDraft(): boolean { return this.status === 'draft'; }
  isInReview(): boolean { return this.status === 'in review' || this.status === 'in_review'; }
  isReviewed(): boolean { return this.status === 'reviewed'; }
  isSubmitted(): boolean { return this.status === 'submitted'; }
  isPaid(): boolean { return ['paid', 'posted', 'confirmed'].includes(this.status); }
  isCancelled(): boolean { return this.status === 'cancel' || this.status === 'cancelled'; }
  hasActions(): boolean { return this.isDraft() || this.isInReview() || this.isReviewed(); }
  canAddPayment(): boolean {
    const netPayable = this.statement()?.summary?.net_payable_vat ?? 0;
    return this.isSubmitted() && !this.isPaid() && !this.isCancelled() && netPayable > 0;
  }
  canAddRefund(): boolean { return !this.isSubmitted() && !this.isPaid() && !this.isCancelled(); }
  canAddAdjustment(): boolean { return !this.isSubmitted() && !this.isPaid() && !this.isCancelled(); }

  markInReview(): void {
    const id = this.statementId();
    if (!id || this.isActionLoading()) return;

    this.isInReviewing.set(true);
    this.gstReportService
      .markInReviewVatStatement({ statement_id: id })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isInReviewing.set(false);
          this.toastService.success(res?.message || 'GST statement marked in review successfully');
          this.loadStatementForm(id);
        },
        error: (err) => {
          this.isInReviewing.set(false);
          this.toastService.error(err?.error?.message || 'Failed to mark GST statement in review');
        },
      });
  }

  validateStatement(): void {
    const id = this.statementId();
    if (!id || this.isActionLoading()) return;

    const payable = Number(this.statement()?.summary?.net_payable_vat ?? 0);
    if (payable > 0) {
      this.openPaymentSelectionBeforeValidate(id, payable);
      return;
    }

    this.validateStatementRequest(id);
  }

  private openPaymentSelectionBeforeValidate(id: number, payable: number): void {
    const stmt = this.statement();
    const modal = this.modalService.open(AddGstPaymentModalComponent, { centered: true, backdrop: 'static' });
    Object.assign(modal.componentInstance, {
      statementId: id,
      statementName: stmt?.name || `GST Statement #${id}`,
      remainingBalance: payable,
      netPayableVat: payable,
      selectionOnly: true,
      selectionHeading: 'Validate & Pay',
    });

    modal.result
      .then((payment: PayVatStatementPayload | false) => {
        if (!payment) return;
        this.validateStatementRequest(id, payment);
      })
      .catch(() => {});
  }

  private validateStatementRequest(id: number, payment?: PayVatStatementPayload): void {
    this.isValidating.set(true);

    const payload: VatStatementActionPayload = { statement_id: id };
    if (payment) {
      payload.payment_type_id = payment.payment_type_id ?? null;
      payload.payment_account_id = payment.payment_account_id ?? null;
      payload.payment_date = payment.payment_date ?? null;
      payload.payment_method_name = payment.payment_method_name ?? null;
      payload.remarks = payment.remarks || undefined;
    }

    this.gstReportService
      .validateVatStatement(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isValidating.set(false);
          this.toastService.success(res?.message || 'GST statement validated successfully');
          this.loadStatementForm(id);
        },
        error: (err) => {
          this.isValidating.set(false);
          this.toastService.error(err?.error?.message || 'Failed to validate GST statement');
        },
      });
  }

  submitStatement(): void {
    const id = this.statementId();
    if (!id || this.isActionLoading()) return;

    this.openSubmitConfirmation(id);
  }

  private openSubmitConfirmation(id: number): void {
    const modal = this.modalService.open(ConfirmModalComponent, { centered: true, backdrop: 'static' });
    Object.assign(modal.componentInstance, {
      title: 'Submit GST Statement',
      message:
        '<strong>Important: please review carefully before submitting</strong><br><br>' +
        'Once this GST statement is submitted, it will be permanently locked and filed.<br><br>' +
        'All associated sales invoices, vendor bills, payments, and adjustments for this tax period will be frozen and cannot be edited, or deleted.<br><br>' +
        'This statement cannot be reverted to draft, reset, or cancelled under any circumstances.<br><br>' +
        'All calculated figures—including Input GST, Output GST, and Net Payable/Credit—will be finalized for official tax reporting.<br><br>' +
        'The tax payment recorded during validation (if any) will be finalized with this submission.<br><br>' +
        'Please ensure all ledger transactions and totals have been thoroughly verified before proceeding.',
      confirmLabel: 'Submit',
      cancelLabel: 'Cancel',
      variant: 'warning',
      iconName: 'alert-triangle',
    });

    modal.result
      .then((ok) => {
        if (!ok) return;
        this.submitStatementRequest(id);
      })
      .catch(() => {});
  }

  private submitStatementRequest(id: number): void {
    this.isSubmitting.set(true);
    this.gstReportService
      .submitVatStatement({ statement_id: id })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.toastService.success(res?.message || 'GST statement submitted successfully');
          this.loadStatementForm(id);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.toastService.error(err?.error?.message || 'Failed to submit GST statement');
        },
      });
  }

  resetToDraft(): void {
    const id = this.statementId();
    if (!id || this.isDraft() || this.isActionLoading()) return;

    const modal = this.modalService.open(ConfirmModalComponent, { centered: true, backdrop: 'static' });
    Object.assign(modal.componentInstance, {
      title: 'Reset to Draft',
      message: 'Are you sure you want to reset this GST statement to draft?',
      confirmLabel: 'Reset to Draft',
      cancelLabel: 'Cancel',
      variant: 'warning',
      iconName: 'alert-triangle',
    });

    modal.result
      .then((ok) => {
        if (!ok) return;
        this.isResettingToDraft.set(true);
        this.gstReportService
          .resetVatStatementToDraft({ statement_id: id })
          .pipe(take(1), takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res) => {
              this.isResettingToDraft.set(false);
              this.toastService.success(res?.message || 'GST statement reset to draft successfully');
              this.loadStatementForm(id);
            },
            error: (err) => {
              this.isResettingToDraft.set(false);
              this.toastService.error(err?.error?.message || 'Failed to reset GST statement to draft');
            },
          });
      })
      .catch(() => {});
  }

  openAddPaymentModal(): void {
    const stmt = this.statement(), id = this.statementId();
    if (!id || !stmt || this.isActionLoading() || !this.canAddPayment()) return;

    const modal = this.modalService.open(AddGstPaymentModalComponent, { centered: true, backdrop: 'static' });
    Object.assign(modal.componentInstance, {
      statementId: id,
      statementName: stmt.name || `GST Statement #${id}`,
      netPayableVat: stmt.summary.net_payable_vat ?? 0,
    });
    modal.result.then((saved) => saved && this.loadStatementForm(id)).catch(() => {});
  }

  openAddRefundModal(): void {
    const stmt = this.statement(), id = this.statementId();
    if (!id || !stmt || this.isActionLoading() || !this.canAddRefund()) return;

    const modal = this.modalService.open(AddGstRefundModalComponent, { centered: true, backdrop: 'static' });
    Object.assign(modal.componentInstance, {
      statementId: id,
      statementName: stmt.name || `GST Statement #${id}`,
      creditAmount: stmt.summary.available_refund_credit ?? stmt.summary.total_tax_credit ?? stmt.summary.previous_tax_credit ?? 0,
    });
    modal.result.then((saved) => saved && this.loadStatementForm(id)).catch(() => {});
  }

  openAddAdjustmentModal(): void {
    const stmt = this.statement(), id = this.statementId();
    if (!id || !stmt || this.isActionLoading() || !this.canAddAdjustment()) return;

    const modal = this.modalService.open(AddGstAdjustmentModalComponent, { centered: true, backdrop: 'static' });
    Object.assign(modal.componentInstance, {
      statementId: id,
      statementName: stmt.name || `GST Statement #${id}`,
    });
    modal.result.then((saved) => saved && this.loadStatementForm(id)).catch(() => {});
  }

  onSearchInput(searchWord: string): void {
    this.searchQuery.set(searchWord);
    this.currentPage.set(1);
  }

  onSearchSubmit(searchWord: string): void {
    this.onSearchInput(searchWord);
  }

  onSearchClear(): void {
    this.onSearchInput('');
  }

  onPageChange(pageNumber: number): void {
    this.currentPage.set(pageNumber);
  }

  onPageSizeChange(pageSizeValue: number): void {
    this.pageSize.set(pageSizeValue);
    this.currentPage.set(1);
  }

  private loadStatementForm(id: number): void {
    this.isLoading.set(true);
    this.gstReportService
      .getVatStatementForm(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status && res.data) {
            this.statement.set(res.data);
          } else {
            this.toastService.error(res?.message || 'Failed to load GST statement');
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.toastService.error(err?.error?.message || 'Failed to load GST statement');
        },
      });
  }
}
