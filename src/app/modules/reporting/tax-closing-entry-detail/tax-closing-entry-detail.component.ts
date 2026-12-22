import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { TaxClosingEntryFormData } from '../vat-report/vat-report.model';
import { VatReportService } from '../vat-report/vat-report.service';

@Component({
  selector: 'app-tax-closing-entry-detail',
  standalone: false,
  templateUrl: './tax-closing-entry-detail.component.html',
  styleUrl: './tax-closing-entry-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxClosingEntryDetailComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly vatReportService = inject(VatReportService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly authService = inject(AuthService);

  readonly entry = signal<TaxClosingEntryFormData | null>(null);
  readonly isLoading = signal(false);
  readonly isConfirming = signal(false);
  readonly isResettingToDraft = signal(false);

  reportType: 'vat' | 'gst' = 'vat';
  statementId: number | null = null;
  moveId: number | null = null;
  statementName: string | null = null;
  closingMoveName: string | null = null;
  isRefund = false;

  get isGst(): boolean {
    return this.reportType === 'gst';
  }

  get breadcrumbLabel(): string {
    return this.isGst ? 'GST Reporting' : 'VAT Reporting';
  }

  get reportUrl(): string {
    return this.isGst ? '/reporting/gst' : '/reporting/vat';
  }

  get statementsListUrl(): string {
    return this.isGst ? '/reporting/gst-statements' : '/reporting/vat-statements';
  }

  get statementUrl(): string {
    const id = this.statementId || this.entry()?.tax_statement_id;
    return this.isGst ? `/reporting/gst-statement/${id}` : `/reporting/vat-statement/${id}`;
  }

  ngOnInit(): void {
    const routeType = this.route.snapshot.data['type'] as 'vat' | 'gst' | undefined;
    this.reportType = routeType || (this.router.url.includes('/gst-statement') ? 'gst' : 'vat');

    const navState = (this.router.getCurrentNavigation()?.extras.state ?? history.state) as Record<string, unknown> | undefined;
    if (navState) {
      if (navState['reportType'] === 'gst' || navState['reportType'] === 'vat') {
        this.reportType = navState['reportType'];
      }
      if ('statementId' in navState) this.statementId = Number(navState['statementId']) || null;
      if ('statementName' in navState) this.statementName = (navState['statementName'] as string | null) ?? null;
      if ('closingMoveName' in navState) this.closingMoveName = (navState['closingMoveName'] as string | null) ?? null;
      if ('isRefund' in navState) this.isRefund = Boolean(navState['isRefund']);
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const idParam = Number(params.get('id'));
      const moveIdParam = Number(params.get('moveId'));

      if (idParam && Number.isFinite(idParam)) {
        this.statementId = idParam;
      }

      if (moveIdParam && Number.isFinite(moveIdParam) && moveIdParam > 0) {
        this.moveId = moveIdParam;
        this.loadClosingEntry(moveIdParam);
      } else if (this.statementId) {
        this.loadClosingEntryByStatement(this.statementId);
      }
    });
  }

  loadClosingEntry(moveId: number): void {
    this.isLoading.set(true);
    this.vatReportService
      .getClosingEntryForm(moveId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false || !response.data) {
            this.toastService.error(response.message?.trim() || 'Failed to load closing entry details');
            return;
          }
          this.entry.set(response.data);
          this.moveId = response.data.id;
          if (!this.statementName && response.data.tax_statement_name) {
            this.statementName = response.data.tax_statement_name;
          }
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load closing entry details');
        },
      });
  }

  loadClosingEntryByStatement(statementId: number): void {
    this.isLoading.set(true);
    this.vatReportService
      .getClosingEntryForm(statementId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false || !response.data) {
            this.toastService.error(response.message?.trim() || 'Failed to load closing entry details');
            return;
          }
          this.entry.set(response.data);
          this.moveId = response.data.id;
          if (!this.statementName && response.data.tax_statement_name) {
            this.statementName = response.data.tax_statement_name;
          }
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load closing entry details');
        },
      });
  }

  getDetailTitle(): string {
    const item = this.entry();
    if (!item) return '';
    return item.name || this.closingMoveName || (this.isRefund ? `Refund Move #${item.id}` : `Closing Entry #${item.id}`);
  }

  canManage(): boolean {
    return this.isGst ? this.authService.canManageGstReport() : this.authService.canManageVatReport();
  }

  backToReport(): void {
    void this.router.navigate([this.reportUrl]);
  }

  backToStatementsList(): void {
    void this.router.navigate([this.statementsListUrl]);
  }

  backToStatement(): void {
    const id = this.statementId || this.entry()?.tax_statement_id;
    if (id) {
      void this.router.navigate([this.statementUrl]);
    } else {
      this.backToStatementsList();
    }
  }

  backToRefundsList(): void {
    const id = this.statementId || this.entry()?.tax_statement_id;
    const targetUrl = this.isGst ? `/reporting/gst-statement/${id}/refunds` : `/reporting/vat-statement/${id}/refunds`;
    void this.router.navigate([targetUrl], {
      state: {
        statementId: id,
        statementName: this.statementName,
        reportType: this.reportType,
      },
    });
  }

  isActionLoading(): boolean {
    return this.isConfirming() || this.isResettingToDraft();
  }

  isDraft(status: string | null | undefined): boolean {
    return (status || '').trim().toLowerCase() === 'draft';
  }

  isConfirmed(status: string | null | undefined): boolean {
    const s = (status || '').trim().toLowerCase();
    return s === 'confirm' || s === 'confirmed' || s === 'posted';
  }

  getStateLabel(state: string | null | undefined): string {
    return this.commonHelper.getStateLabel(state);
  }

  getStatusTone(state: string | null | undefined): string {
    return this.commonHelper.getStatusTone(state);
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getJournalTotalDebit(): number {
    return (this.entry()?.journal_items ?? []).reduce(
      (total, item) => total + this.commonHelper.toNumber(item.debit),
      0,
    );
  }

  getJournalTotalCredit(): number {
    return (this.entry()?.journal_items ?? []).reduce(
      (total, item) => total + this.commonHelper.toNumber(item.credit),
      0,
    );
  }

  confirmClosingEntry(): void {
    const entryData = this.entry();
    const moveId = Number(entryData?.id ?? this.moveId);
    if (!entryData || !Number.isFinite(moveId) || moveId <= 0 || this.isActionLoading()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Confirm Closing Entry';
    modalRef.componentInstance.message = 'Are you sure you want to confirm this closing entry?';
    modalRef.componentInstance.confirmLabel = 'Confirm';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'primary';
    modalRef.componentInstance.iconName = 'check';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) {
          this.executeConfirmClosingEntry(moveId);
        }
      })
      .catch(() => {});
  }

  resetToDraft(): void {
    const entryData = this.entry();
    const moveId = Number(entryData?.id ?? this.moveId);
    if (!entryData || !Number.isFinite(moveId) || moveId <= 0 || this.isActionLoading()) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
    });
    modalRef.componentInstance.title = 'Reset to Draft';
    modalRef.componentInstance.message = 'Are you sure you want to reset this closing entry to draft?';
    modalRef.componentInstance.confirmLabel = 'Reset to Draft';
    modalRef.componentInstance.cancelLabel = 'Cancel';
    modalRef.componentInstance.variant = 'warning';
    modalRef.componentInstance.iconName = 'refresh-cw';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) {
          this.executeResetToDraft(moveId);
        }
      })
      .catch(() => {});
  }

  private executeConfirmClosingEntry(moveId: number): void {
    this.isConfirming.set(true);
    this.vatReportService
      .confirmClosingEntry(moveId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isConfirming.set(false);
          this.toastService.success(response?.message || 'Closing entry confirmed successfully');
          this.loadClosingEntry(moveId);
        },
        error: (error: Error) => {
          this.isConfirming.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to confirm closing entry');
        },
      });
  }

  private executeResetToDraft(moveId: number): void {
    this.isResettingToDraft.set(true);
    this.vatReportService
      .resetClosingEntryToDraft(moveId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isResettingToDraft.set(false);
          this.toastService.success(response?.message || 'Closing entry reset to draft successfully');
          this.loadClosingEntry(moveId);
        },
        error: (error: Error) => {
          this.isResettingToDraft.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to reset closing entry to draft');
        },
      });
  }
}
