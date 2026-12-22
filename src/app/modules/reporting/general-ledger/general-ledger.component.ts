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
import { ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, take } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { ClientChartOfAccountsService } from '../../client-accounting/pages/chart-of-accounts/chart-of-accounts.service';
import { AdminChartOfAccountsService } from '../../accounting/pages/chart-of-accounts/chart-of-accounts.service';
import { ClientJournalEntriesService } from '../../client-accounting/pages/journal-entries/journal-entries.service';
import {
  GeneralLedgerAccountRow,
  GeneralLedgerAccountScope,
  GeneralLedgerAccountTransactionsData,
  GeneralLedgerCurrency,
  GeneralLedgerExportFormat,
  GeneralLedgerPanelMode,
  GeneralLedgerPreset,
  GeneralLedgerReportFilters,
  GeneralLedgerReportData,
  GeneralLedgerTransaction,
} from './general-ledger.model';
import { GeneralLedgerService } from './general-ledger.service';
import {
  GENERAL_LEDGER_PRESETS,
  computePresetRange,
  formatAmount,
  formatCurrencyAmount,
  formatDateRangeLabel,
  formatDisplayDate,
  isNegativeAmount,
  isValidIsoDate,
  todayInTimeZone,
} from './general-ledger.utils';

const CURRENCY_FALLBACK: GeneralLedgerCurrency = { code: 'INR', symbol: '₹', precision: 2 };
const EMPTY_TOTALS = {
  opening_balance: '0.00',
  period_debit: '0.00',
  period_credit: '0.00',
  net_movement: '0.00',
  closing_balance: '0.00',
  transaction_count: 0,
  account_count: 0,
};

@Component({
  selector: 'app-general-ledger',
  templateUrl: './general-ledger.component.html',
  styleUrl: './general-ledger.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GeneralLedgerComponent implements OnInit {
  private readonly generalLedgerService = inject(GeneralLedgerService);
  private readonly clientCoaService = inject(ClientChartOfAccountsService);
  private readonly adminCoaService = inject(AdminChartOfAccountsService);
  private readonly journalEntriesService = inject(ClientJournalEntriesService);
  private readonly topbarService = inject(TopbarService);
  private readonly toastService = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  @Input() mode?: GeneralLedgerPanelMode;

  private readonly searchSubject = new Subject<string>();
  private readonly txRequestSeq = new Map<number, number>();
  private reportRequestSeq = 0;
  private lastFilterSignature = '';

  readonly panelMode = computed<GeneralLedgerPanelMode>(() =>
    this.mode === 'admin' || this.route.snapshot.data?.['mode'] === 'admin' ? 'admin' : 'client',
  );
  readonly isAdminMode = computed<boolean>(() => this.panelMode() === 'admin');
  readonly presets = GENERAL_LEDGER_PRESETS;

  readonly fromDate = signal<string>(this.initialRange().from);
  readonly fromDisplay = signal<string>(formatDisplayDate(this.initialRange().from));
  readonly toDate = signal<string>(this.initialRange().to);
  readonly toDisplay = signal<string>(formatDisplayDate(this.initialRange().to));
  readonly preset = signal<GeneralLedgerPreset>('this_fy');
  /** Fiscal year always starts in April for the station ledger. */
  private readonly fiscalYearStartMonth = 4;

  readonly stationOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedStationIds = signal<number[]>([]);
  readonly isStationLoading = signal(false);

  readonly accountOptions = signal<CommonDropdownOption[]>([]);
  readonly isAccountLoading = signal(false);
  readonly accountScope = signal<GeneralLedgerAccountScope>('all');
  readonly selectedAccountIds = signal<number[]>([]);

  readonly accountTypeOptions = signal<CommonDropdownOption[]>([]);
  readonly isAccountTypeLoading = signal(false);
  readonly selectedAccountTypeIds = signal<number[]>([]);

  readonly partnerOptions = signal<CommonDropdownOption[]>([]);
  readonly isPartnerLoading = signal(false);
  readonly selectedPartnerIds = signal<number[]>([]);

  readonly journalOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedJournalIds = signal<number[]>([]);

  readonly accountGroupOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedAccountGroupIds = signal<number[]>([]);

  readonly includeDraft = signal<boolean>(false);
  readonly onlyWithTransactions = signal<boolean>(false);
  readonly onlyNonzero = signal<boolean>(false);
  readonly searchTerm = signal<string>('');

  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly report = signal<GeneralLedgerReportData | null>(null);

  readonly expandedAccountIds = signal<ReadonlySet<number>>(new Set());
  readonly txCache = signal<ReadonlyMap<number, GeneralLedgerAccountTransactionsData>>(new Map());
  readonly txLoading = signal<ReadonlySet<number>>(new Set());
  readonly txErrors = signal<ReadonlyMap<number, string>>(new Map());
  readonly txPageSize = signal<number>(50);

  readonly isExporting = signal(false);
  readonly exportFormat = signal<GeneralLedgerExportFormat | null>(null);

  readonly accounts = computed<GeneralLedgerAccountRow[]>(() => this.report()?.accounts ?? []);
  readonly totals = computed(() => this.report()?.totals ?? EMPTY_TOTALS);
  readonly currency = computed<GeneralLedgerCurrency>(() => this.report()?.currency ?? CURRENCY_FALLBACK);
  readonly periodLabel = computed(() =>
    formatDateRangeLabel(this.fromDate(), this.toDate()),
  );
  readonly accountCount = computed(() => this.accounts().length);

  readonly companyLabel = computed<string>(() => {
    const report = this.report();
    const scope = report?.scope;
    const rootCompany = typeof report?.company_name === 'string' ? report.company_name : '';
    const scopeCompany =
      typeof scope === 'object' && typeof scope?.['company_name'] === 'string'
        ? scope['company_name']
        : '';
    return rootCompany || scopeCompany || 'All Companies';
  });

  readonly stationLabel = computed<string>(() => {
    const selected = this.selectedStationIds();
    if (selected.length > 0) {
      const names = selected
        .map((id) => this.stationOptions().find((option) => Number(option.id) === id)?.name)
        .filter((name): name is string => !!name);
      if (names.length > 0) return names.join(', ');
    }
    const report = this.report();
    const scope = report?.scope;
    const rootNames = Array.isArray(report?.fuel_station_names)
      ? report!.fuel_station_names!.filter((name): name is string => typeof name === 'string')
      : [];
    const scopeNames =
      typeof scope === 'object' && Array.isArray(scope?.['fuel_station_names'])
        ? (scope['fuel_station_names'] as unknown[]).filter(
            (name): name is string => typeof name === 'string',
          )
        : [];
    const names = rootNames.length > 0 ? rootNames : scopeNames;
    return names.length > 0 ? names.join(', ') : 'All Accessible Stations';
  });

  readonly hasJournalOptions = computed<boolean>(() => this.journalOptions().length > 0);
  readonly hasAccountGroupOptions = computed<boolean>(
    () => this.accountGroupOptions().length > 0,
  );

  readonly filterSummary = computed<{ label: string; value: string }[]>(() => {
    const summary: { label: string; value: string }[] = [
      { label: 'Industry', value: this.stationLabel() },
    ];
    summary.push(
      {
        label: 'Accounts',
        value:
          this.accountScope() === 'selected'
            ? `${this.selectedAccountIds().length} selected account(s)`
            : 'All Accounts',
      },
      {
        label: 'Account Types',
        value: this.selectedOptionNames(
          this.accountTypeOptions(),
          this.selectedAccountTypeIds(),
          'All Account Types',
        ),
      },
    );
    if (this.hasJournalOptions()) {
      summary.push({
        label: 'Journals',
        value: this.selectedOptionNames(this.journalOptions(), this.selectedJournalIds(), 'All Journals'),
      });
    }
    if (this.hasAccountGroupOptions()) {
      summary.push({
        label: 'Account Groups',
        value: this.selectedOptionNames(
          this.accountGroupOptions(),
          this.selectedAccountGroupIds(),
          'All Groups',
        ),
      });
    }
    if (!this.isAdminMode()) {
      summary.push({
        label: 'Partners',
        value: this.selectedOptionNames(this.partnerOptions(), this.selectedPartnerIds(), 'All Partners'),
      });
    }
    summary.push(
      { label: 'Entries', value: this.includeDraft() ? 'All Valid Entries' : 'Posted Entries' },
      {
        label: 'Options',
        value: this.onlyWithTransactions()
          ? 'Accounts with Transactions'
          : this.onlyNonzero()
            ? 'Accounts with Non-zero Balances'
            : 'All Accounts',
      },
    );
    const search = this.searchTerm().trim();
    if (search) {
      summary.push({ label: 'Search', value: search });
    }
    return summary;
  });

  readonly isAllExpanded = computed<boolean>(() => {
    const accounts = this.accounts();
    if (accounts.length === 0) return false;
    const expanded = this.expandedAccountIds();
    return accounts.every((account) => expanded.has(account.account_id));
  });

  constructor() {
    this.searchSubject
      .pipe(debounceTime(350), takeUntilDestroyed())
      .subscribe((value) => {
        if (value === this.searchTerm()) return;
        this.searchTerm.set(value);
        this.loadReport();
      });
  }

  ngOnInit(): void {
    this.loadStationOptions(() => {
      this.loadReport();
      if (!this.isAdminMode()) {
        this.loadPartnerOptions();
      }
    });
    this.loadAccountOptions();
    this.loadAccountTypeOptions();
  }

  // --- Filters -------------------------------------------------------------

  onPresetChange(value: string): void {
    const preset = value as GeneralLedgerPreset;
    if (preset === 'custom') {
      this.preset.set('custom');
      return;
    }
    this.applyPreset(preset);
  }

  applyPreset(preset: GeneralLedgerPreset): void {
    const range = computePresetRange(preset, todayInTimeZone('Asia/Calcutta'), this.fiscalYearStartMonth);
    if (!range) {
      this.preset.set('custom');
      return;
    }
    this.preset.set(preset);
    this.fromDate.set(range.from);
    this.fromDisplay.set(formatDisplayDate(range.from));
    this.toDate.set(range.to);
    this.toDisplay.set(formatDisplayDate(range.to));
    this.loadReport();
  }

  onFromDateChange(value: string): void {
    if (!isValidIsoDate(value)) return;
    if (value > this.toDate()) {
      this.errorMessage.set('From date cannot be later than To date.');
      return;
    }
    this.fromDate.set(value);
    this.fromDisplay.set(formatDisplayDate(value));
    this.preset.set('custom');
    this.loadReport();
  }

  onToDateChange(value: string): void {
    if (!isValidIsoDate(value)) return;
    if (value < this.fromDate()) {
      this.errorMessage.set('To date cannot be earlier than From date.');
      return;
    }
    this.toDate.set(value);
    this.toDisplay.set(formatDisplayDate(value));
    this.preset.set('custom');
    this.loadReport();
  }

  onStationFilterChange(stationIds: (number | string)[]): void {
    this.selectedStationIds.set(this.toNumberList(stationIds));
    if (!this.isAdminMode()) {
      this.loadPartnerOptions();
    }
    this.loadReport();
  }

  onAccountScopeChange(scope: string): void {
    this.accountScope.set(scope === 'selected' ? 'selected' : 'all');
    this.loadReport();
  }

  onAccountFilterChange(accountIds: (number | string)[]): void {
    this.selectedAccountIds.set(this.toNumberList(accountIds));
    if (this.accountScope() !== 'selected') {
      this.accountScope.set('selected');
    }
    this.loadReport();
  }

  onAccountTypeFilterChange(typeIds: (number | string)[]): void {
    this.selectedAccountTypeIds.set(this.toNumberList(typeIds));
    this.loadReport();
  }

  onPartnerFilterChange(partnerIds: (number | string)[]): void {
    this.selectedPartnerIds.set(this.toNumberList(partnerIds));
    this.loadReport();
  }

  onJournalFilterChange(journalIds: (number | string)[]): void {
    this.selectedJournalIds.set(this.toNumberList(journalIds));
    this.loadReport();
  }

  onAccountGroupFilterChange(groupIds: (number | string)[]): void {
    this.selectedAccountGroupIds.set(this.toNumberList(groupIds));
    this.loadReport();
  }

  onEntriesChange(includeDraft: boolean): void {
    if (this.includeDraft() === includeDraft) return;
    this.includeDraft.set(includeDraft);
    this.loadReport();
  }

  toggleOnlyWithTransactions(): void {
    this.onlyWithTransactions.update((value) => !value);
    this.loadReport();
  }

  toggleOnlyNonzero(): void {
    this.onlyNonzero.update((value) => !value);
    this.loadReport();
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement | null)?.value ?? '';
    this.searchSubject.next(value);
  }

  clearSearch(): void {
    this.searchSubject.next('');
  }

  // --- Load report ---------------------------------------------------------

  loadReport(): void {
    if (!this.validateDates()) return;
    const signature = this.buildFilterSignature();
    if (signature !== this.lastFilterSignature) {
      this.txCache.set(new Map());
      this.txLoading.set(new Set());
      this.txErrors.set(new Map());
      this.lastFilterSignature = signature;
    }

    const reqId = ++this.reportRequestSeq;
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.generalLedgerService
      .getGeneralLedger(this.buildFilters())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (reqId !== this.reportRequestSeq) return;
          this.isLoading.set(false);
          if (res?.status && res.data) {
            this.report.set(res.data);
            this.applyFilterOptions(res.data);
            const availableIds = new Set(res.data.accounts.map((account) => account.account_id));
            const expanded = new Set(
              [...this.expandedAccountIds()].filter((accountId) => availableIds.has(accountId)),
            );
            this.expandedAccountIds.set(expanded);
            expanded.forEach((accountId) => {
              if (!this.txCache().has(accountId)) {
                this.loadTransactions(accountId, 1);
              }
            });
          } else {
            const message = res?.message || 'Unable to load the General Ledger report.';
            this.errorMessage.set(message);
            this.toastService.error(message);
          }
        },
        error: (error) => {
          if (reqId !== this.reportRequestSeq) return;
          this.isLoading.set(false);
          const message = error?.error?.message || 'Failed to fetch the General Ledger report.';
          this.errorMessage.set(message);
          this.toastService.error(message);
        },
      });
  }

  refresh(): void {
    this.txCache.set(new Map());
    this.txErrors.set(new Map());
    this.loadReport();
  }

  retry(): void {
    this.loadReport();
  }

  // --- Expand / collapse ---------------------------------------------------

  isExpanded(accountId: number): boolean {
    return this.expandedAccountIds().has(accountId);
  }

  toggleAccount(accountId: number): void {
    const id = Number(accountId);
    if (!Number.isFinite(id)) return;
    const expanded = new Set(this.expandedAccountIds());
    if (expanded.has(id)) {
      expanded.delete(id);
      this.expandedAccountIds.set(expanded);
      return;
    }
    expanded.add(id);
    this.expandedAccountIds.set(expanded);
    if (!this.txCache().has(id)) {
      this.loadTransactions(id, 1);
    }
  }

  toggleAll(): void {
    if (this.isAllExpanded()) {
      this.collapseAll();
      return;
    }
    this.expandAll();
  }

  expandAll(): void {
    const accounts = this.accounts();
    this.expandedAccountIds.set(new Set(accounts.map((account) => account.account_id)));
    accounts.forEach((account) => {
      if (!this.txCache().has(account.account_id)) {
        this.loadTransactions(account.account_id, 1);
      }
    });
  }

  collapseAll(): void {
    this.expandedAccountIds.set(new Set());
  }

  onAccountRowClick(event: Event, accountId: number): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button, input, select, textarea')) return;
    this.toggleAccount(accountId);
  }

  onAccountRowKeydown(event: KeyboardEvent, accountId: number): void {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.toggleAccount(accountId);
  }

  // --- Transactions --------------------------------------------------------

  loadTransactions(accountId: number, page: number): void {
    const reqId = (this.txRequestSeq.get(accountId) ?? 0) + 1;
    this.txRequestSeq.set(accountId, reqId);
    this.setTxLoading(accountId, true);
    this.setTxError(accountId, null);

    this.generalLedgerService
      .getAccountTransactions({
        ...this.buildFilters(),
        account_id: accountId,
        page: Math.max(1, Math.trunc(page) || 1),
        page_size: this.txPageSize(),
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (this.txRequestSeq.get(accountId) !== reqId) return;
          this.setTxLoading(accountId, false);
          if (res?.status && res.data) {
            const next = new Map(this.txCache());
            next.set(accountId, res.data);
            this.txCache.set(next);
            this.txPageSize.set(res.data.pagination?.page_size || this.txPageSize());
          } else {
            this.setTxError(accountId, res?.message || 'Unable to load account transactions.');
          }
        },
        error: (error) => {
          if (this.txRequestSeq.get(accountId) !== reqId) return;
          this.setTxLoading(accountId, false);
          this.setTxError(accountId, error?.error?.message || 'Failed to load account transactions.');
        },
      });
  }

  transactionsFor(accountId: number): GeneralLedgerAccountTransactionsData | null {
    return this.txCache().get(accountId) ?? null;
  }

  isTransactionsLoading(accountId: number): boolean {
    return this.txLoading().has(accountId);
  }

  transactionsError(accountId: number): string | null {
    return this.txErrors().get(accountId) ?? null;
  }

  onTransactionsPageChange(accountId: number, page: number): void {
    const data = this.transactionsFor(accountId);
    if (!data) return;
    const totalPages = Math.max(1, data.pagination?.total_pages || 1);
    const target = Math.min(totalPages, Math.max(1, page));
    if (target === (data.pagination?.page || 1)) return;
    this.loadTransactions(accountId, target);
  }

  isFirstTransactionPage(accountId: number): boolean {
    return (this.transactionsFor(accountId)?.pagination?.page ?? 1) <= 1;
  }

  transactionDate(transaction: GeneralLedgerTransaction): string {
    return formatDisplayDate(transaction.date);
  }

  /**
   * Journal entries are the only drill-down document pages that exist in both
   * accounting panels; source documents fall back to the journal entry detail.
   */
  journalEntryLink(transaction: GeneralLedgerTransaction): (string | number)[] {
    const base = this.isAdminMode()
      ? '/accounting/journal-entries/details'
      : '/client-accounting/journal-entries/details';
    return [base, transaction.move_id];
  }

  transactionAmount(value: string | number | null | undefined): string {
    return formatAmount(value, this.currency().precision);
  }

  transactionCurrency(value: string | number | null | undefined): string {
    return formatCurrencyAmount(value, this.currency());
  }

  isNegative(value: string | number | null | undefined): boolean {
    return isNegativeAmount(value);
  }

  // --- Export / print ------------------------------------------------------

  exportReport(format: GeneralLedgerExportFormat): void {
    if (!this.report() || this.isExporting()) return;
    this.exportFormat.set(format);
    this.isExporting.set(true);
    this.generalLedgerService
      .exportGeneralLedger(this.buildFilters(), format)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.isExporting.set(false);
          this.exportFormat.set(null);
          if (!blob || blob.size === 0) {
            this.toastService.error('The exported report is empty.');
            return;
          }
          const extension = format === 'xlsx' ? 'xlsx' : 'pdf';
          this.generalLedgerService.downloadBlob(
            blob,
            `general-ledger_${this.fromDate()}_${this.toDate()}.${extension}`,
          );
          this.toastService.success(`General Ledger ${extension.toUpperCase()} downloaded.`);
        },
        error: (error) => {
          this.isExporting.set(false);
          this.exportFormat.set(null);
          this.toastService.error(error?.error?.message || 'Failed to export the General Ledger report.');
        },
      });
  }

  printReport(): void {
    document.body.classList.add('gl-printing');
    const cleanup = () => {
      document.body.classList.remove('gl-printing');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 60_000);
  }

  // --- Private helpers -----------------------------------------------------

  private initialRange(): { from: string; to: string } {
    return computePresetRange('this_fy', todayInTimeZone('Asia/Calcutta'), 4) ?? {
      from: todayInTimeZone('Asia/Calcutta'),
      to: todayInTimeZone('Asia/Calcutta'),
    };
  }

  private validateDates(): boolean {
    const from = this.fromDate();
    const to = this.toDate();
    if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
      this.errorMessage.set('Please select valid From and To dates.');
      return false;
    }
    if (from > to) {
      this.errorMessage.set('From date cannot be later than To date.');
      return false;
    }
    return true;
  }

  private buildFilters(): GeneralLedgerReportFilters {
    return {
      date_from: this.fromDate(),
      date_to: this.toDate(),
      fiscal_year_start_month: this.fiscalYearStartMonth,
      industry_ids: [...this.selectedStationIds()],
      company_id: null,
      account_ids: this.accountScope() === 'selected' ? [...this.selectedAccountIds()] : [],
      account_types: [...this.selectedAccountTypeIds()],
      account_group_ids: [...this.selectedAccountGroupIds()],
      journal_ids: [...this.selectedJournalIds()],
      partner_ids: this.isAdminMode() ? [] : [...this.selectedPartnerIds()],
      include_draft: this.includeDraft(),
      only_with_transactions: this.onlyWithTransactions(),
      only_nonzero: this.onlyNonzero(),
      search: this.searchTerm().trim(),
    };
  }

  private buildFilterSignature(): string {
    return JSON.stringify(this.buildFilters());
  }

  private toNumberList(values: (number | string)[]): number[] {
    return (values ?? [])
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value));
  }

  private selectedOptionNames(
    options: CommonDropdownOption[],
    selectedIds: number[],
    fallbackLabel: string,
  ): string {
    if (selectedIds.length === 0) return fallbackLabel;
    const names = selectedIds
      .map((id) => options.find((option) => Number(option.id) === Number(id))?.name)
      .filter((name): name is string => !!name);
    return names.length > 0 ? names.join(', ') : `${selectedIds.length} selected`;
  }

  private setTxLoading(accountId: number, loading: boolean): void {
    const next = new Set(this.txLoading());
    if (loading) {
      next.add(accountId);
    } else {
      next.delete(accountId);
    }
    this.txLoading.set(next);
  }

  private setTxError(accountId: number, message: string | null): void {
    const next = new Map(this.txErrors());
    if (message) {
      next.set(accountId, message);
    } else {
      next.delete(accountId);
    }
    this.txErrors.set(next);
  }

  private applyFilterOptions(report: GeneralLedgerReportData): void {
    const options = report.filter_options;
    if (!options) return;

    if (Array.isArray(options.journals)) {
      this.journalOptions.set(this.toFilterDropdownOptions(options.journals));
      this.selectedJournalIds.update((current) =>
        this.onlyAvailableIds(current, this.journalOptions()),
      );
    }
    if (Array.isArray(options.account_groups)) {
      this.accountGroupOptions.set(this.toFilterDropdownOptions(options.account_groups));
      this.selectedAccountGroupIds.update((current) =>
        this.onlyAvailableIds(current, this.accountGroupOptions()),
      );
    }
    if (Array.isArray(options.account_types) && options.account_types.length > 0) {
      this.accountTypeOptions.set(
        options.account_types
          .map((type) => ({ id: Number(type.id), name: type.name }))
          .filter((option) => Number.isFinite(option.id) && !!option.name),
      );
      this.selectedAccountTypeIds.update((current) =>
        this.onlyAvailableIds(current, this.accountTypeOptions()),
      );
    }
  }

  private toFilterDropdownOptions(
    items: { id: number; name: string; code?: string | null }[],
  ): CommonDropdownOption[] {
    return items
      .map((item) => ({
        id: Number(item.id),
        name: item.code ? `${item.code} - ${item.name}` : item.name,
      }))
      .filter((option) => Number.isFinite(Number(option.id)) && !!option.name);
  }

  private onlyAvailableIds(
    selectedIds: number[],
    options: CommonDropdownOption[],
  ): number[] {
    const available = new Set(options.map((option) => Number(option.id)));
    return selectedIds.filter((id) => available.has(Number(id)));
  }

  private loadStationOptions(onLoaded?: () => void): void {
    this.isStationLoading.set(true);
    this.topbarService
      .getAccessFuelStationList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStationLoading.set(false);
          const stations = res?.status ? (res.fuel_stations ?? res.data ?? []) : [];
          const options: CommonDropdownOption[] = stations
            .map((station) => ({
              id: Number(station.industry_id ?? station.id),
              name: station.fuel_station_name ?? station.fuel_station ?? '',
            }))
            .filter((option) => Number.isFinite(Number(option.id)) && Number(option.id) > 0);
          this.stationOptions.set(options);
          const activeStationId = Number(this.topbarService.fuelStationId() ?? 0);
          if (
            this.selectedStationIds().length === 0 &&
            Number.isSafeInteger(activeStationId) &&
            activeStationId > 0 &&
            options.some((option) => Number(option.id) === activeStationId)
          ) {
            this.selectedStationIds.set([activeStationId]);
          }
          onLoaded?.();
        },
        error: (error) => {
          this.isStationLoading.set(false);
          this.toastService.error(error?.error?.message || 'Failed to load fuel stations.');
          onLoaded?.();
        },
      });
  }

  private loadAccountOptions(): void {
    this.isAccountLoading.set(true);
    const payload = { page: 1, limit: 1000, column: null, search_word: null };
    const request$ = this.isAdminMode()
      ? this.adminCoaService.getAccountList(payload)
      : this.clientCoaService.getAccountList(payload);
    request$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isAccountLoading.set(false);
        if (res?.status && res.data) {
          this.accountOptions.set(
            res.data.map((account) => ({
              id: Number(account.id),
              name: `${account.code} - ${account.name}`,
            })),
          );
        }
      },
      error: () => {
        this.isAccountLoading.set(false);
      },
    });
  }

  private loadAccountTypeOptions(): void {
    this.isAccountTypeLoading.set(true);
    const request$ = this.isAdminMode()
      ? this.adminCoaService.getAccountTypeDropdown()
      : this.clientCoaService.getAccountTypeDropdown();
    request$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.isAccountTypeLoading.set(false);
        if (res?.status && res.data) {
          this.accountTypeOptions.set(
            res.data.map((type) => ({ id: Number(type.id), name: type.name })),
          );
        }
      },
      error: () => {
        this.isAccountTypeLoading.set(false);
      },
    });
  }

  private loadPartnerOptions(): void {
    if (this.isAdminMode()) return;
    this.isPartnerLoading.set(true);
    this.journalEntriesService
      .getPartnersDropdown({ industry_ids: [...this.selectedStationIds()] })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isPartnerLoading.set(false);
          const partners = res?.status && res.data ? res.data : [];
          this.partnerOptions.set(
            partners.map((partner) => ({
              id: Number(partner.id),
              name: partner.partner_name ?? partner.name ?? partner.mobile_user_name ?? '',
            })),
          );
        },
        error: () => {
          this.isPartnerLoading.set(false);
        },
      });
  }
}
