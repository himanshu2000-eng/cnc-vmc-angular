import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../shared/components/search-bar/app-search-bar.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { DateRangeUtcResult } from '../../../shared/utils/date.util';
import { CustomerService } from '../../customer/customer.service';
import { GetClientAccountMoveListRequest } from '../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.model';
import { ShiftDebitInvoicesTabService } from '../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.service';
import { ClientBillListItem } from '../client-vendor.model';
import { AddUpdateClientBillComponent } from './add-update-client-bill/add-update-client-bill.component';

@Component({
  selector: 'app-client-bills',
  templateUrl: './client-bills.component.html',
  styleUrl: './client-bills.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientBillsComponent implements OnInit {
  private readonly debitInvoicesService = inject(ShiftDebitInvoicesTabService);
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);

  readonly canManageBills = this.authService.canManageBills;
  readonly canCreateBills = this.authService.canCreateBills;

  readonly bills = signal<ClientBillListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly deletingBillId = signal<number | null>(null);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Bill no.', value: 'name' },
    { label: 'Vendor', value: 'mobile_user_name' },
  ];

  readonly statusOptions = signal<CommonDropdownOption[]>([]);
  readonly isStatusLoading = signal(false);
  readonly selectedStatusIds = signal<number[]>([]);
  readonly paymentStatusOptions: CommonDropdownOption[] = [
    { id: 'Paid', name: 'Paid', value: 'Paid' },
    { id: 'Not Paid', name: 'Not Paid', value: 'Not Paid' },
    { id: 'Partial', name: 'Partial', value: 'Partial' },
  ];
  readonly selectedPaymentStatuses = signal<string[]>([]);
  readonly dateFilterFrom = signal<string | null>(null);
  readonly dateFilterTo = signal<string | null>(null);
  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.loadStatusDropdown();
    this.loadBillsList();
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((visible) => !visible);
  }

  onStatusFilterChange(statusIds: (number | string)[]): void {
    this.selectedStatusIds.set(statusIds.map((id) => Number(id)));
    this.resetAndLoad();
  }

  onPaymentStatusFilterChange(statuses: (number | string)[]): void {
    this.selectedPaymentStatuses.set(statuses.map((status) => String(status)));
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

  onSearchFieldChange(field?: string): void {
    if (field) {
      this.selectedSearchField.set(field);
    }
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (this.isLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.loadBillsList();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  addBill(): void {
    if (!this.canCreateBills()) return;
    this.openBillModal();
  }

  openBillDetails(bill: ClientBillListItem): void {
    const recordId = this.commonHelper.getRecordId(bill.id);
    if (recordId === null || this.isDeletingBill(bill)) return;

    const recordIds = this.bills()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);

    void this.router.navigate(['details', recordId], {
      relativeTo: this.route,
      state: { invoice: bill, recordIds },
    });
  }

  onBillRowKeydown(event: KeyboardEvent, bill: ClientBillListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.openBillDetails(bill);
  }

  editBill(bill: ClientBillListItem, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (!this.canManageBills() || !this.isDraft(bill.state) || this.isDeletingBill(bill)) return;
    this.openBillModal(bill);
  }

  deleteBill(bill: ClientBillListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.canManageBills()) return;

    if (!this.isDraft(bill.state)) {
      this.toastService.error('Only draft bills can be deleted');
      return;
    }

    const recordId = this.commonHelper.getRecordId(bill.id);
    if (recordId === null) {
      this.toastService.error('Bill ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Bill?';
    modalRef.componentInstance.message = 'Are you sure you want to delete ';
    modalRef.componentInstance.entityName = bill.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteBill(recordId)).catch(() => {});
  }

  isDeletingBill(bill: ClientBillListItem): boolean {
    return this.deletingBillId() === Number(bill.id);
  }

  isDraft(state: string | null | undefined): boolean {
    return state?.trim().toLowerCase() === 'draft';
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }

  getStateLabel(state: string | null | undefined): string {
    return this.commonHelper.getStateLabel(state);
  }

  getStatusTone(state: string | null | undefined): string {
    return this.commonHelper.getStatusTone(state);
  }

  getPaymentStatusTone(status: string | null | undefined): string {
    return this.commonHelper.getPaymentStatusTone(status);
  }

  emptyListMessage(): string {
    if (
      this.searchQuery().trim() ||
      this.selectedStatusIds().length > 0 ||
      this.selectedPaymentStatuses().length > 0
    ) {
      return 'No bills match your search.';
    }
    return 'No bills available.';
  }

  private openBillModal(bill: ClientBillListItem | null = null): void {
    const modalRef = this.modalService.open(AddUpdateClientBillComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.invoice = bill;
    modalRef.result.then((saved) => saved && this.loadBillsList()).catch(() => {});
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadBillsList();
  }

  private loadStatusDropdown(): void {
    this.isStatusLoading.set(true);
    this.customerService
      .getAccountMoveStatusDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isStatusLoading.set(false);
          const statusList = Array.isArray(response?.data) ? response.data : [];
          const options: CommonDropdownOption[] = [];
          for (const statusOption of statusList) {
            options.push({
              id: statusOption.id,
              name: statusOption.name,
              value: statusOption.id,
            });
          }
          this.statusOptions.set(options);
        },
        error: (err) => {
          this.isStatusLoading.set(false);
          this.statusOptions.set([]);
          this.toastService.error(err?.error?.message || 'Failed to load status');
        },
      });
  }

  private loadBillsList(): void {
    const payload: GetClientAccountMoveListRequest = {
      page: this.currentPage(),
      type: 'Bill',
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    const searchWord = this.searchQuery().trim();
    const column = this.selectedSearchField()?.trim();
    if (searchWord && column) {
      payload.search_word = searchWord;
      payload.column = column;
    }

    const statusIds = this.selectedStatusIds();
    if (statusIds.length > 0) {
      payload.status_ids = statusIds;
    }

    const paymentStatuses = this.selectedPaymentStatuses();
    if (paymentStatuses.length > 0) {
      payload.payment_status = paymentStatuses;
    }

    if (this.dateFilterFrom()) {
      payload.from_date = this.dateFilterFrom()!;
    }
    if (this.dateFilterTo()) {
      payload.to_date = this.dateFilterTo()!;
    }

    this.isLoading.set(true);
    this.debitInvoicesService
      .getClientAccountMoveList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          const responseData: unknown = response?.data;
          let bills: ClientBillListItem[] = [];
          let nestedTotalRecords: number | undefined;
          if (Array.isArray(responseData)) {
            bills = responseData as ClientBillListItem[];
          } else if (responseData && typeof responseData === 'object') {
            const nestedResponse = responseData as { data?: ClientBillListItem[]; total_records?: number };
            if (Array.isArray(nestedResponse.data)) {
              bills = nestedResponse.data;
            }
            nestedTotalRecords = nestedResponse.total_records;
          }

          if (response?.status === false && bills.length === 0) {
            this.resetBillList();
            this.toastService.error(
              response.message?.trim() || 'Failed to load bills',
            );
            return;
          }

          this.bills.set(bills);
          const total = response.total_records ?? nestedTotalRecords ?? bills.length;
          this.totalRecords.set(this.commonHelper.getTotalRecords(total, bills.length));
        },
        error: (err) => {
          this.isLoading.set(false);
          this.resetBillList();
          this.toastService.error(
            err?.error?.message || 'Failed to load bills',
          );
        },
      });
  }

  private resetBillList(): void {
    this.bills.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteBill(recordId: number): void {
    if (this.deletingBillId() !== null) return;
    this.deletingBillId.set(recordId);
    this.debitInvoicesService
      .deleteClientAccountMove(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.deletingBillId.set(null);
          if (response.status === false) {
            this.toastService.error(
              response.message?.trim() || 'Failed to delete bill',
            );
            return;
          }

          this.toastService.success(
            response.message?.trim() || 'Bill deleted successfully',
          );
          this.loadBillsList();
        },
        error: (err) => {
          this.deletingBillId.set(null);
          this.toastService.error(
            err?.error?.message || 'Failed to delete bill',
          );
        },
      });
  }
}
