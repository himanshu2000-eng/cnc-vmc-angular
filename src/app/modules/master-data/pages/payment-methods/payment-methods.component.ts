import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../shared/components/search-bar/app-search-bar.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { AddEditAdminPaymentMethodComponent } from './add-edit-admin-payment-method/add-edit-admin-payment-method.component';
import {
  AdminPaymentTypeListItem,
  GetAdminPaymentTypeListRequest,
} from './payment-methods.model';
import { AdminPaymentMethodsService } from './payment-methods.service';

@Component({
  selector: 'app-admin-payment-methods',
  standalone: false,
  templateUrl: './payment-methods.component.html',
  styleUrl: './payment-methods.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPaymentMethodsComponent implements OnInit {
  private readonly paymentMethodsService = inject(AdminPaymentMethodsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly modalService = inject(NgbModal);
  private readonly commonHelper = inject(CommonHelperService);

  readonly paymentMethodsList = signal<AdminPaymentTypeListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadPaymentMethodsList();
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

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (this.isLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.loadPaymentMethodsList();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateModal(): void {
    this.openPaymentMethodModal(null);
  }

  openEditModal(paymentMethod: AdminPaymentTypeListItem): void {
    this.openPaymentMethodModal(paymentMethod);
  }

  openDeleteConfirm(paymentMethod: AdminPaymentTypeListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment Method?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this payment method?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.deletePaymentMethod(paymentMethod)).catch(() => undefined);
  }

  private openPaymentMethodModal(paymentMethod: AdminPaymentTypeListItem | null): void {
    const modalRef = this.modalService.open(AddEditAdminPaymentMethodComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.paymentMethod = paymentMethod;
    modalRef.result.then((saved) => saved && this.loadPaymentMethodsList()).catch(() => undefined);
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentMethodsList();
  }

  private loadPaymentMethodsList(): void {
    this.isLoading.set(true);
    this.paymentMethodsService
      .getPaymentMethodsList(this.createListRequest())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false) {
            this.resetList();
            this.toastService.error(response.message?.trim() || 'Failed to load payment methods');
            return;
          }

          const rows = Array.isArray(response.data) ? response.data : [];
          this.paymentMethodsList.set(rows);
          this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, rows.length));
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.resetList();
          this.toastService.error(error.message?.trim() || 'Failed to load payment methods');
        },
      });
  }

  private createListRequest(): GetAdminPaymentTypeListRequest {
    const request: GetAdminPaymentTypeListRequest = {
      page: this.currentPage(),
    };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private resetList(): void {
    this.paymentMethodsList.set([]);
    this.totalRecords.set(0);
  }

  private deletePaymentMethod(paymentMethod: AdminPaymentTypeListItem): void {
    const recordId = Number(paymentMethod.id);
    if (!Number.isFinite(recordId) || recordId <= 0) {
      this.toastService.error('Payment method ID not found');
      return;
    }

    this.paymentMethodsService
      .deletePaymentMethod(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to delete payment method');
            return;
          }
          this.toastService.success(response.message?.trim() || 'Payment method deleted successfully');
          this.loadPaymentMethodsList();
        },
        error: (error: Error) => {
          this.toastService.error(error.message?.trim() || 'Failed to delete payment method');
        },
      });
  }
}
