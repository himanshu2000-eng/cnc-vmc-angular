import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import {
  CashFlowAccountItem,
  CashFlowComparisonPeriodInput,
  CashFlowComparisonPreset,
  CashFlowDifferenceItem,
  CashFlowReconciliationCheck,
  CashFlowRow,
  ClientCashFlowDrilldownData,
  ClientCashFlowStatementData,
} from './cash-flow-statement.model';
import { ClientCashFlowStatementService } from './cash-flow-statement.service';

export type CashFlowPeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_fy'
  | 'last_fy';

@Component({
  selector: 'app-client-cash-flow-statement',
  templateUrl: './cash-flow-statement.component.html',
  styleUrl: './cash-flow-statement.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientCashFlowStatementComponent implements OnInit {
  private readonly cashFlowService = inject(ClientCashFlowStatementService);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly inrFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  readonly fromDate = signal<string>(this.currentIndianFyStartIso());
  readonly fromDisplay = signal<string>(this.formatDisplayDate(this.fromDate()));
  readonly toDate = signal<string>(this.todayIso());
  readonly toDisplay = signal<string>(this.formatDisplayDate(this.toDate()));

  readonly comparisonPreset = signal<CashFlowComparisonPreset>('none');
  readonly comparisonPeriods = signal<number>(1);
  readonly customCompFromDate = signal<string>('');
  readonly customCompFromDisplay = signal<string>('');
  readonly customCompToDate = signal<string>('');
  readonly customCompToDisplay = signal<string>('');

  readonly includeUnposted = signal<boolean>(false);
  readonly hideZeroLines = signal<boolean>(false);

  readonly stationOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedStationIds = signal<number[]>([]);
  readonly isStationLoading = signal<boolean>(false);

  readonly isLoading = signal<boolean>(false);
  readonly isDownloadingPdf = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly report = signal<ClientCashFlowStatementData | null>(null);
  readonly expandedKeys = signal<Set<string>>(new Set());

  readonly isDrilldownOpen = signal<boolean>(false);
  readonly isDrilldownLoading = signal<boolean>(false);
  readonly drilldownData = signal<ClientCashFlowDrilldownData | null>(null);
  readonly activeDrilldownAccount = signal<CashFlowAccountItem | null>(null);

  private drilldownRequestSeq = 0;
  private reportRequestSeq = 0;
  private hasInitializedExpand = false;

  readonly comparisonPeriodInputs = computed<CashFlowComparisonPeriodInput[]>(() =>
    this.computeComparisonPeriods(
      this.fromDate(),
      this.toDate(),
      this.comparisonPreset(),
      this.comparisonPeriods(),
      this.customCompFromDate(),
      this.customCompToDate(),
    ),
  );

  readonly columns = computed(() => this.report()?.columns ?? []);
  readonly rows = computed(() => this.report()?.rows ?? []);

  readonly primaryCheck = computed(() => {
    const checks = this.report()?.reconciliation_check ?? [];
    return checks[0] ?? null;
  });

  readonly foldableRowKeys = computed<string[]>(() =>
    this.rows()
      .filter((row) => row.accounts && row.accounts.length > 0)
      .map((row) => row.key),
  );

  readonly isAllUnfolded = computed<boolean>(() => {
    const keys = this.foldableRowKeys();
    if (keys.length === 0) return false;
    const expanded = this.expandedKeys();
    return keys.every((key) => expanded.has(key));
  });

  readonly kpiSummary = computed(() => {
    const rows = this.rows();
    const pick = (key: string): number => Number(rows.find((r) => r.key === key)?.values?.[0] ?? 0);
    return {
      operatingCash: pick('total_operating_activities'),
      investingCash: pick('total_investing_activities'),
      financingCash: pick('total_financing_activities'),
      netCashFlow: pick('net_cash_flow'),
      closingCash: pick('closing_cash'),
    };
  });

  private static readonly DEFAULT_EXPANDED_MAX_LEVEL = 2;

  private static readonly CANONICAL_ROW_LABELS: Record<string, string> = {
    net_cash_from_operating_activities: 'Net Cash from Operating Activities',
    net_cash_from_investing_activities: 'Net Cash from Investing Activities',
    net_cash_from_financing_activities: 'Net Cash from Financing Activities',
    net_increase_decrease_in_cash: 'Net Increase / (Decrease) in Cash',
    net_increase_in_cash: 'Net Increase / (Decrease) in Cash',
    net_decrease_in_cash: 'Net Increase / (Decrease) in Cash',
    opening_cash: 'Opening Cash',
    opening_cash_balance: 'Opening Cash',
    closing_cash: 'Closing Cash',
    closing_cash_balance: 'Closing Cash',
    fx_effect: 'Effect of Exchange Rate Changes on Cash',
    effect_of_exchange_rate_changes_on_cash: 'Effect of Exchange Rate Changes on Cash',
    increase_decrease_in_accounts_receivable: 'Decrease / (Increase) in Accounts Receivable',
    decrease_increase_in_accounts_receivable: 'Decrease / (Increase) in Accounts Receivable',
    increase_decrease_in_inventory: 'Decrease / (Increase) in Inventory',
    decrease_increase_in_inventory: 'Decrease / (Increase) in Inventory',
    inventory: 'Inventory',
    other_operating_current_assets: 'Other Operating Current Assets',
    increase_decrease_in_other_operating_current_assets:
      'Decrease / (Increase) in Other Operating Current Assets',
    purchase_of_fixed_assets: 'Purchase of Fixed Assets',
    proceeds_from_sale_of_fixed_assets: 'Proceeds from Sale of Fixed Assets',
    proceeds_from_borrowings: 'Proceeds from Borrowings',
    repayment_of_borrowings: 'Repayments of Borrowings',
    capital_introduced: 'Capital Introduced',
    owner_drawings: 'Owner Drawings',
    drawings: 'Owner Drawings',
  };

  readonly showReconDetails = signal<boolean>(false);

  readonly selectedStationLabel = computed(() => {
    const ids = this.selectedStationIds();
    const options = this.stationOptions();
    if (ids.length === 0) return 'All Stations';
    const labels = ids
      .map((id) =>
        options.find((o) => String((o as unknown as { value?: unknown }).value) === String(id)),
      )
      .map((o) => (o as unknown as { label?: string } | undefined)?.label ?? '')
      .filter((label) => !!label);
    return labels.length > 0 ? labels.join(', ') : 'All Stations';
  });

  readonly recon = computed(() => {
    const chk = this.primaryCheck();
    if (!chk) return null;
    const raw = chk as unknown as Record<string, unknown>;
    const items = this.mapReconItems(raw);
    const difference = Number(chk.difference ?? 0);
    const hasReason = items.some((it) => !!(it.reason || it.classification));
    const status: 'reconciled' | 'not_reconciled' | 'classification_review' = hasReason
      ? 'classification_review'
      : Math.abs(difference) >= 0.005
        ? 'not_reconciled'
        : 'reconciled';
    return {
      openingCash: Number(chk.opening_cash ?? 0),
      netIncrease: this.firstNumber(raw['net_increase'], chk.net_cash_flow, 0),
      fxEffect: this.firstNumber(raw['fx_effect'], raw['fx_effect_amount'], 0),
      closingCash: Number(chk.closing_cash ?? 0),
      expectedClosingCash: Number(chk.expected_closing_cash ?? 0),
      difference,
      items,
      status,
      statusLabel:
        status === 'classification_review'
          ? 'Classification Review Required'
          : status === 'not_reconciled'
            ? 'Not Reconciled'
            : 'Reconciled',
    };
  });

  displayLabel(row: CashFlowRow): string {
    const direct = ClientCashFlowStatementComponent.CANONICAL_ROW_LABELS[this.normalizeKey(row?.key)];
    if (direct) return direct;
    const byLabel =
      ClientCashFlowStatementComponent.CANONICAL_ROW_LABELS[this.normalizeKey(row?.label)];
    return byLabel ?? (row?.label || row?.key || '');
  }

  normalizeKey(value: unknown): string {
    return String(value ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  isZeroAmount(value: number | null | undefined): boolean {
    return Math.abs(Number(value ?? 0)) < 0.005;
  }

  amountClass(value: number | null | undefined): string {
    if (this.isNegative(value)) return 'is-negative';
    if (this.isZeroAmount(value)) return 'is-zero';
    return '';
  }

  levelIndent(row: CashFlowRow): string {
    const level = Math.min(Math.max(Number(row?.level) || 1, 1), 6);
    return (level - 1) * 16 + 'px';
  }

  accountIndent(row: CashFlowRow): string {
    const level = Math.min(Math.max(Number(row?.level) || 1, 1), 6);
    return level * 16 + 12 + 'px';
  }

  toggleReconDetails(): void {
    this.showReconDetails.update((v) => !v);
  }

  openReconItem(item: CashFlowDifferenceItem): void {
    if (!item?.move_id) return;
    this.navigateToJournalEntry(item.move_id);
  }

  private firstNumber(...values: unknown[]): number {
    for (const value of values) {
      if (value === null || value === undefined || value === '') continue;
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
  }

  private mapReconItems(raw: Record<string, unknown>): CashFlowDifferenceItem[] {
    const source = raw['difference_items'] ?? raw['ambiguous_items'] ?? raw['reconciliation_items'];
    if (!Array.isArray(source)) return [];
    return source
      .filter((entry) => !!entry && typeof entry === 'object')
      .map((entry) => {
        const item = entry as Record<string, unknown>;
        return {
          move_id: this.toOptionalNumber(item['move_id'] ?? item['moveId']),
          move_name: this.toOptionalText(item['move_name'] ?? item['name'] ?? item['move_ref']),
          account_id: this.toOptionalNumber(item['account_id'] ?? item['accountId']),
          account_code: this.toOptionalText(item['account_code'] ?? item['code']),
          account_name: this.toOptionalText(item['account_name'] ?? item['account']),
          amount: this.toOptionalNumber(item['amount'] ?? item['difference'] ?? item['value']),
          reason: this.toOptionalText(item['reason'] ?? item['note'] ?? item['classification_reason']),
          classification: this.toOptionalText(item['classification'] ?? item['review_reason']),
        };
      });
  }

  private toOptionalNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private toOptionalText(value: unknown): string | null {
    const text = String(value ?? '').trim();
    return text.length > 0 ? text : null;
  }

  ngOnInit(): void {
    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stationId) => {
        // Follow the switcher: the filter defaults to the newly active station.
        const nextStationId = Number(stationId);
        this.selectedStationIds.set(
          Number.isSafeInteger(nextStationId) && nextStationId > 0 ? [nextStationId] : [],
        );
        this.closeDrilldown();
        this.hasInitializedExpand = false;
        this.expandedKeys.set(new Set());
        this.loadCashFlowStatement();
      });

    // Load the station list first so the initial filter can default to the active station.
    this.loadStationOptions(() => this.loadCashFlowStatement());
  }

  onStationFilterChange(stationIds: (number | string)[]): void {
    this.selectedStationIds.set(
      (stationIds ?? [])
        .map(Number)
        .filter((id) => Number.isFinite(id) && id > 0),
    );
    this.loadCashFlowStatement();
    if (this.isDrilldownOpen() && this.activeDrilldownAccount()) {
      this.openAccountDrilldown(this.activeDrilldownAccount()!);
    }
  }

  loadStationOptions(onLoaded?: () => void): void {
    this.isStationLoading.set(true);
    this.topbarService
      .getAccessIndustryList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStationLoading.set(false);
          const stations = res?.status ? res.industries ?? res.data ?? [] : [];
          const options: CommonDropdownOption[] = stations.map((station) => ({
            id: Number(station.industry_id),
            name: station.industry_name ?? '',
          }));
          this.stationOptions.set(options);
          this.applyDefaultStationSelection(options);
          onLoaded?.();
        },
        error: (err) => {
          this.isStationLoading.set(false);
          this.toastService.error(err?.error?.message || 'Failed to load fuel stations');
          onLoaded?.();
        },
      });
  }

  /** Only send the station filter when a selection exists; otherwise the API uses the active station. */
  private stationFilterPayload(): { industry_ids?: number[] } {
    const ids = this.selectedStationIds();
    return ids.length > 0 ? { industry_ids: ids } : {};
  }

  /** Default the filter to the fuel station currently selected in the topbar switcher. */
  private applyDefaultStationSelection(options: CommonDropdownOption[]): void {
    if (this.selectedStationIds().length > 0) return;
    const activeStationId = Number(this.topbarService.industryId() ?? 0);
    if (!Number.isSafeInteger(activeStationId) || activeStationId <= 0) return;
    if (!options.some((option) => Number(option.id) === activeStationId)) return;
    this.selectedStationIds.set([activeStationId]);
  }

  loadCashFlowStatement(): void {
    const from = this.fromDate();
    const to = this.toDate();
    if (!this.isValidIsoDate(from) || !this.isValidIsoDate(to)) {
      this.errorMessage.set('Please select valid From and To dates.');
      return;
    }
    if (from > to) {
      this.errorMessage.set('From date cannot be later than To date.');
      return;
    }

    const reqId = ++this.reportRequestSeq;
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const comp = this.comparisonPeriodInputs();
    this.cashFlowService
      .getCashFlowStatement({
        from_date: from,
        to_date: to,
        comparison_periods: comp.length > 0 ? comp : null,
        include_unposted: this.includeUnposted(),
        hide_zero_lines: this.hideZeroLines(),
        ...this.stationFilterPayload(),
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (reqId !== this.reportRequestSeq) return;
          this.isLoading.set(false);
          if (res?.status && res.data) {
            this.report.set(res.data);
            this.syncDefaultExpandedGroups(res.data.rows);
          } else {
            const msg = res?.message || 'Unable to load Cash Flow Statement.';
            this.errorMessage.set(msg);
            this.toastService.error(msg);
          }
        },
        error: () => {
          if (reqId !== this.reportRequestSeq) return;
          this.isLoading.set(false);
          const msg = 'Failed to fetch Cash Flow Statement.';
          this.errorMessage.set(msg);
          this.toastService.error(msg);
        },
      });
  }

  onFromDatePickerChange(value: string): void {
    if (!this.isValidIsoDate(value)) return;
    this.fromDate.set(value);
    this.fromDisplay.set(this.formatDisplayDate(value));
    if (this.toDate() >= value) {
      this.loadCashFlowStatement();
    } else {
      this.errorMessage.set('From date cannot be later than To date.');
    }
  }

  onFromDisplayInput(value: string): void {
    this.fromDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.fromDate.set(parsed);
      if (this.toDate() >= parsed) {
        this.loadCashFlowStatement();
      } else {
        this.errorMessage.set('From date cannot be later than To date.');
      }
    }
  }

  onFromDisplayBlur(): void {
    if (!this.parseDisplayDate(this.fromDisplay())) {
      this.fromDisplay.set(this.formatDisplayDate(this.fromDate()));
    }
  }

  onToDatePickerChange(value: string): void {
    if (!this.isValidIsoDate(value)) return;
    this.toDate.set(value);
    this.toDisplay.set(this.formatDisplayDate(value));
    if (value >= this.fromDate()) {
      this.loadCashFlowStatement();
    } else {
      this.errorMessage.set('From date cannot be later than To date.');
    }
  }

  onToDisplayInput(value: string): void {
    this.toDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.toDate.set(parsed);
      if (parsed >= this.fromDate()) {
        this.loadCashFlowStatement();
      } else {
        this.errorMessage.set('From date cannot be later than To date.');
      }
    }
  }

  onToDisplayBlur(): void {
    if (!this.parseDisplayDate(this.toDisplay())) {
      this.toDisplay.set(this.formatDisplayDate(this.toDate()));
    }
  }

  applyPeriodPreset(preset: CashFlowPeriodPreset): void {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    let from = this.fromDate();
    let to = this.todayIso();

    if (preset === 'this_month') {
      from = this.formatUtcDate(new Date(Date.UTC(y, m - 1, 1)));
    } else if (preset === 'last_month') {
      from = this.formatUtcDate(new Date(Date.UTC(y, m - 2, 1)));
      to = this.formatUtcDate(new Date(Date.UTC(y, m - 1, 0)));
    } else if (preset === 'this_quarter') {
      const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
      from = this.formatUtcDate(new Date(Date.UTC(y, qStartMonth - 1, 1)));
    } else if (preset === 'this_fy') {
      from = this.currentIndianFyStartIso();
    } else if (preset === 'last_fy') {
      const currentFyStartYear = m >= 4 ? y : y - 1;
      from = `${currentFyStartYear - 1}-04-01`;
      to = `${currentFyStartYear}-03-31`;
    }

    this.fromDate.set(from);
    this.fromDisplay.set(this.formatDisplayDate(from));
    this.toDate.set(to);
    this.toDisplay.set(this.formatDisplayDate(to));
    this.loadCashFlowStatement();
  }

  onComparisonPresetChange(value: string): void {
    const preset = value as CashFlowComparisonPreset;
    this.comparisonPreset.set(preset);
    if (preset === 'custom' && (!this.customCompFromDate() || !this.customCompToDate())) {
      const prevFrom = this.subtractYears(this.fromDate(), 1);
      const prevTo = this.subtractYears(this.toDate(), 1);
      this.customCompFromDate.set(prevFrom);
      this.customCompFromDisplay.set(this.formatDisplayDate(prevFrom));
      this.customCompToDate.set(prevTo);
      this.customCompToDisplay.set(this.formatDisplayDate(prevTo));
    }
    this.loadCashFlowStatement();
  }

  onComparisonPeriodsChange(value: string | number): void {
    const count = Math.min(3, Math.max(1, Number(value) || 1));
    this.comparisonPeriods.set(count);
    this.loadCashFlowStatement();
  }

  onCustomCompFromChange(value: string): void {
    if (!this.isValidIsoDate(value)) return;
    this.customCompFromDate.set(value);
    this.customCompFromDisplay.set(this.formatDisplayDate(value));
    if (this.comparisonPreset() === 'custom' && this.customCompToDate() >= value) {
      this.loadCashFlowStatement();
    }
  }

  onCustomCompFromDisplayInput(value: string): void {
    this.customCompFromDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.customCompFromDate.set(parsed);
      if (this.comparisonPreset() === 'custom' && this.customCompToDate() >= parsed) {
        this.loadCashFlowStatement();
      }
    }
  }

  onCustomCompFromDisplayBlur(): void {
    if (!this.parseDisplayDate(this.customCompFromDisplay())) {
      this.customCompFromDisplay.set(this.formatDisplayDate(this.customCompFromDate()));
    }
  }

  onCustomCompToChange(value: string): void {
    if (!this.isValidIsoDate(value)) return;
    this.customCompToDate.set(value);
    this.customCompToDisplay.set(this.formatDisplayDate(value));
    if (this.comparisonPreset() === 'custom' && value >= this.customCompFromDate()) {
      this.loadCashFlowStatement();
    }
  }

  onCustomCompToDisplayInput(value: string): void {
    this.customCompToDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.customCompToDate.set(parsed);
      if (this.comparisonPreset() === 'custom' && parsed >= this.customCompFromDate()) {
        this.loadCashFlowStatement();
      }
    }
  }

  onCustomCompToDisplayBlur(): void {
    if (!this.parseDisplayDate(this.customCompToDisplay())) {
      this.customCompToDisplay.set(this.formatDisplayDate(this.customCompToDate()));
    }
  }

  setIncludeUnposted(includeDrafts: boolean): void {
    if (this.includeUnposted() === includeDrafts) return;
    this.includeUnposted.set(includeDrafts);
    this.loadCashFlowStatement();
    if (this.isDrilldownOpen() && this.activeDrilldownAccount()) {
      this.openAccountDrilldown(this.activeDrilldownAccount()!);
    }
  }

  toggleHideZeroLines(): void {
    this.hideZeroLines.update((v) => !v);
    this.loadCashFlowStatement();
  }

  isGroupExpanded(row: CashFlowRow): boolean {
    return this.expandedKeys().has(row.key);
  }

  toggleGroupRow(row: CashFlowRow): void {
    if (!row.accounts?.length) return;
    this.expandedKeys.update((prev) => {
      const next = new Set(prev);
      if (next.has(row.key)) {
        next.delete(row.key);
      } else {
        next.add(row.key);
      }
      return next;
    });
  }

  toggleUnfoldAll(): void {
    const allKeys = this.foldableRowKeys();
    if (this.isAllUnfolded()) {
      this.expandedKeys.set(new Set());
    } else {
      this.expandedKeys.set(new Set(allKeys));
    }
  }

  openAccountDrilldown(acct: CashFlowAccountItem): void {
    this.activeDrilldownAccount.set(acct);
    this.isDrilldownOpen.set(true);
    this.isDrilldownLoading.set(true);
    this.drilldownData.set(null);

    const reqId = ++this.drilldownRequestSeq;
    this.cashFlowService
      .getAccountDrilldownItems({
        account_id: acct.account_id,
        drilldown_scope: acct.drilldown_scope || 'period',
        row_key: acct.row_key || null,
        from_date: this.fromDate(),
        to_date: this.toDate(),
        include_unposted: this.includeUnposted(),
        ...this.stationFilterPayload(),
        limit: 300,
        offset: 0,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (reqId !== this.drilldownRequestSeq) return;
          this.isDrilldownLoading.set(false);
          if (res?.status && res.data) {
            this.drilldownData.set(res.data);
          } else {
            this.toastService.error(res?.message || 'Unable to load account cash flow breakdown.');
          }
        },
        error: () => {
          if (reqId !== this.drilldownRequestSeq) return;
          this.isDrilldownLoading.set(false);
          this.toastService.error('Failed to load account cash flow items.');
        },
      });
  }

  closeDrilldown(): void {
    this.drilldownRequestSeq += 1;
    this.isDrilldownOpen.set(false);
    this.isDrilldownLoading.set(false);
    this.activeDrilldownAccount.set(null);
    this.drilldownData.set(null);
  }

  navigateToJournalEntry(moveId: number | null | undefined): void {
    if (!moveId) return;
    void this.router.navigate(['/client-accounting/journal-entries/details', moveId]);
  }

  printPdf(): void {
    if (this.isDownloadingPdf()) return;
    const comp = this.comparisonPeriodInputs();
    this.isDownloadingPdf.set(true);

    this.cashFlowService
      .downloadCashFlowStatementPdf({
        from_date: this.fromDate(),
        to_date: this.toDate(),
        comparison_periods: comp.length > 0 ? comp : null,
        include_unposted: this.includeUnposted(),
        hide_zero_lines: this.hideZeroLines(),
        unfold_all: this.isAllUnfolded(),
        expanded_keys: Array.from(this.expandedKeys()),
        ...this.stationFilterPayload(),
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isDownloadingPdf.set(false);
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `cash-flow-statement-${this.fromDate()}-to-${this.toDate()}.pdf`;
          anchor.click();
          URL.revokeObjectURL(url);
        },
        error: () => {
          this.isDownloadingPdf.set(false);
          this.toastService.error('Failed to export Cash Flow Statement PDF.');
        },
      });
  }

  drilldownScopeLabel(scope: string | null | undefined): string {
    if (scope === 'opening_cash') {
      return `Opening Balance (Before ${this.formatDisplayDate(this.fromDate())})`;
    }
    if (scope === 'closing_cash') {
      return `Closing Balance (Up to ${this.formatDisplayDate(this.toDate())})`;
    }
    return `Period: ${this.formatDisplayDate(this.fromDate())} – ${this.formatDisplayDate(this.toDate())}`;
  }

  formatCurrency(value: number | null | undefined): string {
    return this.inrFormatter.format(Number(value ?? 0));
  }

  isNegative(value: number | null | undefined): boolean {
    return Number(value ?? 0) < -0.005;
  }

  formatDisplayDate(iso: string | null | undefined): string {
    const cleaned = (iso ?? '').trim();
    if (!this.isValidIsoDate(cleaned)) return cleaned;
    const [y, m, d] = cleaned.split('-');
    return `${d}/${m}/${y}`;
  }

  private parseDisplayDate(ddmmyyyy: string): string | null {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((ddmmyyyy ?? '').trim());
    if (!match) return null;
    const iso = `${match[3]}-${match[2]}-${match[1]}`;
    return this.isValidIsoDate(iso) ? iso : null;
  }

  private syncDefaultExpandedGroups(rows: CashFlowRow[]): void {
    if (this.hasInitializedExpand) return;
    this.hasInitializedExpand = true;
    // Keep section/subsection headers open so the statement structure stays visible,
    // but default detailed (level 3+) account lines to collapsed.
    const defaultOpen = rows
      .filter((r) => !!(r.accounts && r.accounts.length > 0))
      .filter(
        (r) =>
          Number(r.level ?? 1) <= ClientCashFlowStatementComponent.DEFAULT_EXPANDED_MAX_LEVEL,
      )
      .filter((r) => (r.values ?? []).some((v) => Math.abs(Number(v ?? 0)) >= 0.005))
      .map((r) => r.key);
    this.expandedKeys.set(new Set(defaultOpen));
  }

  private computeComparisonPeriods(
    from: string,
    to: string,
    preset: CashFlowComparisonPreset,
    periods: number,
    customFrom: string,
    customTo: string,
  ): CashFlowComparisonPeriodInput[] {
    if (!this.isValidIsoDate(from) || !this.isValidIsoDate(to) || from > to || preset === 'none') {
      return [];
    }
    if (preset === 'custom') {
      if (this.isValidIsoDate(customFrom) && this.isValidIsoDate(customTo) && customFrom <= customTo) {
        return [{
          from_date: customFrom,
          to_date: customTo,
          label: `${this.formatDisplayDate(customFrom)} – ${this.formatDisplayDate(customTo)}`,
        }];
      }
      return [];
    }

    const out: CashFlowComparisonPeriodInput[] = [];
    if (preset === 'previous_year') {
      for (let i = 1; i <= periods; i++) {
        const cFrom = this.subtractYears(from, i);
        const cTo = this.subtractYears(to, i);
        out.push({
          from_date: cFrom,
          to_date: cTo,
          label: `${this.formatDisplayDate(cFrom)} – ${this.formatDisplayDate(cTo)}`,
        });
      }
      return out;
    }

    const startUtc = this.parseIsoUtc(from);
    const endUtc = this.parseIsoUtc(to);
    const spanDays = Math.round((endUtc.getTime() - startUtc.getTime()) / 86400000) + 1;
    let cursorEnd = new Date(startUtc.getTime() - 86400000);

    for (let i = 1; i <= periods; i++) {
      const cTo = this.formatUtcDate(cursorEnd);
      const cursorStart = new Date(cursorEnd.getTime() - (spanDays - 1) * 86400000);
      const cFrom = this.formatUtcDate(cursorStart);
      out.push({
        from_date: cFrom,
        to_date: cTo,
        label: `${this.formatDisplayDate(cFrom)} – ${this.formatDisplayDate(cTo)}`,
      });
      cursorEnd = new Date(cursorStart.getTime() - 86400000);
    }
    return out;
  }

  private subtractYears(iso: string, years: number): string {
    const [y, m, d] = iso.split('-').map(Number);
    const targetYear = y - years;
    const maxDayInMonth = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
    return this.formatUtcDate(new Date(Date.UTC(targetYear, m - 1, Math.min(d, maxDayInMonth))));
  }

  private currentIndianFyStartIso(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const fyStartYear = m >= 4 ? y : y - 1;
    return `${fyStartYear}-04-01`;
  }

  private todayIso(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private parseIsoUtc(iso: string): Date {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }

  private formatUtcDate(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private isValidIsoDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const check = new Date(Date.UTC(y, m - 1, d));
    return this.formatUtcDate(check) === value;
  }
}
