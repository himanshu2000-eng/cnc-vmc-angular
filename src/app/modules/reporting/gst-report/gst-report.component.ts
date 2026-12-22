import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { DateRangeFilterComponent } from '../../../shared/components/date-range-filter/date-range-filter.component';
import { DateRangeUtcResult, computeDateFilterRange } from '../../../shared/utils/date.util';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { ENTITY_LINK_ORIGIN_KEY } from '../../../shared/utils/entity-route.util';
import {
  CreateVatStatementPayload,
  UnifiedVatLedgerListItem,
  UnifiedVatLedgerListPayload,
  VatLedgerSummaryData,
  VatLedgerSummaryPayload,
} from '../vat-report/vat-report.model';
import { GstReportService } from './gst-report.service';

const EMPTY_SUMMARY: VatLedgerSummaryData = {
  sales_vat: 0,
  purchase_vat: 0,
  net_vat: 0,
  previous_tax_credit: 0,
  net_payable_vat: 0,
  from_date: null,
  to_date: null,
  deadline_message: null,
  message_color: null,
  status: 'pending',
  statement_id: null,
  statement_name: null,
  fuel_summary: [],
};

@Component({
  selector: 'app-gst-report',
  templateUrl: './gst-report.component.html',
  styleUrls: ['./gst-report.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GstReportComponent implements OnInit {
  private readonly gstReportService = inject(GstReportService);
  private readonly topbarService = inject(TopbarService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('dateFilter') private readonly dateFilterComponent?: DateRangeFilterComponent;

  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly periodType = signal<'monthly' | 'quarterly' | string>('monthly');
  readonly isSummaryLoading = signal(false);
  readonly isListLoading = signal(false);
  readonly isCreatingStatement = signal(false);
  readonly searchQuery = signal('');
  readonly fromDate = signal<string | null>(computeDateFilterRange('this_month').from_date);
  readonly toDate = signal<string | null>(computeDateFilterRange('this_month').to_date);
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly summaryData = signal<VatLedgerSummaryData>({ ...EMPTY_SUMMARY });
  readonly ledgerList = signal<UnifiedVatLedgerListItem[]>([]);
  readonly stationOptions = signal<CommonDropdownOption[]>([]);
  readonly selectedStationIds = signal<number[]>(
    this.authService.getStoredIndustryId() ? [this.authService.getStoredIndustryId()!] : [],
  );
  readonly isStationLoading = signal(false);
  readonly activeTab = signal<'ledger' | 'fuel_summary'>('ledger');
  readonly fuelSummaryViewMode = signal<'table' | 'cards'>('table');

  readonly emptyListMessage = computed(() =>
    this.searchQuery().trim()
      ? 'No entries match your search criteria'
      : 'No ledger entries recorded for the selected period'
  );

  readonly fuelSummaryList = computed(() => {
    const list = this.summaryData().fuel_summary ?? [];
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return list;
    return list.filter((item) =>
      item.product_name?.toLowerCase().includes(query) ||
      item.unit_name?.toLowerCase().includes(query)
    );
  });

  readonly fuelSummaryTotals = computed(() => {
    const list = this.fuelSummaryList();
    return list.reduce(
      (acc, item) => ({
        sales_taxable: acc.sales_taxable + (item.sales_taxable || 0),
        sales_tax: acc.sales_tax + (item.sales_tax || 0),
        purchase_taxable: acc.purchase_taxable + (item.purchase_taxable || 0),
        purchase_tax: acc.purchase_tax + (item.purchase_tax || 0),
        net_tax: acc.net_tax + (item.net_tax || 0),
      }),
      { sales_taxable: 0, sales_tax: 0, purchase_taxable: 0, purchase_tax: 0, net_tax: 0 }
    );
  });

  readonly emptyFuelSummaryMessage = computed(() =>
    this.searchQuery().trim()
      ? 'No commodities match your search criteria'
      : 'No commodity breakdown recorded for the selected period'
  );

  onTabChange(tab: 'ledger' | 'fuel_summary'): void {
    this.activeTab.set(tab);
  }

  onFuelSummaryViewModeChange(mode: 'table' | 'cards'): void {
    this.fuelSummaryViewMode.set(mode);
  }

  ngOnInit(): void {
    if (this.selectedStationIds().length === 0) {
      const currentStationId = this.authService.getStoredIndustryId();
      if (currentStationId) {
        this.selectedStationIds.set([currentStationId]);
      }
    }
    this.loadStationOptions();
    this.loadVatLedgerSummary({ from_date: this.fromDate(), to_date: this.toDate() });
    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stationId) => {
        if (stationId) {
          this.selectedStationIds.set([Number(stationId)]);
        }
        this.currentPage.set(1);
        this.loadVatLedgerSummary({ from_date: this.fromDate(), to_date: this.toDate() });
      });
  }

  onStationFilterChange(stationIds: (number | string)[]): void {
    this.selectedStationIds.set(stationIds.map(Number));
    this.currentPage.set(1);
    this.loadVatLedgerSummary({ from_date: this.fromDate(), to_date: this.toDate() });
  }

  onSearchInput(query: string): void {
    this.searchQuery.set(query);
  }

  onSearchSubmit(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
    this.loadLedgerList();
  }

  onSearchClear(): void {
    this.onSearchSubmit('');
  }

  onDateFilterChange({ from_date, to_date }: DateRangeUtcResult): void {
    this.fromDate.set(from_date);
    this.toDate.set(to_date);
    this.currentPage.set(1);
    this.loadVatLedgerSummary(from_date || to_date ? { from_date, to_date } : undefined);
  }

  onPreviousPeriod(): void {
    // VAT/GST reporting is always a fixed one-month period.
    this.dateFilterComponent?.navigatePreviousPeriod(1, this.fromDate());
  }

  onNextPeriod(): void {
    this.dateFilterComponent?.navigateNextPeriod(1, this.toDate() || this.fromDate());
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadLedgerList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.currentPage.set(1);
    this.loadLedgerList();
  }

  onCreateStatement(): void {
    if (!this.fromDate() || !this.toDate()) {
      this.toastService.error('Please select a date range first');
      return;
    }

    this.isCreatingStatement.set(true);
    // A statement always belongs to the fuel station currently selected in the
    // topbar switcher. The report's multi-station filter is display-only and
    // must not widen the statement.
    const activeStationId = Number(this.topbarService.industryId() ?? this.authService.getStoredIndustryId() ?? 0);
    const payload: CreateVatStatementPayload = {
      from_date: this.fromDate(),
      to_date: this.toDate(),
      industry_id: activeStationId > 0 ? activeStationId : null,
      industry_ids: activeStationId > 0 ? [activeStationId] : null,
    };

    this.gstReportService
      .createVatStatement(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isCreatingStatement.set(false);
          if (this.selectedStationIds().length > 1) {
            this.toastService.info('Statement created for the currently selected fuel station only.');
          }
          this.toastService.success(res?.message || 'GST statement created successfully');
          const id = res?.data?.id;
          if (id) this.router.navigate(['/reporting/gst-statement', id]);
        },
        error: (err) => {
          this.isCreatingStatement.set(false);
          this.toastService.error(err?.error?.message || 'Failed to create GST statement');
        },
      });
  }

  onViewStatements(): void {
    this.router.navigate(['/reporting/gst-statements']);
  }

  onOpenStatement(id?: number | string | null): void {
    if (id) this.router.navigate(['/reporting/gst-statement', id]);
  }

  /** Opens the record (invoice, bill, journal entry or statement entry) behind a ledger row. */
  openLedgerRecord(item: UnifiedVatLedgerListItem): void {
    const moveId = Number(item.move_id);
    if (!Number.isFinite(moveId) || moveId <= 0) return;

    const moveName = (item.move_name ?? '').trim();
    const statementName = this.summaryData().statement_name ?? null;
    const isStatementMove = this.isStatementMove(item);
    // Fall back to the statement shown by the report when the API row does not
    // expose its own statement link (older API builds).
    const statementId =
      Number(item.tax_statement_id) || (isStatementMove ? Number(this.summaryData().statement_id) || null : null);

    // Moves generated by the tax statement (closing, tax payment, refund, adjustment)
    // belong to the statement, so open the statement's closing-entry record.
    if (statementId && isStatementMove) {
      void this.router.navigate(['/reporting/gst-statement', statementId, 'closing-entry', moveId], {
        state: {
          statementId,
          statementName,
          reportType: 'gst',
          isRefund: item.is_refund === true || moveName.toUpperCase().startsWith('TAX-REFUND/'),
        },
      });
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
      state: statementId
        ? { statementId, statementName, reportType: 'gst' }
        : this.ledgerLinkState(),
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
    return {
      [ENTITY_LINK_ORIGIN_KEY]: {
        label: 'GST Reporting',
        commands: ['/reporting/gst'],
        iconSrc: 'assets/configuration/client-vat.png',
      },
    };
  }

  private loadStationOptions(): void {
    this.isStationLoading.set(true);
    this.topbarService
      .getAccessIndustryList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStationLoading.set(false);
          const stations = res?.status ? res.industries ?? res.data ?? [] : [];
          this.stationOptions.set(
            stations.map((station) => ({
              id: Number(station.industry_id),
              name: station.industry_name ?? '',
            })),
          );

          if (this.selectedStationIds().length === 0) {
            const currentStationId =
              this.authService.getStoredIndustryId() ??
              res?.selected_industry?.industry_id ??
              res?.selected_industry?.id;
            if (currentStationId && stations.some((s) => Number(s.industry_id) === Number(currentStationId))) {
              this.selectedStationIds.set([Number(currentStationId)]);
              this.currentPage.set(1);
              this.loadVatLedgerSummary({ from_date: this.fromDate(), to_date: this.toDate() });
            }
          }
        },
        error: (err) => {
          this.isStationLoading.set(false);
          this.toastService.error(err?.error?.message || 'Failed to load fuel stations');
        },
      });
  }

  private loadVatLedgerSummary(payload?: VatLedgerSummaryPayload): void {
    this.isSummaryLoading.set(true);
    const req: VatLedgerSummaryPayload = {
      industry_ids: this.selectedStationIds(),
      ...payload,
    };

    this.gstReportService
      .getVatLedgerSummary(req)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSummaryLoading.set(false);
          if (res?.status && res.data) {
            this.summaryData.set(res.data);

            const period = res.data.period_type?.toLowerCase().trim();
            if (period) this.periodType.set(period);

            if (!payload?.from_date && !payload?.to_date && res.data.from_date && res.data.to_date) {
              this.fromDate.set(res.data.from_date);
              this.toDate.set(res.data.to_date);
              this.dateFilterComponent?.setCustomRange(res.data.from_date, res.data.to_date, false);
            }
          } else {
            this.summaryData.set({ ...EMPTY_SUMMARY });
          }
          this.loadLedgerList();
        },
        error: (err) => {
          this.isSummaryLoading.set(false);
          this.toastService.error(err?.error?.message || 'Failed to load GST ledger summary');
          this.loadLedgerList();
        },
      });
  }

  private loadLedgerList(): void {
    this.isListLoading.set(true);
    const payload: UnifiedVatLedgerListPayload = {
      industry_ids: this.selectedStationIds(),
      from_date: this.fromDate(),
      to_date: this.toDate(),
      search_word: this.searchQuery().trim(),
      page: this.currentPage(),
      limit: this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize(),
    };

    this.gstReportService
      .getVatLedgerEntriesList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isListLoading.set(false);
          this.ledgerList.set(res?.status ? res.data ?? [] : []);
          this.totalRecords.set(res?.status ? res.total_records ?? 0 : 0);
        },
        error: (err) => {
          this.isListLoading.set(false);
          this.toastService.error(err?.error?.message || 'Failed to load ledger list');
        },
      });
  }
}
