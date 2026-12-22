import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { VatReportService } from '../vat-report/vat-report.service';

export interface TaxRefundListItem {
  id: number;
  rec_id?: number;
  name: string;
  date: string;
  move_date?: string;
  state: string;
  state_name: string;
  refund_amount: number;
  credit_amount: number;
  deduction_amount?: number;
  payment_type_name?: string;
  payment_account_name?: string;
  payment_id?: number | null;
  ref?: string;
}

@Component({
  selector: 'app-tax-refund-list',
  templateUrl: './tax-refund-list.component.html',
  styleUrls: ['./tax-refund-list.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaxRefundListComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly vatReportService = inject(VatReportService);
  private readonly toastService = inject(ToastService);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = signal(false);
  readonly refunds = signal<TaxRefundListItem[]>([]);
  readonly totalRecords = signal(0);
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchQuery = signal('');

  statementId: number | null = null;
  statementName: string | null = null;
  reportType: 'vat' | 'gst' = 'vat';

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
    const id = this.statementId;
    return this.isGst ? `/reporting/gst-statement/${id}` : `/reporting/vat-statement/${id}`;
  }

  readonly emptyListMessage = computed<string>(() => {
    if (this.searchQuery().trim()) {
      return 'No refund moves match your search criteria';
    }
    return 'No refund moves recorded for this tax statement';
  });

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
    }

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const idParam = Number(params.get('id'));
      if (idParam && Number.isFinite(idParam) && idParam > 0) {
        this.statementId = idParam;
        if (!this.statementName) {
          this.vatReportService
            .getVatStatementForm(idParam)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (res) => {
                if (res?.data?.name) this.statementName = res.data.name;
              },
            });
        }
        this.currentPage.set(1);
        this.loadRefundList();
      }
    });
  }

  onSearchInput(searchWord: string): void {
    this.searchQuery.set(searchWord);
  }

  onSearchSubmit(searchWord: string): void {
    this.searchQuery.set(searchWord);
    this.currentPage.set(1);
    this.loadRefundList();
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.currentPage.set(1);
    this.loadRefundList();
  }

  onPageChange(pageNumber: number): void {
    if (pageNumber === this.currentPage()) return;
    this.currentPage.set(pageNumber);
    this.loadRefundList();
  }

  onPageSizeChange(pageSizeValue: number): void {
    if (pageSizeValue === this.pageSize()) return;
    this.pageSize.set(pageSizeValue);
    this.currentPage.set(1);
    this.loadRefundList();
  }

  openRefundDetails(item: TaxRefundListItem): void {
    const stmtName = this.statementName || ('Statement #' + (this.statementId || ''));
    if (item.payment_id) {
      void this.router.navigate(['/client-vendor', 'payments', 'details', item.payment_id], {
        state: {
          statementId: this.statementId,
          statementName: stmtName,
          returnUrl: this.isGst
            ? `/reporting/gst-statement/${this.statementId}/refunds`
            : `/reporting/vat-statement/${this.statementId}/refunds`,
          reportType: this.reportType,
          isRefund: true,
        },
      });
      return;
    }

    const moveId = item.id || item.rec_id;
    if (!moveId) return;

    const targetUrl = this.isGst
      ? `/reporting/gst-statement/${this.statementId}/closing-entry/${moveId}`
      : `/reporting/vat-statement/${this.statementId}/closing-entry/${moveId}`;

    void this.router.navigate([targetUrl], {
      state: {
        statementId: this.statementId,
        statementName: stmtName,
        reportType: this.reportType,
        isRefund: true,
        fromRefundsList: true,
      },
    });
  }

  backToReport(): void {
    void this.router.navigate([this.reportUrl]);
  }

  backToStatementsList(): void {
    void this.router.navigate([this.statementsListUrl]);
  }

  backToStatement(): void {
    if (this.statementId) {
      void this.router.navigate([this.statementUrl]);
    } else {
      this.backToStatementsList();
    }
  }

  getStatusTone(state: string | null | undefined): string {
    return this.commonHelper.getStatusTone(state);
  }

  private loadRefundList(): void {
    if (!this.statementId) return;

    this.isLoading.set(true);
    const limit = this.pageSize() === this.allPageSize ? 1000 : this.pageSize();

    this.vatReportService
      .getTaxRefundList({
        statement_id: this.statementId,
        search_word: this.searchQuery().trim() || undefined,
        page: this.currentPage(),
        limit,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status === false) {
            this.toastService.error(response?.message || 'Failed to load tax refunds');
            return;
          }
          const list = Array.isArray(response?.data) ? response.data : [];
          this.refunds.set(list);
          this.totalRecords.set(response?.total_records ?? list.length);
        },
        error: (error) => {
          this.isLoading.set(false);
          this.toastService.error(error?.error?.message || error?.message || 'Failed to load tax refunds');
        },
      });
  }
}
