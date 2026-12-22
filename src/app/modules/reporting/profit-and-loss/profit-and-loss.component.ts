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
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import {
  ClientProfitAndLossData,
  ClientProfitAndLossDrilldownData,
  ProfitAndLossAccountItem,
  ProfitAndLossComparisonPeriodInput,
  ProfitAndLossComparisonPreset,
  ProfitAndLossRow,
} from './profit-and-loss.model';
import { ClientProfitAndLossService, ProfitAndLossPanelMode } from './profit-and-loss.service';
import { buildKpiSummary, missingKpiRowKeys } from './profit-and-loss.utils';

export type ProfitAndLossPeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_fy'
  | 'last_fy';

@Component({
  selector: 'app-client-profit-and-loss',
  templateUrl: './profit-and-loss.component.html',
  styleUrl: './profit-and-loss.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientProfitAndLossComponent implements OnInit {
  private readonly pnlService = inject(ClientProfitAndLossService);
  private readonly toastService = inject(ToastService);
  private readonly topbarService = inject(TopbarService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  @Input() mode?: ProfitAndLossPanelMode;

  readonly panelMode = computed<ProfitAndLossPanelMode>(() =>
    this.mode === 'admin' || this.route.snapshot.data?.['mode'] === 'admin' ? 'admin' : 'client',
  );
  readonly isAdminMode = computed<boolean>(() => this.panelMode() === 'admin');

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

  readonly comparisonPreset = signal<ProfitAndLossComparisonPreset>('none');
  readonly comparisonPeriods = signal<number>(1);
  readonly customCompFromDate = signal<string>('');
  readonly customCompFromDisplay = signal<string>('');
  readonly customCompToDate = signal<string>('');
  readonly customCompToDisplay = signal<string>('');

  readonly includeUnposted = signal<boolean>(false);
  readonly hideZeroLines = signal<boolean>(false);

  readonly stationOptions = signal<CommonDropdownOption[]>([]);
  /** Empty selection means "active station" — the API then scopes to the topbar station. */
  readonly selectedStationIds = signal<number[]>([]);
  readonly isStationLoading = signal(false);

  readonly isLoading = signal<boolean>(false);
  readonly isDownloadingPdf = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly report = signal<ClientProfitAndLossData | null>(null);
  readonly expandedKeys = signal<Set<string>>(new Set());

  readonly isDrilldownOpen = signal<boolean>(false);
  readonly isDrilldownLoading = signal<boolean>(false);
  readonly drilldownData = signal<ClientProfitAndLossDrilldownData | null>(null);
  readonly activeDrilldownAccount = signal<ProfitAndLossAccountItem | null>(null);

  private drilldownRequestSeq = 0;
  private reportRequestSeq = 0;
  private hasInitializedExpand = false;

  readonly comparisonPeriodInputs = computed<ProfitAndLossComparisonPeriodInput[]>(() =>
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
    // Surface payload incompatibilities instead of letting a missing row silently read as 0.00.
    const missing = missingKpiRowKeys(rows);
    if (rows.length > 0 && missing.length > 0) {
      console.warn('[Profit & Loss] KPI rows missing from the report payload:', missing.join(', '));
    }
    // The strip only mirrors the statement rows; no accounting total is recalculated here.
    return buildKpiSummary(rows);
  });

  ngOnInit(): void {
    if (!this.isAdminMode()) {
      this.topbarService.fuelStationChanged$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((stationId) => {
          // Follow the switcher: the filter defaults to the newly active station.
          const nextStationId = Number(stationId);
          this.selectedStationIds.set(
            Number.isSafeInteger(nextStationId) && nextStationId > 0 ? [nextStationId] : [],
          );
          this.closeDrilldown();
          this.hasInitializedExpand = false;
          this.loadProfitAndLoss();
        });

      // Load the station list first so the initial filter can default to the active station.
      this.loadStationOptions(() => this.loadProfitAndLoss());
      return;
    }

    this.loadProfitAndLoss();
  }

  onStationFilterChange(stationIds: (number | string)[]): void {
    this.selectedStationIds.set((stationIds ?? []).map(Number).filter((id) => Number.isFinite(id)));
    this.closeDrilldown();
    this.loadProfitAndLoss();
  }

  loadProfitAndLoss(): void {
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
    this.pnlService
      .getProfitAndLoss({
        ...this.stationFilterPayload(),
        from_date: from,
        to_date: to,
        comparison_periods: comp.length > 0 ? comp : null,
        include_unposted: this.includeUnposted(),
        hide_zero_lines: this.hideZeroLines(),
      }, this.panelMode())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (reqId !== this.reportRequestSeq) return;
          this.isLoading.set(false);
          if (res?.status && res.data) {
            this.report.set(res.data);
            this.syncDefaultExpandedGroups(res.data.rows);
          } else {
            const msg = res?.message || 'Unable to load Profit & Loss Statement.';
            this.errorMessage.set(msg);
            this.toastService.error(msg);
          }
        },
        error: () => {
          if (reqId !== this.reportRequestSeq) return;
          this.isLoading.set(false);
          const msg = 'Failed to fetch Profit & Loss Statement.';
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
      this.loadProfitAndLoss();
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
        this.loadProfitAndLoss();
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
      this.loadProfitAndLoss();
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
        this.loadProfitAndLoss();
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

  applyPeriodPreset(preset: ProfitAndLossPeriodPreset): void {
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
    this.loadProfitAndLoss();
  }

  onComparisonPresetChange(value: string): void {
    const preset = value as ProfitAndLossComparisonPreset;
    this.comparisonPreset.set(preset);
    if (preset === 'custom' && (!this.customCompFromDate() || !this.customCompToDate())) {
      const prevFrom = this.subtractYears(this.fromDate(), 1);
      const prevTo = this.subtractYears(this.toDate(), 1);
      this.customCompFromDate.set(prevFrom);
      this.customCompFromDisplay.set(this.formatDisplayDate(prevFrom));
      this.customCompToDate.set(prevTo);
      this.customCompToDisplay.set(this.formatDisplayDate(prevTo));
    }
    this.loadProfitAndLoss();
  }

  onComparisonPeriodsChange(value: string | number): void {
    const count = Math.min(3, Math.max(1, Number(value) || 1));
    this.comparisonPeriods.set(count);
    this.loadProfitAndLoss();
  }

  onCustomCompFromChange(value: string): void {
    if (!this.isValidIsoDate(value)) return;
    this.customCompFromDate.set(value);
    this.customCompFromDisplay.set(this.formatDisplayDate(value));
    if (this.comparisonPreset() === 'custom' && this.customCompToDate() >= value) {
      this.loadProfitAndLoss();
    }
  }

  onCustomCompFromDisplayInput(value: string): void {
    this.customCompFromDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.customCompFromDate.set(parsed);
      if (this.comparisonPreset() === 'custom' && this.customCompToDate() >= parsed) {
        this.loadProfitAndLoss();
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
      this.loadProfitAndLoss();
    }
  }

  onCustomCompToDisplayInput(value: string): void {
    this.customCompToDisplay.set(value);
    const parsed = this.parseDisplayDate(value);
    if (parsed) {
      this.customCompToDate.set(parsed);
      if (this.comparisonPreset() === 'custom' && parsed >= this.customCompFromDate()) {
        this.loadProfitAndLoss();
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
    this.loadProfitAndLoss();
    if (this.isDrilldownOpen() && this.activeDrilldownAccount()) {
      this.openAccountDrilldown(this.activeDrilldownAccount()!);
    }
  }

  toggleHideZeroLines(): void {
    this.hideZeroLines.update((v) => !v);
    this.loadProfitAndLoss();
  }

  isGroupExpanded(row: ProfitAndLossRow): boolean {
    return this.expandedKeys().has(row.key);
  }

  toggleGroupRow(row: ProfitAndLossRow): void {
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

  openAccountDrilldown(acct: ProfitAndLossAccountItem): void {
    this.activeDrilldownAccount.set(acct);
    this.isDrilldownOpen.set(true);
    this.isDrilldownLoading.set(true);
    this.drilldownData.set(null);

    const reqId = ++this.drilldownRequestSeq;
    this.pnlService
      .getAccountDrilldownItems({
        ...this.stationFilterPayload(),
        account_id: acct.account_id,
        from_date: this.fromDate(),
        to_date: this.toDate(),
        include_unposted: this.includeUnposted(),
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
            this.toastService.error(res?.message || 'Unable to load account ledger breakdown.');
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
    const baseRoute = this.isAdminMode()
      ? '/accounting/journal-entries/details'
      : '/client-accounting/journal-entries/details';
    void this.router.navigate([baseRoute, moveId]);
  }

  printPdf(): void {
    if (this.isDownloadingPdf()) return;
    const comp = this.comparisonPeriodInputs();
    this.isDownloadingPdf.set(true);

    this.pnlService
      .downloadProfitAndLossPdf({
        ...this.stationFilterPayload(),
        from_date: this.fromDate(),
        to_date: this.toDate(),
        comparison_periods: comp.length > 0 ? comp : null,
        include_unposted: this.includeUnposted(),
        hide_zero_lines: this.hideZeroLines(),
        unfold_all: this.isAllUnfolded(),
        expanded_keys: Array.from(this.expandedKeys()),
      }, this.panelMode())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isDownloadingPdf.set(false);
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `profit-and-loss-${this.fromDate()}-to-${this.toDate()}.pdf`;
          anchor.click();
          URL.revokeObjectURL(url);
        },
        error: () => {
          this.isDownloadingPdf.set(false);
          this.toastService.error('Failed to export Profit & Loss Statement PDF.');
        },
      });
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

  private loadStationOptions(onLoaded?: () => void): void {
    this.isStationLoading.set(true);
    this.topbarService
      .getAccessFuelStationList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStationLoading.set(false);
          const stations = res?.status ? res.fuel_stations ?? res.data ?? [] : [];
          const options: CommonDropdownOption[] = stations.map((station) => ({
            id: Number(station.industry_id),
            name: station.fuel_station_name ?? station.fuel_station ?? '',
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

  /** Only send the station filter when stations are selected, so the API keeps the active station. */
  private stationFilterPayload(): { industry_ids?: number[] } {
    const stationIds = this.selectedStationIds();
    return stationIds.length > 0 ? { industry_ids: stationIds } : {};
  }

  /** Default the filter to the fuel station currently selected in the topbar switcher. */
  private applyDefaultStationSelection(options: CommonDropdownOption[]): void {
    if (this.selectedStationIds().length > 0) return;
    const activeStationId = Number(this.topbarService.fuelStationId() ?? 0);
    if (!Number.isSafeInteger(activeStationId) || activeStationId <= 0) return;
    if (!options.some((option) => Number(option.id) === activeStationId)) return;
    this.selectedStationIds.set([activeStationId]);
  }

  private parseDisplayDate(ddmmyyyy: string): string | null {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((ddmmyyyy ?? '').trim());
    if (!match) return null;
    const iso = `${match[3]}-${match[2]}-${match[1]}`;
    return this.isValidIsoDate(iso) ? iso : null;
  }

  private syncDefaultExpandedGroups(rows: ProfitAndLossRow[]): void {
    if (this.hasInitializedExpand) return;
    this.hasInitializedExpand = true;
    const nonZeroGroups = rows
      .filter(
        (r) =>
          r.accounts &&
          r.accounts.length > 0 &&
          (r.values ?? []).some((v) => Math.abs(Number(v ?? 0)) >= 0.005),
      )
      .map((r) => r.key);
    this.expandedKeys.set(new Set(nonZeroGroups));
  }

  private computeComparisonPeriods(
    from: string,
    to: string,
    preset: ProfitAndLossComparisonPreset,
    periods: number,
    customFrom: string,
    customTo: string,
  ): ProfitAndLossComparisonPeriodInput[] {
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

    const out: ProfitAndLossComparisonPeriodInput[] = [];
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

    // previous_period: shift backward continuously by the span length of primary range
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
