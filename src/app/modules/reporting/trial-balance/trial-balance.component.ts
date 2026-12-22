import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { SharedModule } from '../../../shared/shared.module';
import { TrialBalanceReport, TrialBalanceRow } from './trial-balance.model';
import { TrialBalanceService } from './trial-balance.service';

type Preset = { label: string; range: () => { from: string; to: string } };

type TrialBalanceDisplayRow = {
  key: number | string;
  account: TrialBalanceRow;
  clickable: boolean;
  cells: { text: string; numeric: boolean }[];
};

type TrialBalanceColumn = {
  key: keyof TrialBalanceRow;
  label: string;
  numeric?: boolean;
  format?: 'money' | 'accountType' | 'accountGroup';
};

@Component({
  selector: 'app-trial-balance',
  standalone: true,
  imports: [CommonModule, FormsModule, SharedModule],
  templateUrl: './trial-balance.component.html',
  styleUrls: ['./trial-balance.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrialBalanceComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(TrialBalanceService);
  private readonly topbar = inject(TopbarService);
  private readonly cdr = inject(ChangeDetectorRef);

  mode: 'admin' | 'client' = 'admin';
  fromDate = '';
  toDate = '';
  search = '';
  includeZero = true;

  readonly stationOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedStationIds = signal<number[]>([]);
  isStationLoading = false;

  report: TrialBalanceReport | null = null;
  rows: TrialBalanceDisplayRow[] = [];
  loading = false;
  error = '';

  selected: TrialBalanceRow | null = null;
  transactions: any = null;
  txLoading = false;

  private requestId = 0;

  readonly presets: Preset[] = [
    { label: 'This Month', range: () => this.monthRange(0) },
    { label: 'Last Month', range: () => this.monthRange(-1) },
    { label: 'This Quarter', range: () => this.quarterRange() },
    { label: 'This Fiscal Year', range: () => this.fiscalYearRange() },
    { label: 'Today', range: () => ({ from: this.iso(new Date()), to: this.iso(new Date()) }) },
  ];

  ngOnInit(): void {
    this.mode = this.route.snapshot.data['mode'] === 'client' ? 'client' : 'admin';
    const fiscal = this.fiscalYearRange();
    this.fromDate = fiscal.from;
    this.toDate = fiscal.to;
    if (this.mode === 'client') {
      this.loadStationOptions();
    } else {
      this.run();
    }
  }

  /**
   * Load the stations this user may report on and default to the active station.
   * The report is station-scoped: without an explicit station the backend falls
   * back to the shared-master-only admin scope, which hides station accounts.
   */
  private loadStationOptions(): void {
    this.isStationLoading = true;
    this.topbar.getAccessFuelStationList().subscribe({
      next: (res: any) => {
        this.isStationLoading = false;
        this.cdr.markForCheck();
        const stations = res?.status ? (res.fuel_stations ?? res.data ?? []) : [];
        const options: CommonDropdownOption[] = stations
          .map((station: any) => ({
            id: Number(station.industry_id ?? station.id),
            name: station.fuel_station_name ?? station.fuel_station ?? '',
          }))
          .filter((option) => Number.isFinite(Number(option.id)) && Number(option.id) > 0);
        this.stationOptions.set(options);
        const activeStationId = Number(this.topbar.fuelStationId() ?? 0);
        if (
          this.selectedStationIds().length === 0 &&
          Number.isSafeInteger(activeStationId) &&
          activeStationId > 0 &&
          options.some((option) => Number(option.id) === activeStationId)
        ) {
          this.selectedStationIds.set([activeStationId]);
        }
        this.run();
      },
      error: () => {
        this.isStationLoading = false;
        this.run();
      },
    });
  }

  onStationFilterChange(stationIds: (number | string)[]): void {
    this.selectedStationIds.set(
      (stationIds ?? [])
        .map((id) => Number(id))
        .filter((id) => Number.isSafeInteger(id) && id > 0),
    );
    this.run();
  }

  applyPreset(preset: Preset): void {
    const range = preset.range();
    this.fromDate = range.from;
    this.toDate = range.to;
    this.run();
  }

  run(): void {
    if (!this.fromDate || !this.toDate) {
      this.error = 'Select both from and to dates.';
      return;
    }
    if (this.fromDate > this.toDate) {
      this.error = 'From date cannot be after the to date.';
      return;
    }
    const requestId = ++this.requestId;
    this.loading = true;
    this.error = '';
    this.service
      .report({
        date_from: this.fromDate,
        date_to: this.toDate,
        industry_ids: this.mode === 'client' ? this.selectedStationIds() : undefined,
        search: this.search ? this.search.trim() : undefined,
        include_zero_balances: this.includeZero,
        group_by: 'account',
        fetch_all: true,
      })
      .subscribe({
        next: (data) => {
          if (requestId !== this.requestId) { return; }
          this.report = data;
          this.rows = this.buildRows(data);
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          if (requestId !== this.requestId) { return; }
          this.loading = false;
          this.error = (err && err.error && err.error.message) || 'Unable to load the trial balance.';
          this.cdr.markForCheck();
        },
      });
  }

  /**
   * Single source of truth for the table grid. The header row and every body
   * cell are rendered from this list, so a label can never drift out of line
   * with the column it describes.
   */
    readonly columns: TrialBalanceColumn[] = [
    { key: 'account_code', label: 'Code' },
    { key: 'account_name', label: 'Account Name' },
    { key: 'account_type', label: 'Account Type', format: 'accountType' },
    { key: 'account_group', label: 'Account Group', format: 'accountGroup' },
    { key: 'opening_debit', label: 'Opening Dr', numeric: true, format: 'money' },
    { key: 'opening_credit', label: 'Opening Cr', numeric: true, format: 'money' },
    { key: 'period_debit', label: 'Period Dr', numeric: true, format: 'money' },
    { key: 'period_credit', label: 'Period Cr', numeric: true, format: 'money' },
    { key: 'closing_debit', label: 'Closing Dr', numeric: true, format: 'money' },
    { key: 'closing_credit', label: 'Closing Cr', numeric: true, format: 'money' },
  ];

  private static readonly accountTypeLabels: Record<string, string> = {
    asset_cash: 'Bank and Cash',
    asset_bank: 'Bank and Cash',
    asset_receivable: 'Receivable',
    asset_current: 'Current Assets',
    asset_fixed: 'Fixed Assets',
    liability_payable: 'Payable',
    liability_current: 'Current Liabilities',
    liability_credit_card: 'Credit Card',
    equity: 'Equity',
    equity_unaffected: 'Current Year Earnings',
    // legacy / alternate spellings
    asset: 'Asset',
    current_asset: 'Current Assets',
    fixed_asset: 'Fixed Assets',
    liability: 'Liability',
    income: 'Income',
    revenue: 'Income',
    expense: 'Expense',
    cost_of_sales: 'Cost of Sales',
  };

  private static readonly accountTypeByCode: Record<string, string> = {
    '140000': 'Current Assets',
  };

  private static readonly accountGroupByCode: Record<string, string> = {
    '101000': 'Cash & Cash Equivalents',
    '102000': 'Cash & Cash Equivalents',
    '120000': 'Trade Receivables',
    '140000': 'Inventories',
    '150000': 'Property, Plant & Equipment',
    '210000': 'Trade Payables',
    '220000': 'Tax Payables',
    '221000': 'Tax Receivables',
    '230000': 'Current Liabilities',
    '300000': 'Capital',
    '390000': 'Equity',
  };

  private static readonly accountGroupByPrefix: Record<string, string> = {
    '10': 'Cash & Cash Equivalents',
    '12': 'Trade Receivables',
    '14': 'Inventories',
    '15': 'Property, Plant & Equipment',
    '21': 'Trade Payables',
    '22': 'Tax Payables',
    '23': 'Current Liabilities',
    '30': 'Capital',
    '39': 'Equity',
  };

  private static readonly accountGroupByType: Record<string, string> = {
    asset_cash: 'Cash & Cash Equivalents',
    asset_bank: 'Cash & Cash Equivalents',
    asset_receivable: 'Trade Receivables',
    asset_current: 'Current Assets',
    asset_fixed: 'Property, Plant & Equipment',
    liability_payable: 'Trade Payables',
    liability_current: 'Current Liabilities',
    liability_credit_card: 'Current Liabilities',
    equity: 'Capital',
    equity_unaffected: 'Equity',
  };

  /** Format every visible cell once, so rendering never re-runs the formatters. */
  private buildRows(report: TrialBalanceReport): TrialBalanceDisplayRow[] {
    return (report.rows ?? []).map((row: TrialBalanceRow) => ({
      key: row.account_id ?? row.account_code ?? row.account_name,
      account: row,
      clickable: Boolean(row.account_id),
      cells: this.columns.map((column: TrialBalanceColumn) => ({
        text: this.cellValue(row, column),
        numeric: Boolean(column.numeric),
      })),
    }));
  }

  trackByColumnIndex(_index: number, column: TrialBalanceColumn): string {
    return column.key;
  }

  trackByRow(_index: number, row: TrialBalanceDisplayRow): number | string {
    return row.key;
  }

  trackByCell(index: number, cell: { text: string; numeric: boolean }): string {
    return index + cell.text;
  }

  trackByTransaction(index: number, tx: any): string {
    return (tx && (tx.move_id ?? tx.id)) ?? index;
  }

  cellValue(row: TrialBalanceRow, column: TrialBalanceColumn): string {
    const raw = (row as unknown as Record<string, unknown>)[column.key];
    if (column.format === 'money') { return this.money(raw as string); }
    if (column.format === 'accountType') { return this.accountTypeLabel(row); }
    if (column.format === 'accountGroup') { return this.accountGroupLabel(row); }
    return raw === null || raw === undefined ? '' : String(raw);
  }

  /** Professional account type label for a stored account type code/name. */
  accountTypeLabel(row: TrialBalanceRow): string {
    const code = (row.account_code ?? '').trim();
    const override = TrialBalanceComponent.accountTypeByCode[code];
    if (override) { return override; }
    const raw = (row.account_type ?? '').trim();
    const known = TrialBalanceComponent.accountTypeLabels[TrialBalanceComponent.normalise(raw)];
    if (known) { return known; }
    return raw ? TrialBalanceComponent.titleCase(raw) : '\u2014';
  }

  /** Chart of accounts group: the stored parent account name, else the CoA mapping. */
  accountGroupLabel(row: TrialBalanceRow): string {
    const provided = (row.account_group ?? '').trim();
    if (provided) { return TrialBalanceComponent.titleCase(provided); }
    const code = (row.account_code ?? '').trim();
    const exact = TrialBalanceComponent.accountGroupByCode[code];
    if (exact) { return exact; }
    const digits = code.replace(/\D/g, '');
    const prefix = TrialBalanceComponent.accountGroupByPrefix[digits.slice(0, 2)];
    if (prefix) { return prefix; }
    const byType = TrialBalanceComponent.accountGroupByType[TrialBalanceComponent.normalise(row.account_type ?? '')];
    return byType ?? '\u2014';
  }

  private static normalise(value: string): string {
    return value.trim().toLowerCase().replace(/[\s_-]+/g, '_');
  }

  private static titleCase(value: string): string {
    return value.replace(/[_-]+/g, ' ').toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  }

  get hasActivity(): boolean {
    const s = this.report?.summary;
    if (!s) { return false; }
    return !this.isZero(s.opening_debit) || !this.isZero(s.opening_credit)
      || !this.isZero(s.period_debit) || !this.isZero(s.period_credit);
  }

  get statusTone(): 'ok' | 'bad' | 'neutral' {
    if (!this.report || !this.hasActivity) { return 'neutral'; }
    return this.report.summary.is_balanced ? 'ok' : 'bad';
  }

  get statusLabel(): string {
    if (!this.report) { return '—'; }
    if (!this.hasActivity) { return 'No activity'; }
    return this.report.summary.is_balanced ? 'Balanced' : 'Out of balance';
  }

  formatDate(value?: string | null): string {
    if (!value) { return '—'; }
    const parts = value.slice(0, 10).split('-');
    if (parts.length !== 3) { return value; }
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(d.getTime())) { return value; }
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  showZeroBalances(): void {
    this.includeZero = true;
    this.run();
  }

  clearSearch(): void {
    this.search = '';
    this.run();
  }

  refresh(): void {
    this.run();
  }

  private isZero(value: string | number | null | undefined): boolean {
    if (value === null || value === undefined || value === '') { return true; }
    const n = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.-]/g, ''));
    return !Number.isFinite(n) || n === 0;
  }

  openAccount(row: TrialBalanceRow): void {
    if (!row.account_id) { return; }
    this.selected = row;
    this.transactions = null;
    this.txLoading = true;
    this.service
      .transactions({
        account_id: row.account_id,
        date_from: this.fromDate,
        date_to: this.toDate,
        include_zero_balances: this.includeZero,
        page: 1,
        page_size: 100,
      })
      .subscribe({
        next: (data) => { this.transactions = data; this.txLoading = false; this.cdr.markForCheck(); },
        error: (err) => {
          this.txLoading = false;
          this.error = (err && err.error && err.error.message) || 'Unable to load account transactions.';
        this.cdr.markForCheck();
        },
      });
  }

  closeAccount(): void {
    this.selected = null;
    this.transactions = null;
  }

  export(format: 'xlsx' | 'pdf'): void {
    this.service
      .export({
        date_from: this.fromDate,
        date_to: this.toDate,
        search: this.search ? this.search.trim() : undefined,
        include_zero_balances: this.includeZero,
        group_by: 'account',
      }, format)
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'trial-balance_' + this.fromDate + '_' + this.toDate + '.' + format;
          link.click();
          window.URL.revokeObjectURL(url);
        },
        error: () => { this.error = 'Unable to export the trial balance.'; this.cdr.markForCheck(); },
      });
  }

  print(): void {
    this.service
      .print({
        date_from: this.fromDate,
        date_to: this.toDate,
        search: this.search ? this.search.trim() : undefined,
        include_zero_balances: this.includeZero,
        group_by: 'account',
      })
      .subscribe({
        next: (html) => {
          const popup = window.open('', '_blank', 'width=1100,height=800');
          if (popup) {
            popup.document.open();
            popup.document.write(html);
            popup.document.close();
            popup.focus();
          }
        },
        error: () => { this.error = 'Unable to print the trial balance.'; this.cdr.markForCheck(); },
      });
  }

  money(value: string | number | null | undefined): string {
    const symbol = (this.report && this.report.currency && this.report.currency.symbol) || '';
    const amount = Number(value === null || value === undefined ? 0 : value);
    if (Number.isNaN(amount)) { return symbol + '0.00'; }
    return symbol + amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  isNegative(value: string | number | null | undefined): boolean {
    return Number(value || 0) < 0;
  }

  private iso(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return date.getFullYear() + '-' + month + '-' + day;
  }

  private monthRange(offset: number): { from: string; to: string } {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
    return { from: this.iso(start), to: this.iso(end) };
  }

  private quarterRange(): { from: string; to: string } {
    const now = new Date();
    const startMonth = Math.floor(now.getMonth() / 3) * 3;
    const start = new Date(now.getFullYear(), startMonth, 1);
    const end = new Date(now.getFullYear(), startMonth + 3, 0);
    return { from: this.iso(start), to: this.iso(end) };
  }

  private fiscalYearRange(): { from: string; to: string } {
    const now = new Date();
    const year = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
    return { from: year + '-04-01', to: (year + 1) + '-03-31' };
  }
}
