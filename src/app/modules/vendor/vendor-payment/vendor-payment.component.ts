import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { VendorService } from '../vendor.service';
import { ToastService } from '../../../core/services/toast.service';
import { VendorAccountPaymentListItem, VendorAccountPaymentListRequest } from '../vendor.model';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../core/models/common.model';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { DateRangeUtcResult } from '../../../shared/utils/date.util';
import { AddUpdateVendorPaymentComponent } from './add-update-vendor-payment/add-update-vendor-payment.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CustomerService } from '../../customer/customer.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';

@Component({
  selector: 'app-vendor-payment',
  templateUrl: './vendor-payment.component.html',
  styleUrl: './vendor-payment.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VendorPaymentComponent implements OnInit {
  private readonly vendorService = inject(VendorService);
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly payments = signal<VendorAccountPaymentListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly deletingPaymentId = signal<number | null>(null);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly selectedSearchColumn = signal<'payment_no' | 'vendor'>('payment_no');
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Payment no.', value: 'payment_no' },
    { label: 'Vendor', value: 'vendor' },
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

  onSearchFieldChange(field: string): void {
    this.selectedSearchColumn.set(field === 'vendor' ? 'vendor' : 'payment_no');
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

  addUpdatePayment(payment: VendorAccountPaymentListItem | null = null): void {
    const modalRef = this.modalService.open(AddUpdateVendorPaymentComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.payment = payment;
    modalRef.result.then((saved) => saved && this.loadPaymentList()).catch(() => { });
  }

  openPaymentDetails(payment: VendorAccountPaymentListItem): void {
    const paymentId = Number(payment.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Vendor payment ID not found');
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

  openDeleteConfirm(payment: VendorAccountPaymentListItem): void {
    if (this.isDeletingPayment(payment)) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Vendor Payment?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = payment.name || 'this payment';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.deletePayment(payment)).catch(() => { });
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

  isDeletingPayment(payment: VendorAccountPaymentListItem): boolean {
    return this.deletingPaymentId() === Number(payment.id);
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadPaymentList();
  }

  private loadPaymentList(): void {
    const searchWord = this.searchQuery().trim();
    const payload: VendorAccountPaymentListRequest = {
      page: this.currentPage(),
      search_word: searchWord,
      type: 'Bill',
    };
    if (searchWord) {
      payload.column = this.selectedSearchColumn();
    }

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
    this.vendorService.getVendorAccountPaymentList(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.status === false) {
          this.resetPaymentList();
          this.toastService.error(response.message?.trim() || 'Failed to load vendor payments');
          return;
        }
        const payments = Array.isArray(response.data) ? response.data : [];
        this.payments.set(payments);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, payments.length));
      },
      error: (error: Error) => {
        this.isLoading.set(false);
        this.resetPaymentList();
        this.toastService.error(error.message?.trim() || 'Failed to load vendor payments');
      },
    });
  }

  private resetPaymentList(): void {
    this.payments.set([]);
    this.totalRecords.set(0);
  }

  private deletePayment(payment: VendorAccountPaymentListItem): void {
    const paymentId = Number(payment.id);
    if (!Number.isFinite(paymentId) || paymentId <= 0) {
      this.toastService.error('Vendor payment ID not found');
      return;
    }
    this.deletingPaymentId.set(paymentId);
    this.customerService.deleteAccountPayment(paymentId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.deletingPaymentId.set(null);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete vendor payment');
          return;
        }
        this.toastService.success(response.message?.trim() || 'Vendor payment deleted successfully');
        this.loadPaymentList();
      },
      error: (error: Error) => {
        this.deletingPaymentId.set(null);
        this.toastService.error(error.message?.trim() || 'Failed to delete vendor payment');
      },
    });
  }

  private loadStatusDropdown(): void {
    this.isStatusLoading.set(true);
    this.vendorService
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
