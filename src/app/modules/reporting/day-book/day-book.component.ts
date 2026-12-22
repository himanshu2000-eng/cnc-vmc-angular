import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DayBookCategory, DayBookDay, DayBookReport, DayBookTransaction } from './day-book.model';
import { DayBookService } from './day-book.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { SharedModule } from '../../../shared/shared.module';

const CATEGORY_KEYS = ['customer_invoice', 'customer_payment', 'vendor_bill', 'vendor_payment'] as const;

const CATEGORY_LABELS: Record<string, string> = {
  customer_invoice: 'Customer Invoice',
  customer_payment: 'Customer Payment',
  vendor_bill: 'Vendor Bill',
  vendor_payment: 'Vendor Payment',
};

@Component({
  selector: 'app-day-book',
  standalone: true,
  imports: [CommonModule, FormsModule, SharedModule],
  templateUrl: './day-book.component.html',
  styleUrls: ['./day-book.component.scss'],
})
export class DayBookComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(DayBookService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly topbar = inject(TopbarService);
  private readonly destroyRef = inject(DestroyRef);

  mode: 'admin' | 'client' = 'client';
  loading = false;
  error = '';
  report: DayBookReport | null = null;
  expanded = new Set<string>();

  filters = {
    date_from: '',
    date_to: '',
    industry_id: null as number | null,
    partner_id: null as number | null,
  };

  ngOnInit(): void {
    this.mode = this.route.snapshot.data['mode'] === 'admin' ? 'admin' : 'client';
    this.setDefaultPeriod();
    if (this.mode === 'client') {
      const activeStationId = Number(this.topbar.fuelStationId() ?? 0);
      if (Number.isSafeInteger(activeStationId) && activeStationId > 0) {
        this.filters.industry_id = activeStationId;
      }
      this.topbar.fuelStationChanged$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((stationId) => {
          const nextStationId = Number(stationId);
          this.filters.industry_id =
            Number.isSafeInteger(nextStationId) && nextStationId > 0 ? nextStationId : null;
          this.expanded.clear();
          this.load();
        });
    }
    this.load();
  }

  private setDefaultPeriod(): void {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    this.filters.date_from = this.iso(first);
    this.filters.date_to = this.iso(last);
  }

  private iso(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return date.getFullYear() + '-' + month + '-' + day;
  }

  buildBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    const f = this.filters;
    return {
      date_from: f.date_from,
      date_to: f.date_to,
      industry_id: f.industry_id || undefined,
      partner_id: f.partner_id || undefined,
      ...overrides,
    };
  }

  load(): void {
    if (!this.filters.date_from || !this.filters.date_to) {
      this.error = 'From Date and To Date are required.';
      return;
    }
    if (this.filters.date_from > this.filters.date_to) {
      this.error = 'From Date must be on or before To Date.';
      return;
    }
    this.loading = true;
    this.error = '';
    this.service.report(this.buildBody()).subscribe({
      next: (report) => {
        const summary = report?.summary;
        const days = (report as unknown as { days?: unknown } | null)?.days;
        if (!report || !Array.isArray(days) || !summary || typeof summary.total_transactions !== 'number') {
          this.report = undefined;
          this.error = 'The Day Book API returned an outdated report format. Restart or deploy the updated backend and try again.';
          this.loading = false;
          this.cdr.markForCheck();
          return;
        }
        this.report = report;
        this.expanded.clear();
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        const apiMessage = err?.error?.detail || err?.error?.message || err?.message;
        this.error = apiMessage
          ? String(apiMessage)
          : 'Failed to load the Day Book Report (HTTP ' + (err?.status ?? 'unknown') + ').';
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  applyFilters(): void {
    this.load();
  }

  resetFilters(): void {
    this.setDefaultPeriod();
    this.filters = {
      ...this.filters,
      partner_id: null,
    };
    this.load();
  }

  reload(): void {
    this.load();
  }

  private categoryKey(raw: string | null | undefined): string {
    const key = (raw ?? '').toLowerCase();
    if (key.includes('customer') && key.includes('payment')) { return 'customer_payment'; }
    if (key.includes('customer')) { return 'customer_invoice'; }
    if (key.includes('vendor') && key.includes('payment')) { return 'vendor_payment'; }
    if (key.includes('vendor')) { return 'vendor_bill'; }
    return key;
  }

  categoriesFor(day: DayBookDay): DayBookCategory[] {
    return CATEGORY_KEYS.map((key) => {
      const found = (day.categories ?? []).find((category) => this.categoryKey(category.key) === key);
      return {
        key,
        label: found?.label || CATEGORY_LABELS[key],
        total_debit: found?.total_debit ?? '0',
        total_credit: found?.total_credit ?? '0',
        transaction_count: found?.transaction_count ?? 0,
        transactions: found?.transactions ?? [],
      };
    });
  }

  private expandKey(day: DayBookDay, category: DayBookCategory): string {
    return day.date + '|' + this.categoryKey(category.key);
  }

  toggleCategory(day: DayBookDay, category: DayBookCategory): void {
    if ((category.transaction_count ?? 0) <= 0) {
      return;
    }
    const key = this.expandKey(day, category);
    if (this.expanded.has(key)) { this.expanded.delete(key); } else { this.expanded.add(key); }
  }

  isExpanded(day: DayBookDay, category: DayBookCategory): boolean {
    return this.expanded.has(this.expandKey(day, category));
  }

  detailUrl(category: string, accountMoveId: number): string {
    const key = this.categoryKey(category);
    const customerBase = this.mode === 'client' ? '/client-customers' : '/customers';
    const vendorBase = this.mode === 'client' ? '/client-vendor' : '/vendors';
    switch (key) {
      case 'customer_invoice':
        return customerBase + '/invoices/details/' + accountMoveId;
      case 'customer_payment':
        return customerBase + '/payments/details/' + accountMoveId;
      case 'vendor_bill':
        return vendorBase + '/bills/details/' + accountMoveId;
      case 'vendor_payment':
        return vendorBase + '/payments/details/' + accountMoveId;
      default:
        return '';
    }
  }

  navigateToTransaction(transaction: DayBookTransaction): void {
    const url = this.detailUrl(transaction.category, transaction.detail_id ?? transaction.id);
    if (url) {
      this.router.navigateByUrl(url);
    }
  }

  formatDate(value: string | null | undefined): string {
    if (!value) { return ''; }
    const date = new Date(value + 'T00:00:00');
    if (isNaN(date.getTime())) { return value; }
    return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  }

  get currencySymbol(): string { return this.report?.currency?.symbol || ''; }

  get precision(): number { return this.report?.currency?.precision ?? 2; }

  money(value: string | null | undefined): string {
    if (value === null || value === undefined || value === '') { return ''; }
    const amount = Number(value);
    if (isNaN(amount)) { return value; }
    const locale = (this.report?.currency?.code || '').toUpperCase() === 'INR' ? 'en-IN' : undefined;
    return amount.toLocaleString(locale, { minimumFractionDigits: this.precision, maximumFractionDigits: this.precision });
  }

  moneyWithSymbol(value: string | null | undefined): string {
    return this.currencySymbol + this.money(value);
  }

  download(format: 'xlsx' | 'pdf'): void {
    const body = this.buildBody({ export_format: format });
    this.service.export(body).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'day-book-report-' + this.filters.date_from + '-' + this.filters.date_to + '.' + format;
        anchor.click();
        window.URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.error = err?.error?.message || 'Export failed.';
        this.cdr.markForCheck();
      },
    });
  }

  trackByDay(_index: number, day: DayBookDay): string { return day.date; }
  trackByCategory(_index: number, category: DayBookCategory): string { return category.key; }
  trackByTransaction(_index: number, transaction: DayBookTransaction): number { return transaction.id; }
}
