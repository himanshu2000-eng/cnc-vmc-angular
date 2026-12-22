import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs/operators';
import { StockMoveFilter } from '../products-page/products-page.model';
import { ToastService } from '../../../../core/services/toast.service';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import { extractApiErrorMessage } from '../../../../core/utils/api-error.util';
import { GetFuelStationProductStockListPayload, ProductStockMoveListItem } from './stock-moves-page.model';
import { ERP_PAGE_SIZE_OPTIONS } from '../../../../shared/components/pagination/app-pagination.component';
import { toDateInputValue } from '../../../../shared/utils/date.util';
import { StockMovesService } from './stock-moves-page.service';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';

@Component({
  selector: 'app-stock-moves-page',
  templateUrl: './stock-moves-page.component.html',
  styleUrl: './stock-moves-page.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockMovesPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly stockMovesService = inject(StockMovesService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly topbarService = inject(TopbarService);
  private readonly commonHelper = inject(CommonHelperService);

  readonly stockMoveFilter = signal<StockMoveFilter>('all');
  readonly stockMoveDateFilter = signal('');
  readonly isStockDatePickerOpen = signal(false);
  readonly isProductStockListLoading = signal(false);
  readonly productStockList = signal<ProductStockMoveListItem[]>([]);
  readonly productId = signal<number | null>(null);
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;

  readonly visibleProductStockList = computed(() => {
    const filter = this.stockMoveFilter();
    const dateFilter = this.stockMoveDateFilter();

    return this.productStockList().filter((item) => {
      if (filter !== 'all' && !this.matchesTransactionFilter(item.transaction_type, filter)) {
        return false;
      }
      if (dateFilter) {
        const localDate = toDateInputValue(item.date);
        if (!localDate || localDate !== dateFilter) return false;
      }
      return true;
    });
  });

  ngOnInit(): void {
    const productIdParam = String(this.route.snapshot.paramMap.get('productId') ?? '').trim();
    const productId = productIdParam ? this.commonHelper.getRecordId(productIdParam) : null;

    this.productId.set(productId);
    this.loadProductStockList();
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() =>
      this.resetAndLoad()
    );
    this.topbarService.branchChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() =>
      this.resetAndLoad()
    );
  }

  closeStockMoves(): void {
    void this.router.navigate(['/products/list']);
  }

  setStockMoveFilter(filter: StockMoveFilter): void {
    if (this.stockMoveFilter() === filter) return;
    this.stockMoveFilter.set(filter);
    this.resetAndLoad();
  }

  toggleStockDatePicker(): void {
    this.isStockDatePickerOpen.update((open) => !open);
  }

  onStockDateChange(event: Event): void {
    const dateValue = (event.target as HTMLInputElement).value;
    this.stockMoveDateFilter.set(dateValue);
    if (dateValue) {
      this.isStockDatePickerOpen.set(false);
    }
    this.resetAndLoad();
  }

  clearStockDateFilter(): void {
    this.stockMoveDateFilter.set('');
    this.isStockDatePickerOpen.set(false);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadProductStockList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  isStockIn(transactionType: string | undefined): boolean {
    return this.matchesTransactionFilter(transactionType, 'in');
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadProductStockList();
  }

  private loadProductStockList(): void {
    const productId = this.productId();

    this.isProductStockListLoading.set(true);
    const payload: GetFuelStationProductStockListPayload = {
      product_id: productId ?? undefined,
      page: this.currentPage(),
      filter: this.stockMoveFilter() === 'all' ? '' : this.stockMoveFilter(),
      date: this.stockMoveDateFilter() || null,
    };

    payload.limit = this.pageSize() === -1 ? this.totalRecords() : this.pageSize();

    this.stockMovesService.fuelStationProductsStockList(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isProductStockListLoading.set(false);

        if (response && !Array.isArray(response) && response.status === false) {
          this.productStockList.set([]);
          this.totalRecords.set(0);
          this.toastService.error(response.message?.trim() || 'Failed to load product stock list');
          return;
        }

        const rows = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : [];

        this.productStockList.set(rows);
        this.totalRecords.set(
          (!Array.isArray(response) ? response.total_records : undefined) ?? rows.length,
        );
      },
      error: (error: unknown) => {
        this.isProductStockListLoading.set(false);
        this.productStockList.set([]);
        this.totalRecords.set(0);
        this.toastService.error(
          extractApiErrorMessage(error, 'Failed to load product stock list'),
        );
      },
    });
  }

  private matchesTransactionFilter(transactionType: string | undefined, filter: StockMoveFilter): boolean {
    const norm = String(transactionType ?? '').trim().toLowerCase();
    if (filter === 'in') return norm === 'in' || norm === 'stock in';
    if (filter === 'out') return norm === 'out' || norm === 'stock out';
    return norm === filter;
  }
}
