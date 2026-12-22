import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export const PAGINATION_ALL_PAGE_SIZE = -1;
export const DEFAULT_PAGE_SIZE_OPTIONS: readonly number[] = [10, 25, 50, 100];
export const ERP_PAGE_SIZE_OPTIONS: readonly number[] = [80, 200, 500, 1000, PAGINATION_ALL_PAGE_SIZE];

export type PaginationPageItem = number | 'ellipsis';

/**
 * Slices a list for client-side pagination, clamping the active page to valid bounds
 * and returning all items when pageSize is PAGINATION_ALL_PAGE_SIZE (-1).
 */
export function paginateItems<T>(items: readonly T[], currentPage: number, pageSize: number): T[] {
  if (items.length === 0) return [];
  if (pageSize === PAGINATION_ALL_PAGE_SIZE || pageSize <= 0) {
    return [...items];
  }
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const rawPage = Number.isFinite(currentPage) && currentPage >= 1 ? Math.floor(currentPage) : 1;
  const safePage = Math.min(rawPage, totalPages);
  const start = (safePage - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

/**
 * Computes the 1-based global row number for an item displayed on the current page.
 */
export function getPaginatedRowNumber(
  rowIndex: number,
  currentPage: number,
  pageSize: number,
  totalRecords?: number,
): number {
  if (pageSize === PAGINATION_ALL_PAGE_SIZE || pageSize <= 0) {
    return rowIndex + 1;
  }
  const rawPage = Number.isFinite(currentPage) && currentPage >= 1 ? Math.floor(currentPage) : 1;
  const maxPage = totalRecords && totalRecords > 0 ? Math.max(1, Math.ceil(totalRecords / pageSize)) : rawPage;
  const safePage = Math.min(rawPage, maxPage);
  return (safePage - 1) * pageSize + rowIndex + 1;
}

@Component({
  selector: 'app-pagination',
  templateUrl: './app-pagination.component.html',
  styleUrl: './app-pagination.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppPaginationComponent {
  readonly totalRecords = input(0);
  readonly pageSize = input(10);
  readonly currentPage = input(1);
  readonly pageSizeOptions = input<readonly number[]>(DEFAULT_PAGE_SIZE_OPTIONS);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly totalPages = computed(() => {
    const total = Math.max(0, this.totalRecords());
    const size = this.pageSize();

    if (total === 0) return 1;
    if (size === PAGINATION_ALL_PAGE_SIZE || size <= 0) return 1;

    return Math.max(1, Math.ceil(total / size));
  });

  readonly activePage = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    if (!Number.isFinite(current) || current < 1) return 1;
    return Math.min(current, total);
  });

  readonly isFirstPage = computed(() => this.activePage() <= 1);
  readonly isLastPage = computed(() => this.activePage() >= this.totalPages());

  readonly showingStart = computed(() => {
    const total = this.totalRecords();
    if (total === 0) return 0;

    const size = this.pageSize();
    if (size === PAGINATION_ALL_PAGE_SIZE || size <= 0) return 1;

    return (this.activePage() - 1) * size + 1;
  });

  readonly showingEnd = computed(() => {
    const total = this.totalRecords();
    if (total === 0) return 0;

    const size = this.pageSize();
    if (size === PAGINATION_ALL_PAGE_SIZE || size <= 0) return total;

    return Math.min(this.activePage() * size, total);
  });

  readonly pageItems = computed<PaginationPageItem[]>(() => this.buildPageItems(this.activePage(), this.totalPages()));

  goToPage(page: number): void {
    const total = this.totalPages();
    if (!Number.isInteger(page) || page < 1 || page > total) return;
    if (page === this.currentPage()) return;
    this.pageChange.emit(page);
  }

  goToFirst(): void {
    this.goToPage(1);
  }

  goToPrevious(): void {
    this.goToPage(this.activePage() - 1);
  }

  goToNext(): void {
    this.goToPage(this.activePage() + 1);
  }

  goToLast(): void {
    this.goToPage(this.totalPages());
  }

  onPageSizeSelect(event: Event): void {
    const rawValue = (event.target as HTMLSelectElement).value;
    const nextSize = rawValue === 'all' ? PAGINATION_ALL_PAGE_SIZE : Number.parseInt(rawValue, 10);

    if (!Number.isFinite(nextSize) || nextSize === this.pageSize()) {
      return;
    }

    this.pageSizeChange.emit(nextSize);
  }

  pageSizeOptionValue(size: number): string {
    return size === PAGINATION_ALL_PAGE_SIZE ? 'all' : String(size);
  }

  pageSizeOptionLabel(size: number): string {
    return size === PAGINATION_ALL_PAGE_SIZE ? 'All' : String(size);
  }

  private buildPageItems(current: number, total: number): PaginationPageItem[] {
    if (total <= 1) return total === 1 ? [1] : [];
    if (total <= 7) {
      return Array.from({ length: total }, (_, index) => index + 1);
    }

    const showLeftEllipsis = current > 4;
    const showRightEllipsis = current < total - 3;

    if (!showLeftEllipsis) {
      return [1, 2, 3, 4, 5, 'ellipsis', total];
    }

    if (!showRightEllipsis) {
      return [1, 'ellipsis', total - 4, total - 3, total - 2, total - 1, total];
    }

    return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
  }
}
