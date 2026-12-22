import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { DateRangeUtcResult, computeDateFilterRange } from '../../../shared/utils/date.util';
import { VatStatementListItem, VatStatementListPayload } from '../vat-report/vat-report.model';
import { GstReportService } from '../gst-report/gst-report.service';

@Component({
  selector: 'app-gst-statement-list',
  templateUrl: './gst-statement-list.component.html',
  styleUrls: ['./gst-statement-list.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GstStatementListComponent implements OnInit {
  private readonly gstReportService = inject(GstReportService);
  private readonly authService = inject(AuthService);
  private readonly topbarService = inject(TopbarService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly isListLoading = signal(false);
  readonly statements = signal<VatStatementListItem[]>([]);
  readonly totalRecords = signal(0);
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchQuery = signal('');
  readonly fromDate = signal<string | null>(null);
  readonly toDate = signal<string | null>(null);

  readonly emptyListMessage = computed<string>(() => {
    if (this.searchQuery().trim()) {
      return 'No GST statements match your search criteria';
    }
    return 'No GST statements found for the selected period';
  });

  ngOnInit(): void {
    this.loadStatementList();

    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.currentPage.set(1);
        this.loadStatementList();
      });
  }

  onSearchInput(searchWord: string): void {
    this.searchQuery.set(searchWord);
  }

  onSearchSubmit(searchWord: string): void {
    this.searchQuery.set(searchWord);
    this.currentPage.set(1);
    this.loadStatementList();
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.currentPage.set(1);
    this.loadStatementList();
  }

  onDateFilterChange(dateRange: DateRangeUtcResult): void {
    this.fromDate.set(dateRange.from_date);
    this.toDate.set(dateRange.to_date);
    this.currentPage.set(1);
    this.loadStatementList();
  }

  onPageChange(pageNumber: number): void {
    if (pageNumber === this.currentPage()) {
      return;
    }
    this.currentPage.set(pageNumber);
    this.loadStatementList();
  }

  onPageSizeChange(pageSizeValue: number): void {
    if (pageSizeValue === this.pageSize()) {
      return;
    }
    this.pageSize.set(pageSizeValue);
    this.currentPage.set(1);
    this.loadStatementList();
  }

  openStatementDetails(statement: VatStatementListItem): void {
    const statementIds = this.statements().map((s) => s.id);
    this.router.navigate(['/reporting/gst-statement', statement.id], {
      state: { statementIds },
    });
  }

  backToReport(): void {
    this.router.navigate(['/reporting/gst']);
  }

  getStatusTone(status?: string | null): string {
    switch (status?.toLowerCase()) {
      case 'paid':
      case 'submitted':
      case 'reviewed':
      case 'posted':
      case 'confirmed':
        return 'posted';
      case 'cancel':
      case 'cancelled':
        return 'cancel';
      case 'draft':
      default:
        return 'draft';
    }
  }

  private loadStatementList(): void {
    this.isListLoading.set(true);

    const payload: VatStatementListPayload = {
      from_date: this.fromDate(),
      to_date: this.toDate(),
      industry_id: this.getFuelStationId(),
      search_word: this.searchQuery().trim() || null,
      page: this.currentPage(),
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    this.gstReportService
      .getVatStatementList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isListLoading.set(false);
          if (response?.status) {
            this.statements.set(response.data ?? []);
            this.totalRecords.set(response.total_records ?? 0);
          } else {
            this.statements.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (error) => {
          this.isListLoading.set(false);
          this.toastService.error(error?.error?.message || 'Failed to load GST statements');
        },
      });
  }

  private getFuelStationId(): number | null {
    return this.authService.getStoredIndustryId();
  }
}
