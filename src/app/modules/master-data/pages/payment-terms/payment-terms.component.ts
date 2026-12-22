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
import { AddEditAdminPaymentTermComponent } from './add-edit-admin-payment-term/add-edit-admin-payment-term.component';
import {
  AdminPaymentTermListItem,
  GetAdminPaymentTermListRequest,
} from './payment-terms.model';
import { AdminPaymentTermsService } from './payment-terms.service';

@Component({
  selector: 'app-admin-payment-terms',
  standalone: false,
  templateUrl: './payment-terms.component.html',
  styleUrl: './payment-terms.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPaymentTermsComponent implements OnInit {
  private readonly paymentTermsService = inject(AdminPaymentTermsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly modalService = inject(NgbModal);
  private readonly commonHelper = inject(CommonHelperService);

  readonly paymentTermsList = signal<AdminPaymentTermListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadPaymentTermsList();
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

  onSearchFieldChange(_field: string): void {
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (this.isLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.loadPaymentTermsList();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateModal(): void {
    this.openPaymentTermModal(null);
  }

  openEditModal(paymentTerm: AdminPaymentTermListItem): void {
    this.openPaymentTermModal(paymentTerm);
  }

  openDeleteConfirm(paymentTerm: AdminPaymentTermListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment Term?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this payment term?';
    modalRef.componentInstance.entityName = paymentTerm.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.deletePaymentTerm(paymentTerm)).catch(() => undefined);
  }

  private openPaymentTermModal(paymentTerm: AdminPaymentTermListItem | null): void {
    const modalRef = this.modalService.open(AddEditAdminPaymentTermComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.paymentTerm = paymentTerm;
    modalRef.result.then((saved) => saved && this.loadPaymentTermsList()).catch(() => undefined);
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentTermsList();
  }

  private loadPaymentTermsList(): void {
    this.isLoading.set(true);
    this.paymentTermsService
      .getPaymentTermsList(this.createListRequest())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false) {
            this.resetList();
            this.toastService.error(response.message?.trim() || 'Failed to load payment terms');
            return;
          }

          const rows = Array.isArray(response.data) ? response.data : [];
          this.paymentTermsList.set(rows);
          this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, rows.length));
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.resetList();
          this.toastService.error(error.message?.trim() || 'Failed to load payment terms');
        },
      });
  }

  private createListRequest(): GetAdminPaymentTermListRequest {
    return {
      page: this.currentPage(),
      limit: this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize(),
      search_word: this.searchQuery().trim(),
    };
  }

  private resetList(): void {
    this.paymentTermsList.set([]);
    this.totalRecords.set(0);
  }

  private deletePaymentTerm(paymentTerm: AdminPaymentTermListItem): void {
    const recordId = Number(paymentTerm.id);
    if (!Number.isFinite(recordId) || recordId <= 0) {
      this.toastService.error('Payment term ID not found');
      return;
    }

    this.paymentTermsService
      .deletePaymentTerm(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to delete payment term');
            return;
          }
          this.toastService.success(response.message?.trim() || 'Payment term deleted successfully');
          this.loadPaymentTermsList();
        },
        error: (error: Error) => {
          this.toastService.error(error.message?.trim() || 'Failed to delete payment term');
        },
      });
  }
}
