import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { CustomerService } from '../customer.service';
import { ToastService } from '../../../core/services/toast.service';
import { AccountPaymentListItem, GetAccountPaymentListRequest } from '../customer.model';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../core/models/common.model';
import { AddUpdatePaymentComponent } from './add-update-payment/add-update-payment.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { DateRangeUtcResult } from '../../../shared/utils/date.util';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';

@Component({
  selector: 'app-payment',
  templateUrl: './payment.component.html',
  styleUrl: './payment.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentComponent implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly payments = signal<AccountPaymentListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly deletingPaymentId = signal<number | null>(null);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Payment no.', value: 'name' },
    { label: 'Customer', value: 'mobile_user_name' },
  ];
  readonly selectedStatusIds = signal<number[]>([]);
  readonly statusOptions = signal<CommonDropdownOption[]>([]);
  readonly isStatusLoading = signal(false);
  readonly dateFilterFrom = signal<string | null>(null);
  readonly dateFilterTo = signal<string | null>(null);
  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.loadStatusDropdown();
    this.loadPaymentList();
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((v) => !v);
  }

  onStatusFilterChange(statusIds: (number | string)[]): void {
    this.selectedStatusIds.set(statusIds.map((id) => Number(id)));
    this.resetAndLoad();
  }

  onDateFilterChange(range: DateRangeUtcResult): void {
    this.dateFilterFrom.set(range.from_date);
    this.dateFilterTo.set(range.to_date);
    this.resetAndLoad();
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
    if (this.isLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadPaymentList();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  addUpdatePayment(payment?: AccountPaymentListItem): void {
    const modalRef = this.modalService.open(AddUpdatePaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.payment = payment ?? null;
    modalRef.result.then((saved) => saved && this.loadPaymentList()).catch(() => { });
  }

  openPaymentDetails(payment: AccountPaymentListItem): void {
    const paymentId = Number(payment.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Payment ID not found');
      return;
    }

    const recordIds = this.payments()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);

    void this.router.navigate(['details', paymentId], {
      relativeTo: this.route,
      state: { payment, recordIds },
    });
  }

  openDeleteConfirm(payment: AccountPaymentListItem): void {
    if (this.isDeletingPayment(payment)) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = payment.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.deletePayment(payment)).catch(() => { });
  }

  formatAmount(amount: number | null): string {
    return this.commonHelper.formatAmount(amount);
  }

  getStateLabel(state: string | null): string {
    return this.commonHelper.getStateLabel(state);
  }

  isCancelled(state: string | null | undefined): boolean {
    const normalized = (state || '').trim().toLowerCase();
    return normalized === 'cancel' || normalized === 'cancelled';
  }

  isDeletingPayment(payment: AccountPaymentListItem): boolean {
    return this.deletingPaymentId() === Number(payment.id);
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentList();
  }

  private loadPaymentList(): void {
    const payload: GetAccountPaymentListRequest = {
      page: this.currentPage(),
      search_word: this.searchQuery().trim(),
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    if (this.dateFilterFrom()) {
      payload.from_date = this.dateFilterFrom()!;
    }
    if (this.dateFilterTo()) {
      payload.to_date = this.dateFilterTo()!;
    }
    if (this.selectedStatusIds().length > 0) {
      payload.status_ids = this.selectedStatusIds();
    }

    this.isLoading.set(true);
    this.customerService.getAccountPaymentList(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false) {
          this.resetPaymentList();
          this.toastService.error(response.message?.trim() || 'Failed to load payments');
          return;
        }

        const payments = Array.isArray(response.data) ? response.data : [];
        this.payments.set(payments);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, payments.length));
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.resetPaymentList();
        this.toastService.error(error.message?.trim() || 'Failed to load payments');
      },
    });
  }

  private resetPaymentList(): void {
    this.payments.set([]);
    this.totalRecords.set(0);
  }

  private deletePayment(payment: AccountPaymentListItem): void {
    const paymentId = Number(payment.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Payment ID not found');
      return;
    }

    this.deletingPaymentId.set(paymentId);
    this.customerService.deleteAccountPayment(paymentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.deletingPaymentId.set(null);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete payment');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Payment deleted successfully');
        this.loadPaymentList();
      },
      error: (error: Error) => {
        this.deletingPaymentId.set(null);
        this.toastService.error(error.message?.trim() || 'Failed to delete payment');
      },
    });
  }

  private loadStatusDropdown(): void {
    this.isStatusLoading.set(true);
    this.customerService
      .getPaymentStatusDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isStatusLoading.set(false);
          if (res?.status) {
            const options: CommonDropdownOption[] = [];
            for (const statusOption of res.data ?? []) {
              options.push({
                id: statusOption.id,
                name: statusOption.name,
                value: statusOption.id,
              });
            }
            this.statusOptions.set(options);
          } else {
            this.statusOptions.set([]);
          }
        },
        error: (err) => {
          this.isStatusLoading.set(false);
          this.statusOptions.set([]);
          this.toastService.error(err?.error?.message || 'Failed to load status');
        },
      });
  }
}
