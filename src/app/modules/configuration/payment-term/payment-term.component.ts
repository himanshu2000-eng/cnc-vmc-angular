import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../shared/components/search-bar/app-search-bar.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { AddEditPaymentTermComponent } from './add-edit-payment-term/add-edit-payment-term.component';
import {
  ClientPaymentTermListItem,
  GetClientPaymentTermListPayload,
} from './payment-term.model';
import { PaymentTermService } from './payment-term.service';

@Component({
  selector: 'app-payment-term',
  standalone: false,
  templateUrl: './payment-term.component.html',
  styleUrl: './payment-term.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentTermComponent implements OnInit {
  private readonly paymentTermService = inject(PaymentTermService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly modalService = inject(NgbModal);
  private readonly topbarService = inject(TopbarService);
  private readonly commonHelper = inject(CommonHelperService);

  readonly paymentTermsList = signal<ClientPaymentTermListItem[]>([]);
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
    this.loadPaymentTermsList();
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.resetAndLoad();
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

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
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

  openEditModal(paymentTerm: ClientPaymentTermListItem): void {
    this.openPaymentTermModal(paymentTerm);
  }

  openDeleteConfirm(paymentTerm: ClientPaymentTermListItem): void {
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

    modalRef.result.then((confirmed) => confirmed && this.deletePaymentTerm(paymentTerm)).catch(() => {});
  }

  private openPaymentTermModal(paymentTerm: ClientPaymentTermListItem | null): void {
    const modalRef = this.modalService.open(AddEditPaymentTermComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.paymentTerm = paymentTerm;
    modalRef.result.then((saved) => saved && this.loadPaymentTermsList()).catch(() => {});
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentTermsList();
  }

  private loadPaymentTermsList(): void {
    this.isLoading.set(true);
    this.paymentTermService
      .getPaymentTermList(this.createListRequest())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);

          if (response.status === false) {
            this.resetPaymentTermList();
            this.toastService.error(response.message?.trim() || 'Failed to load payment terms');
            return;
          }

          const paymentTerms = Array.isArray(response.data) ? response.data : [];
          this.paymentTermsList.set(paymentTerms);
          this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, paymentTerms.length));
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.resetPaymentTermList();
          this.toastService.error(error.message?.trim() || 'Failed to load payment terms');
        },
      });
  }

  private createListRequest(): GetClientPaymentTermListPayload {
    const request: GetClientPaymentTermListPayload = {
      page: this.currentPage(),
    };
    const searchWord = this.searchQuery().trim();
    const column = this.selectedSearchField().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (column && searchWord) {
      request.column = column;
      request.search_word = searchWord;
    }

    return request;
  }

  private resetPaymentTermList(): void {
    this.paymentTermsList.set([]);
    this.totalRecords.set(0);
  }

  private deletePaymentTerm(paymentTerm: ClientPaymentTermListItem): void {
    const paymentTermId = Number(paymentTerm.id);
    if (!Number.isFinite(paymentTermId) || paymentTermId <= 0) {
      this.toastService.error('Payment term ID not found');
      return;
    }

    this.paymentTermService
      .deletePaymentTerm(paymentTermId)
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
