import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { IndustryProductListItem, GetIndustryProductListPayload } from '../../../../../products/pages/products-page/products-page.model';
import { DataTemplateProductsService } from './products-tab.service';
import { AddEditTemplateProductModalComponent } from './add-edit-product-modal/add-edit-product-modal.component';

@Component({
  selector: 'app-data-template-products-tab',
  templateUrl: './products-tab.component.html',
  styleUrls: ['./products-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplateProductsTabComponent implements OnInit {
  private readonly productService = inject(DataTemplateProductsService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly products = signal<IndustryProductListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadProductsList();
  }

  loadProductsList(): void {
    this.isLoading.set(true);
    const payload: GetIndustryProductListPayload = {
      page: this.currentPage(),
      column: 'name',
      search_word: this.searchQuery().trim() || null,
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    this.productService
      .getIndustryProductList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            this.products.set(res.data ?? []);
            this.totalRecords.set(res.total_records ?? res.data?.length ?? 0);
          } else {
            this.products.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.products.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || 'Failed to load product templates');
        },
      });
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.resetAndLoad();
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.resetAndLoad();
  }

  onSearchFieldChange(): void {
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadProductsList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadProductsList();
  }

  addUpdateProduct(product?: IndustryProductListItem): void {
    const modalRef = this.modalService.open(AddEditTemplateProductModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.product = product ?? null;
    modalRef.result.then((saved) => saved && this.loadProductsList()).catch(() => {});
  }

  openDeleteConfirm(product: IndustryProductListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Product Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = product.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.confirmDelete(product.id);
      })
      .catch(() => {});
  }

  private confirmDelete(id: number): void {
    this.productService
      .deleteIndustryProduct(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Product template deleted successfully');
            this.loadProductsList();
          } else {
            this.toastService.error(res?.message || 'Failed to delete product template');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete product template');
        },
      });
  }
}
