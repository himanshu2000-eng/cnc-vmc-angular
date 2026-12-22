import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { AdminPaymentTypeListItem, GetAdminPaymentTypeListRequest } from '../../../payment-methods/payment-methods.model';
import { DataTemplatePaymentMethodsService } from './payment-methods-tab.service';
import { AddEditTemplatePaymentMethodModalComponent } from './add-edit-payment-method-modal/add-edit-payment-method-modal.component';

@Component({
  selector: 'app-data-template-payment-methods-tab',
  templateUrl: './payment-methods-tab.component.html',
  styleUrls: ['./payment-methods-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplatePaymentMethodsTabComponent implements OnInit {
  private readonly paymentMethodsService = inject(DataTemplatePaymentMethodsService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly paymentMethods = signal<AdminPaymentTypeListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadPaymentMethodsList();
  }

  loadPaymentMethodsList(): void {
    this.isLoading.set(true);
    const listRequest: GetAdminPaymentTypeListRequest = {
      page: this.currentPage(),
      limit: this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize(),
      column: 'name',
      search_word: this.searchQuery().trim(),
    };

    this.paymentMethodsService
      .getPaymentTypeList(listRequest)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status) {
            this.paymentMethods.set(response.data ?? []);
            this.totalRecords.set(response.total_records ?? response.data?.length ?? 0);
          } else {
            this.paymentMethods.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (error) => {
          this.isLoading.set(false);
          this.paymentMethods.set([]);
          this.totalRecords.set(0);
          this.toastService.error(error?.error?.message || 'Failed to load payment method templates');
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

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadPaymentMethodsList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentMethodsList();
  }

  addUpdatePaymentMethod(paymentMethod?: AdminPaymentTypeListItem): void {
    const modalRef = this.modalService.open(AddEditTemplatePaymentMethodModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.paymentMethod = paymentMethod ?? null;
    modalRef.result.then((isSaved) => isSaved && this.loadPaymentMethodsList()).catch(() => {});
  }

  openDeleteConfirm(paymentMethod: AdminPaymentTypeListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment Method Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = paymentMethod.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.deletePaymentMethod(paymentMethod.id);
      })
      .catch(() => {});
  }

  private deletePaymentMethod(paymentMethodId: number): void {
    this.paymentMethodsService
      .deletePaymentType(paymentMethodId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response?.status) {
            this.toastService.success(response.message || 'Payment method template deleted successfully');
            this.loadPaymentMethodsList();
          } else {
            this.toastService.error(response?.message || 'Failed to delete payment method template');
          }
        },
        error: (error) => {
          this.toastService.error(error?.error?.message || 'Failed to delete payment method template');
        },
      });
  }
}
