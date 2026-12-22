import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../shared/components/search-bar/app-search-bar.component';
import { SystemProduct, SystemProductListRequest } from './system-products.model';
import { SystemProductsService } from './system-products.service';
import { AddEditSystemProductComponent } from './add-edit-system-product/add-edit-system-product.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';

@Component({
  selector: 'app-system-products',
  templateUrl: './system-products.component.html',
  styleUrl: './system-products.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})

export class SystemProductsComponent implements OnInit {
  private readonly service = inject(SystemProductsService);
  private readonly toast = inject(ToastService);
  private readonly modal = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  readonly products = signal<SystemProduct[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  ngOnInit(): void {
    this.load();
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.resetAndLoad();
  }

  onSearchClear(): void {
    this.onSearchSubmit('');
  }

  onSearchFieldChange(value: string): void {
    this.selectedSearchField.set(value);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page !== this.currentPage()) {
      this.currentPage.set(page);
      this.load();
    }
  }

  onPageSizeChange(size: number): void {
    if (size !== this.pageSize()) {
      this.pageSize.set(size);
      this.resetAndLoad();
    }
  }

  openForm(product?: SystemProduct): void {
    const ref = this.modal.open(AddEditSystemProductComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    ref.componentInstance.product = product ?? null;
    ref.result.then((saved) => saved && this.load()).catch(() => { });
  }

  confirmDelete(product: SystemProduct): void {
    const ref = this.modal.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    ref.componentInstance.title = 'Delete Product?';
    ref.componentInstance.message = 'This will permanently delete ';
    ref.componentInstance.entityName = product.name;
    ref.componentInstance.confirmLabel = 'Delete';
    ref.componentInstance.variant = 'destructive';
    ref.result.then((confirmed) => confirmed && this.delete(product.id)).catch(() => { });
  }

  formatPrice(price: number): string {
    return this.commonHelper.formatAmount(price);
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.load();
  }

  private load(): void {
    if (this.isLoading()) return;
    this.isLoading.set(true);
    const search = this.searchQuery().trim();
    const payload: SystemProductListRequest = {
      page: this.currentPage(),
      column: search ? this.selectedSearchField() : null,
      search_word: search || null,
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    this.service.getList(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.isLoading.set(false);
        if (!r.status) {
          this.products.set([]);
          this.toast.error(r.message?.trim() || 'Failed to load system products');
          return;
        }
        this.products.set(Array.isArray(r.data) ? r.data : []);
        this.totalRecords.set(Number.isFinite(r.total_records) ? r.total_records : r.data.length);
      },
      error: (e: Error) => {
        this.isLoading.set(false);
        this.products.set([]);
        this.toast.error(e.message?.trim() || 'Failed to load system products');
      },
    });
  }

  private delete(id: number): void {
    if (!Number.isFinite(id) || id <= 0) {
      this.toast.error('System product ID not found');
      return;
    }
    this.service.delete(id).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        if (!r.status) {
          this.toast.error(r.message?.trim() || 'Failed to delete system product');
          return;
        }
        this.toast.success(r.message?.trim() || 'System product deleted successfully');
        this.load();
      },
      error: (e: Error) =>
        this.toast.error(e.message?.trim() || 'Failed to delete system product'),
    });
  }
}
