import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { skip, take } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonDropdownOption, CommonDropdownValue } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { DateRangeFilterComponent } from '../../../../shared/components/date-range-filter/date-range-filter.component';
import { DateRangeUtcResult, computeDateFilterRange } from '../../../../shared/utils/date.util';
import { EntityLinkOrigin, readEntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import {
  AdminPartnerLedgerAccountClassification,
  AdminPartnerLedgerGroup,
  AdminPartnerLedgerGrandTotal,
  AdminPartnerLedgerTransaction,
} from './partner-ledger.model';
import { AdminPartnerLedgerService } from './partner-ledger.service';

const EMPTY_TOTAL: AdminPartnerLedgerGrandTotal = {
  initial_balance: 0,
  total_debit: 0,
  total_credit: 0,
  balance: 0,
  closing_balance: 0,
};
const INITIAL_DATE_RANGE = computeDateFilterRange('this_month');

@Component({
  selector: 'app-admin-partner-ledger',
  templateUrl: './partner-ledger.component.html',
  styleUrls: ['./partner-ledger.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPartnerLedgerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly partnerLedgerService = inject(AdminPartnerLedgerService);
  private readonly toastService = inject(ToastService);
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
  readonly downloadingPartnerId = signal<number | null>(null);
  readonly previewTitle = signal('Document Preview');
  readonly previewHtml = signal<SafeHtml | null>(null);
  readonly selectedPreviewMoveId = signal<number | null>(null);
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
  readonly accountClassifications = signal<AdminPartnerLedgerAccountClassification[]>([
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
  readonly groups = signal<AdminPartnerLedgerGroup[]>([]);
  readonly grandTotal = signal<AdminPartnerLedgerGrandTotal>({ ...EMPTY_TOTAL });
  readonly expandedGroups = signal<Set<string>>(new Set());
  readonly navigationPartnerId = signal<number | null>(null);

  ngOnInit(): void {
    this.origin = readEntityLinkOrigin(this.router);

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

    this.loadPartnerOptions();
    this.loadPartnerLedger();
  }

  backToOrigin(): void {
    const origin = this.origin;
    if (!origin?.commands?.length) return;
    void this.router.navigate(origin.commands);
  }

  openTransactionPreview(transaction: AdminPartnerLedgerTransaction): void {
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

  downloadPartnerLedgerReport(group: AdminPartnerLedgerGroup, event?: Event): void {
    event?.stopPropagation();
    const partnerId = group.partner_id;
    if (!partnerId || this.downloadingPartnerId() !== null) return;

    this.downloadingPartnerId.set(partnerId);
    this.partnerLedgerService
      .downloadPartnerLedgerReport({
        partner_id: partnerId,
        start_date: this.fromDate(),
        end_date: this.toDate(),
        include_draft: this.includeDraftEntries(),
        account_classifications: this.accountClassifications(),
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.downloadingPartnerId.set(null);
          const safeName = (group.partner_name || `Partner_${partnerId}`).replace(/[/\\?%*:|"<>]/g, '_');
          this.savePdfBlob(blob, `${safeName}_Partner_Ledger.pdf`);
        },
        error: () => {
          this.downloadingPartnerId.set(null);
          this.toastService.error('Failed to download partner ledger PDF');
        },
      });
  }

  isDownloadingPartnerReport(partnerId: number): boolean {
    return this.downloadingPartnerId() === partnerId;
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
      .filter((value): value is AdminPartnerLedgerAccountClassification => typeof value === 'string');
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

  onPreviousPeriod(): void {
    this.dateFilterComponent?.navigatePreviousPeriod(1, this.fromDate());
  }

  onNextPeriod(): void {
    this.dateFilterComponent?.navigateNextPeriod(1, this.toDate() || this.fromDate());
  }

  groupKey(group: AdminPartnerLedgerGroup): string {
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

  isExpanded(group: AdminPartnerLedgerGroup): boolean {
    return this.expandedGroups().has(this.groupKey(group));
  }

  toggleGroup(group: AdminPartnerLedgerGroup): void {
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
    this.isLoading.set(true);
    // Clear immediately so previous partner filter rows do not flash while reloading.
    this.groups.set([]);
    this.grandTotal.set({ ...EMPTY_TOTAL });
    this.expandedGroups.set(new Set());

    this.partnerLedgerService
      .getAdminPartnerLedger({
        start_date: this.fromDate(),
        end_date: this.toDate(),
        include_draft: this.includeDraftEntries(),
        partner_ids: this.resolvePartnerIds(),
        account_classifications: this.accountClassifications(),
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

  private loadPartnerOptions(): void {
    const requestId = ++this.partnerOptionsRequestId;
    this.isLoadingPartners.set(true);
    this.partnerLedgerService
      .getAdminPartnerOptions()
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
