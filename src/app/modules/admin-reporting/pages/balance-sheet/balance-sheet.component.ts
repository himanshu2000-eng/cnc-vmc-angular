import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import {
  AdminBalanceSheetData,
  AdminBalanceSheetDrilldownData,
  BalanceSheetAccountItem,
  BalanceSheetComparisonPreset,
  BalanceSheetRow,
  BalanceSheetTotals,
} from './balance-sheet.model';
import { AdminBalanceSheetService, BalanceSheetPanelMode } from './balance-sheet.service';

/** One row in the derived hierarchy (built from `row.level`). */
interface BalanceSheetRowNode {
  row: BalanceSheetRow;
  parent: number;
  children: number[];
}

/** A row that survives the current expand/collapse + hide-zero state. */
interface BalanceSheetTableRow {
  row: BalanceSheetRow;
  foldable: boolean;
  expanded: boolean;
  hasAccounts: boolean;
}

@Component({
  selector: 'app-admin-balance-sheet',
  templateUrl: './balance-sheet.component.html',
  styleUrl: './balance-sheet.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminBalanceSheetComponent implements OnInit {
  private readonly balanceSheetService = inject(AdminBalanceSheetService);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  @Input() mode?: BalanceSheetPanelMode;

  readonly panelMode = computed<BalanceSheetPanelMode>(() =>
    this.mode === 'client' || this.route.snapshot.data?.['mode'] === 'client' ? 'client' : 'admin',
  );
  readonly isClientMode = computed<boolean>(() => this.panelMode() === 'client');

  readonly asOfDate = signal<string>(this.todayIso());
  readonly asOfDisplay = signal<string>(this.formatDisplayDate(this.todayIso()));
  readonly comparisonPreset = signal<BalanceSheetComparisonPreset>('none');
  readonly comparisonPeriods = signal<number>(1);
  readonly customComparisonDate = signal<string>('');
  readonly customComparisonDisplay = signal<string>('');
  readonly includeUnposted = signal<boolean>(false);
  readonly hideZeroLines = signal<boolean>(false);
  readonly fiscalYearStartMonth = signal<number>(4);

  readonly stationOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedStationIds = signal<number[]>([]);
  readonly isStationLoading = signal<boolean>(false);

  readonly isLoading = signal<boolean>(false);
  readonly isDownloadingPdf = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly report = signal<AdminBalanceSheetData | null>(null);
  readonly expandedKeys = signal<Set<string>>(new Set());

  readonly isDrilldownOpen = signal<boolean>(false);
  readonly isDrilldownLoading = signal<boolean>(false);
  readonly drilldownData = signal<AdminBalanceSheetDrilldownData | null>(null);
  readonly activeDrilldownAccount = signal<BalanceSheetAccountItem | null>(null);

  private drilldownRequestSeq = 0;
  private hasInitializedExpand = false;

  readonly comparisonDates = computed<string[]>(() =>
    this.computeComparisonDates(
      this.asOfDate(),
      this.comparisonPreset(),
      this.comparisonPeriods(),
      this.customComparisonDate(),
    ),
  );

  readonly columns = computed(() => this.report()?.columns ?? []);
  readonly rows = computed(() => this.report()?.rows ?? []);

  /**
   * Hierarchy derived from `row.level`: every row is a child of the nearest
   * preceding row with a smaller level. Rows that own children can be folded;
   * account groups additionally expand into their GL account lines.
   */
  private readonly rowNodes = computed<BalanceSheetRowNode[]>(() => {
    const rows = this.rows();
    const nodes: BalanceSheetRowNode[] = rows.map((row) => ({ row, parent: -1, children: [] }));
    const stack: number[] = [];
    nodes.forEach((node, index) => {
      while (stack.length > 0 && nodes[stack[stack.length - 1]].row.level >= node.row.level) {
        stack.pop();
      }
      const parent = stack.length > 0 ? stack[stack.length - 1] : -1;
      node.parent = parent;
      if (parent >= 0) {
        nodes[parent].children.push(index);
      }
      stack.push(index);
    });
    return nodes;
  });

  readonly foldableRowKeys = computed<string[]>(() =>
    this.rowNodes()
      .filter((node) => node.children.length > 0 || (node.row.accounts?.length ?? 0) > 0)
      .map((node) => node.row.key),
  );

  private readonly foldableKeySet = computed<Set<string>>(() => new Set(this.foldableRowKeys()));

  readonly isAllUnfolded = computed<boolean>(() => {
    const keys = this.foldableRowKeys();
    if (keys.length === 0) return false;
    const expanded = this.expandedKeys();
    return keys.every((key) => expanded.has(key));
  });

  /**
   * Visible rows after applying fold state and the hide-zero filter.
   * Hide-zero only ever drops leaf `account_group` rows whose own values and
   * account lines are all zero, plus their (non-existent) descendants. Section,
   * subsection, subtotal, section-total and grand-total rows always stay.
   */
  readonly tableRows = computed<BalanceSheetTableRow[]>(() => {
    const nodes = this.rowNodes();
    if (nodes.length === 0) return [];

    const hideZero = this.hideZeroLines();
    const expanded = this.expandedKeys();
    const carriesFigure = new Array<boolean>(nodes.length).fill(false);
    const isHideable = new Array<boolean>(nodes.length).fill(false);

    nodes.forEach((node, index) => {
      const ownFigure = (node.row.values ?? []).some((value) => !this.isZero(value));
      const accountFigure = (node.row.accounts ?? []).some((account) =>
        (account.values ?? []).some((value) => !this.isZero(value)),
      );
      carriesFigure[index] = ownFigure || accountFigure;
      isHideable[index] = node.row.row_type === 'account_group';
    });
    // A zero parent that owns a non-zero descendant must stay visible.
    for (let index = nodes.length - 1; index >= 0; index -= 1) {
      const parent = nodes[index].parent;
      if (parent >= 0 && carriesFigure[index]) {
        carriesFigure[parent] = true;
      }
    }

    const out: BalanceSheetTableRow[] = [];
    const visit = (index: number, visible: boolean): void => {
      const node = nodes[index];
      const hasAccounts = (node.row.accounts?.length ?? 0) > 0;
      const foldable = node.children.length > 0 || hasAccounts;
      const isExpanded = expanded.has(node.row.key);
      const hiddenByZero = hideZero && isHideable[index] && !carriesFigure[index];
      const render = visible && !hiddenByZero;

      if (render) {
        out.push({ row: node.row, foldable, expanded: isExpanded, hasAccounts });
      }
      const childrenVisible = render && (isExpanded || !foldable);
      node.children.forEach((child) => visit(child, childrenVisible));
    };
    nodes.forEach((node, index) => {
      if (node.parent === -1) visit(index, true);
    });
    return out;
  });

  readonly primaryCheck = computed(() => {
    const checks = this.report()?.balances_check ?? [];
    const columns = this.columns();
    const primary = columns.find((column) => column.is_primary) ?? columns[0];
    return checks.find((check) => check.key === primary?.key) ?? checks[0] ?? null;
  });

  readonly allColumnsBalanced = computed<boolean>(() => {
    const checks = this.report()?.balances_check ?? [];
    return checks.length > 0 && checks.every((c) => c.is_balanced);
  });

  /**
   * KPI cards. Values come from the backend `totals` block (object keyed by
   * column key, or metric-keyed arrays), falling back only to the existing
   * report row with the matching key. Nothing is recalculated or coerced to 0:
   * an absent figure stays `null` and renders as a placeholder.
   */
  readonly kpiSummary = computed(() => {
    const columns = this.columns();
    const primaryIndex = Math.max(
      0,
      columns.findIndex((column) => column.is_primary),
    );
    const primaryKey = columns[primaryIndex]?.key ?? null;
    const totals = this.report()?.totals ?? null;

    const resolve = (metric: keyof BalanceSheetTotals, rowKey: string): number | null =>
      this.resolveTotal(totals, metric, rowKey, primaryIndex, primaryKey);

    const totalAssets = resolve('total_assets', 'total_assets');
    const totalLiabilities = resolve('total_liabilities', 'total_liabilities');
    const totalEquity = resolve('total_equity', 'total_equity');
    const balanceDifference = resolve('balance_difference', 'balance_difference');

    const check = this.primaryCheck();
    const difference = balanceDifference ?? this.toFiniteNumber(check?.difference);
    const isBalanced =
      this.readBalancedFlag(totals, primaryKey) ??
      check?.is_balanced ??
      (difference === null ? null : Math.abs(difference) <= 0.01);

    const missing: string[] = [];
    if (totalAssets === null) missing.push('total_assets');
    if (totalLiabilities === null) missing.push('total_liabilities');
    if (totalEquity === null) missing.push('total_equity');
    if (difference === null) missing.push('balance_difference');
    if (isBalanced === null) missing.push('is_balanced');
    if (missing.length > 0) {
      console.warn(
        '[BalanceSheet] KPI totals unavailable from backend payload; showing placeholders:',
        missing,
      );
    }

    return {
      totalAssets,
      totalLiabilities,
      totalEquity,
      balanceDifference: difference,
      isBalanced,
      missing,
    };
  });

  ngOnInit(): void {
    if (this.isClientMode()) {
      this.topbarService.fuelStationChanged$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((stationId) => {
          // Follow the switcher: the filter defaults to the newly active station.
          const nextStationId = Number(stationId);
          this.selectedStationIds.set(
            Number.isSafeInteger(nextStationId) && nextStationId > 0 ? [nextStationId] : [],
          );
          this.hasInitializedExpand = false;
          this.expandedKeys.set(new Set());
          this.closeDrilldown();
          this.loadBalanceSheet();
        });

      // Load the station list first so the initial filter can default to the active station.
      this.loadStationOptions(() => this.loadBalanceSheet());
      return;
    }

    this.loadBalanceSheet();
  }

  onStationFilterChange(ids: number[]): void {
    this.selectedStationIds.set((ids ?? []).map(Number).filter((id) => Number.isSafeInteger(id) && id > 0));
    this.loadBalanceSheet();
    if (this.isDrilldownOpen() && this.activeDrilldownAccount()) {
      this.openAccountDrilldown(this.activeDrilldownAccount()!);
    }
  }

  loadBalanceSheet(): void {
    const asOf = this.asOfDate();
    if (!this.isValidIsoDate(asOf)) {
      this.toastService.error('Please enter a valid As-of date.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const compDates = this.comparisonDates();
    this.balanceSheetService
      .getBalanceSheet({
        ...this.stationFilterPayload(),
        as_of_date: asOf,
        comparison_dates: compDates.length > 0 ? compDates : null,
        include_unposted: this.includeUnposted(),
        hide_zero_lines: this.hideZeroLines(),
        fiscal_year_start_month: this.fiscalYearStartMonth(),
      }, this.panelMode())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status && res.data) {
            this.report.set(res.data);
            this.syncDefaultExpandedGroups(res.data.rows);
          } else {
            const msg = res?.message || 'Unable to load Balance Sheet.';
            this.errorMessage.set(msg);
            this.toastService.error(msg);
          }
        },
        error: () => {
          this.isLoading.set(false);
          const msg = 'Failed to fetch Balance Sheet report.';
          this.errorMessage.set(msg);
          this.toastService.error(msg);
        },
      });
  }

  onAsOfDateChange(value: string): void {
    this.asOfDate.set(value);
    this.asOfDisplay.set(this.formatDisplayDate(value));
    if (this.isValidIsoDate(value)) {
      this.loadBalanceSheet();
    }
  }

  onAsOfDisplayInput(value: string): void {
    this.asOfDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.asOfDate.set(parsed);
      this.loadBalanceSheet();
    }
  }

  onAsOfDisplayBlur(): void {
    if (!this.parseDisplayDate(this.asOfDisplay())) {
      this.asOfDisplay.set(this.formatDisplayDate(this.asOfDate()));
    }
  }

  applyQuickDatePreset(preset: 'today' | 'last_month_end' | 'last_quarter_end' | 'last_fy_end'): void {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    let target = this.todayIso();

    if (preset === 'last_month_end') {
      target = this.formatUtcDate(new Date(Date.UTC(y, m - 1, 0)));
    } else if (preset === 'last_quarter_end') {
      const currentQStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
      target = this.formatUtcDate(new Date(Date.UTC(y, currentQStartMonth - 1, 0)));
    } else if (preset === 'last_fy_end') {
      const fyMonth = this.fiscalYearStartMonth();
      const fyStartYear = m >= fyMonth ? y : y - 1;
      target = this.formatUtcDate(new Date(Date.UTC(fyStartYear, fyMonth - 1, 0)));
    }

    this.asOfDate.set(target);
    this.asOfDisplay.set(this.formatDisplayDate(target));
    this.loadBalanceSheet();
  }

  onComparisonPresetChange(value: string): void {
    const preset = value as BalanceSheetComparisonPreset;
    this.comparisonPreset.set(preset);
    if (preset === 'custom' && !this.customComparisonDate()) {
      const prevYear = this.subtractYears(this.asOfDate(), 1);
      this.customComparisonDate.set(prevYear);
      this.customComparisonDisplay.set(this.formatDisplayDate(prevYear));
    }
    this.loadBalanceSheet();
  }

  onComparisonPeriodsChange(value: string | number): void {
    const count = Math.min(3, Math.max(1, Number(value) || 1));
    this.comparisonPeriods.set(count);
    this.loadBalanceSheet();
  }

  onCustomComparisonDateChange(value: string): void {
    this.customComparisonDate.set(value);
    this.customComparisonDisplay.set(this.formatDisplayDate(value));
    if (this.comparisonPreset() === 'custom' && this.isValidIsoDate(value)) {
      this.loadBalanceSheet();
    }
  }

  onCustomComparisonDisplayInput(value: string): void {
    this.customComparisonDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.customComparisonDate.set(parsed);
      if (this.comparisonPreset() === 'custom') {
        this.loadBalanceSheet();
      }
    }
  }

  onCustomComparisonDisplayBlur(): void {
    if (!this.parseDisplayDate(this.customComparisonDisplay())) {
      this.customComparisonDisplay.set(this.formatDisplayDate(this.customComparisonDate()));
    }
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

  setIncludeUnposted(includeDrafts: boolean): void {
    if (this.includeUnposted() === includeDrafts) return;
    this.includeUnposted.set(includeDrafts);
    this.loadBalanceSheet();
    if (this.isDrilldownOpen() && this.activeDrilldownAccount()) {
      this.openAccountDrilldown(this.activeDrilldownAccount()!);
    }
  }

  onFiscalYearMonthChange(value: string | number): void {
    const month = Number(value) === 4 ? 4 : 1;
    this.fiscalYearStartMonth.set(month);
    this.loadBalanceSheet();
    if (this.isDrilldownOpen() && this.activeDrilldownAccount()) {
      this.openAccountDrilldown(this.activeDrilldownAccount()!);
    }
  }

  toggleHideZeroLines(): void {
    this.hideZeroLines.update((v) => !v);
    this.loadBalanceSheet();
  }

  isGroupExpanded(row: BalanceSheetRow): boolean {
    return this.expandedKeys().has(row.key);
  }

  toggleGroupRow(row: BalanceSheetRow): void {
    if (!this.foldableKeySet().has(row.key)) return;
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

  openAccountDrilldown(acct: BalanceSheetAccountItem): void {
    this.activeDrilldownAccount.set(acct);
    this.isDrilldownOpen.set(true);
    this.isDrilldownLoading.set(true);
    this.drilldownData.set(null);

    const reqId = ++this.drilldownRequestSeq;
    this.balanceSheetService
      .getAccountDrilldownItems({
        ...this.stationFilterPayload(),
        account_id: acct.drilldown_type === 'account' ? acct.account_id : null,
        drilldown_type: acct.drilldown_type,
        as_of_date: this.asOfDate(),
        include_unposted: this.includeUnposted(),
        fiscal_year_start_month: this.fiscalYearStartMonth(),
        limit: 300,
        offset: 0,
      }, this.panelMode())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (reqId !== this.drilldownRequestSeq) return;
          this.isDrilldownLoading.set(false);
          if (res?.status && res.data) {
            this.drilldownData.set(res.data);
          } else {
            this.toastService.error(res?.message || 'Unable to load ledger breakdown.');
          }
        },
        error: () => {
          if (reqId !== this.drilldownRequestSeq) return;
          this.isDrilldownLoading.set(false);
          this.toastService.error('Failed to load account ledger items.');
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
    const baseRoute = this.isClientMode()
      ? '/client-accounting/journal-entries/details'
      : '/accounting/journal-entries/details';
    void this.router.navigate([baseRoute, moveId]);
  }

  printPdf(): void {
    if (this.isDownloadingPdf()) return;
    const compDates = this.comparisonDates();
    this.isDownloadingPdf.set(true);

    this.balanceSheetService
      .downloadBalanceSheetPdf({
        ...this.stationFilterPayload(),
        as_of_date: this.asOfDate(),
        comparison_dates: compDates.length > 0 ? compDates : null,
        include_unposted: this.includeUnposted(),
        hide_zero_lines: this.hideZeroLines(),
        fiscal_year_start_month: this.fiscalYearStartMonth(),
        unfold_all: this.isAllUnfolded(),
        expanded_keys: Array.from(this.expandedKeys()),
      }, this.panelMode())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isDownloadingPdf.set(false);
          if (!blob?.size) {
            this.toastService.error('Generated PDF is empty.');
            return;
          }
          const pdfBlob =
            blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          const url = URL.createObjectURL(pdfBlob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `${this.isClientMode() ? 'Client_' : ''}Balance_Sheet_${this.asOfDate().replace(/-/g, '')}.pdf`;
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
          URL.revokeObjectURL(url);
        },
        error: () => {
          this.isDownloadingPdf.set(false);
          this.toastService.error('Failed to generate Balance Sheet PDF.');
        },
      });
  }

  isZero(value: number | null | undefined): boolean {
    return Math.abs(Number(value ?? 0)) < 0.005;
  }

  isNegative(value: number | null | undefined): boolean {
    return Number(value ?? 0) <= -0.005;
  }

  formatCurrency(value: number | null | undefined): string {
    const raw = Number(value ?? 0);
    const normalized = Math.abs(raw) < 0.005 ? 0 : raw;
    const sign = normalized < 0 ? '-' : '';
    const formatted = Math.abs(normalized).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${sign}₹ ${formatted}`;
  }

  /** KPI placeholder: a missing backend figure is never rendered as ₹ 0.00. */
  formatKpi(value: number | null): string {
    return value === null ? '—' : this.formatCurrency(value);
  }

  private toFiniteNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  }

  private isTotalsRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  /**
   * Reads one KPI figure from the backend `totals` block. Supported shapes:
   * `totals[columnKey][metric]` (preferred) and `totals[metric][columnIndex]`.
   * Whatever cannot be read falls back to the row with the matching key only -
   * never to a positional row index and never to an implicit zero.
   */
  private resolveTotal(
    totals: AdminBalanceSheetData['totals'],
    metric: keyof BalanceSheetTotals,
    rowKey: string,
    columnIndex: number,
    columnKey: string | null,
  ): number | null {
    const fromRows = (): number | null => {
      const row = this.rows().find((candidate) => candidate.key === rowKey);
      return this.toFiniteNumber(row?.values?.[columnIndex]);
    };

    if (this.isTotalsRecord(totals)) {
      const scoped = columnKey ? totals[columnKey] : undefined;
      if (this.isTotalsRecord(scoped)) {
        const value = this.toFiniteNumber(scoped[metric]);
        if (value !== null) return value;
      }
      const metricValues = totals[metric];
      if (Array.isArray(metricValues) && metricValues.length > columnIndex) {
        const value = this.toFiniteNumber(metricValues[columnIndex]);
        if (value !== null) return value;
      }
      // Flat scalar totals apply to the report's primary period.
      if (columnIndex === 0) {
        const flat = this.toFiniteNumber(metricValues);
        if (flat !== null) return flat;
      }
    }
    return fromRows();
  }

  private readBalancedFlag(
    totals: AdminBalanceSheetData['totals'],
    columnKey: string | null,
  ): boolean | null {
    if (!this.isTotalsRecord(totals) || !columnKey) return null;
    const scoped = totals[columnKey];
    if (!this.isTotalsRecord(scoped)) return null;
    const flag = scoped['is_balanced'];
    return typeof flag === 'boolean' ? flag : null;
  }

  /**
   * Returns the `industry_ids` filter only when the user picked at least
   * one station. An empty selection is omitted from the request so the API
   * falls back to the user's currently active fuel station.
   */
  private stationFilterPayload(): { industry_ids?: number[] } {
    const ids = this.selectedStationIds();
    return ids.length > 0 ? { industry_ids: ids } : {};
  }

  /** Default the filter to the fuel station currently selected in the topbar switcher. */
  private applyDefaultStationSelection(options: CommonDropdownOption[]): void {
    if (this.selectedStationIds().length > 0) return;
    const activeStationId = Number(this.topbarService.fuelStationId() ?? 0);
    if (!Number.isSafeInteger(activeStationId) || activeStationId <= 0) return;
    if (!options.some((option) => Number(option.id) === activeStationId)) return;
    this.selectedStationIds.set([activeStationId]);
  }  private loadStationOptions(onLoaded?: () => void): void {
    this.isStationLoading.set(true);
    this.topbarService
      .getAccessFuelStationList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStationLoading.set(false);
          const stations = res?.status ? res.fuel_stations ?? res.data ?? [] : [];
          const options: CommonDropdownOption[] = stations
            .map((station) => {
              const id = Number(station.industry_id);
              return {
                id,
                value: id,
                name: station.fuel_station_name ?? station.fuel_station ?? '',
              };
            })
            .filter((station) => Number.isSafeInteger(station.id) && station.id > 0 && station.name.trim().length > 0);
          this.stationOptions.set(options);
          this.applyDefaultStationSelection(options);
          onLoaded?.();
        },
        error: () => {
          // The station filter is optional - stay silent and let the report
          // fall back to the user's active station.
          this.isStationLoading.set(false);
          this.stationOptions.set([]);
          onLoaded?.();
        },
      });
  }

  private syncDefaultExpandedGroups(_rows: BalanceSheetRow[]): void {
    if (this.hasInitializedExpand) return;
    this.hasInitializedExpand = true;
    // Structural rows (sections, subsections, groups) start expanded so the full
    // hierarchy is visible; account groups expand only when they carry figures.
    const defaultExpanded = this.rowNodes()
      .filter((node) => {
        if (node.children.length > 0) return true;
        return (
          (node.row.accounts?.length ?? 0) > 0 &&
          (node.row.values ?? []).some((value) => !this.isZero(value))
        );
      })
      .map((node) => node.row.key);
    this.expandedKeys.set(new Set(defaultExpanded));
  }

  private computeComparisonDates(
    asOf: string,
    preset: BalanceSheetComparisonPreset,
    periods: number,
    customDate: string,
  ): string[] {
    if (!this.isValidIsoDate(asOf) || preset === 'none') return [];
    if (preset === 'custom') {
      return this.isValidIsoDate(customDate) && customDate !== asOf ? [customDate] : [];
    }

    const [y, m] = asOf.split('-').map(Number);
    const out: string[] = [];
    for (let i = 1; i <= periods; i++) {
      let target = '';
      if (preset === 'previous_month') {
        target = this.formatUtcDate(new Date(Date.UTC(y, m - i, 0)));
      } else if (preset === 'previous_quarter') {
        const currentQStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
        target = this.formatUtcDate(new Date(Date.UTC(y, currentQStartMonth - 1 - (i - 1) * 3, 0)));
      } else if (preset === 'previous_year') {
        target = this.subtractYears(asOf, i);
      }
      if (target && target !== asOf && !out.includes(target)) {
        out.push(target);
      }
    }
    return out;
  }

  private subtractYears(iso: string, years: number): string {
    const [y, m, d] = iso.split('-').map(Number);
    const targetYear = y - years;
    const maxDayInMonth = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
    return this.formatUtcDate(new Date(Date.UTC(targetYear, m - 1, Math.min(d, maxDayInMonth))));
  }

  private todayIso(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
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
