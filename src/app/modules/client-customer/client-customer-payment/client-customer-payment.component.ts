import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { SearchFieldOption } from '../../../core/models/common.model';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { DateRangeUtcResult } from '../../../shared/utils/date.util';
import { AddUpdateClientPaymentComponent } from '../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/add-update-client-payment/add-update-client-payment.component';
import {
  ClientCustomerPaymentListItem,
  GetClientCustomerPaymentListRequest,
} from '../client-customer.model';
import { ClientCustomerService } from '../client-customer.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';

@Component({
  selector: 'app-client-customer-payment',
  templateUrl: './client-customer-payment.component.html',
  styleUrl: './client-customer-payment.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientCustomerPaymentComponent implements OnInit {
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly topbarService = inject(TopbarService);
  private readonly authService = inject(AuthService);
  private readonly clientCustomerService = inject(ClientCustomerService);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly canManagePayments = this.authService.canManagePayments;
  readonly canCreatePayments = this.authService.canCreatePayments;

  readonly payments = signal<ClientCustomerPaymentListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly deletingPaymentId = signal<number | null>(null);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly selectedStatusIds = signal<number[]>([]);
  readonly statusOptions = signal<CommonDropdownOption[]>([]);
  readonly isStatusLoading = signal(false);
  readonly dateFilterFrom = signal<string | null>(null);
  readonly dateFilterTo = signal<string | null>(null);
  readonly isFilterVisible = signal(true);

  readonly searchFields: SearchFieldOption[] = [
    { label: 'Payment no.', value: 'name' },
    { label: 'Customer', value: 'mobile_user_name' },
  ];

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

  ngOnInit(): void {
    this.loadStatusDropdown();
    this.loadPayments();
    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.resetAndLoad());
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
    this.loadPayments();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPayments();
  }

  loadPayments(): void {
    const payload: GetClientCustomerPaymentListRequest = {
      page: this.currentPage(),
      search_word: this.searchQuery().trim() || null,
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
    this.clientCustomerService
      .getClientCustomerPaymentList(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false) {
            this.resetPaymentList();
            this.toastService.error(response.message?.trim() || 'Failed to load Customer payments');
            return;
          }

          const payments = Array.isArray(response.data) ? response.data : [];
          this.payments.set(payments);
          this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, payments.length));
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.resetPaymentList();
          this.toastService.error(error.message?.trim() || 'Failed to load Customer payments');
        },
      });
  }

  openPaymentDetails(payment: ClientCustomerPaymentListItem): void {
    const paymentId = Number(payment.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Customer payment ID not found');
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

  openAddPaymentModal(payment?: ClientCustomerPaymentListItem): void {
    if (payment ? !this.canManagePayments() : !this.canCreatePayments()) return;
    const modalRef = this.modalService.open(AddUpdateClientPaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = payment ? 'Update Customer Payment' : 'Create Customer Payment';
    modalRef.componentInstance.userLabel = 'Customer';
    modalRef.componentInstance.isVendor = false;
    modalRef.componentInstance.payment = payment ?? null;
    modalRef.result
      .then((saved) => {
        if (saved) this.loadPayments();
      })
      .catch(() => {});
  }

  openDeleteConfirm(payment: ClientCustomerPaymentListItem): void {
    if (!this.canManagePayments() || this.isDeletingPayment(payment)) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Payment?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = payment.name || `#${payment.id}`;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.deletePayment(payment)).catch(() => {});
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getStateLabel(state: string | null | undefined): string {
    return this.commonHelper.getStateLabel(state);
  }

  isCancelled(state: string | null | undefined): boolean {
    const normalized = (state || '').trim().toLowerCase();
    return normalized === 'cancel' || normalized === 'cancelled';
  }

  isDeletingPayment(payment: ClientCustomerPaymentListItem): boolean {
    return this.deletingPaymentId() === Number(payment.id);
  }

  private resetPaymentList(): void {
    this.payments.set([]);
    this.totalRecords.set(0);
  }

  private deletePayment(payment: ClientCustomerPaymentListItem): void {
    const paymentId = Number(payment.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Payment ID not found');
      return;
    }

    this.deletingPaymentId.set(paymentId);
    this.clientCustomerService
      .deleteClientAccountPayment(paymentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.deletingPaymentId.set(null);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to delete payment');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Payment deleted successfully');
          this.loadPayments();
        },
        error: (error: Error) => {
          this.deletingPaymentId.set(null);
          this.toastService.error(error.message?.trim() || 'Failed to delete payment');
        },
      });
  }

  private loadStatusDropdown(): void {
    this.isStatusLoading.set(true);
    this.clientCustomerService
      .getClientPaymentStatusDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isStatusLoading.set(false);
          if (response?.status) {
            const options: CommonDropdownOption[] = [];
            for (const statusOption of response.data ?? []) {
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
        error: () => {
          this.isStatusLoading.set(false);
          this.statusOptions.set([]);
        },
      });
  }
}
