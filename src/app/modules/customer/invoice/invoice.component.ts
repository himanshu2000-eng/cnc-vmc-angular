import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs';
import { CustomerService } from '../customer.service';
import { ToastService } from '../../../core/services/toast.service';
import { GetInvoiceListPayload, InvoiceListItem } from '../customer.model';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../core/models/common.model';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { DateRangeUtcResult } from '../../../shared/utils/date.util';
import { AddUpdateInvoiceComponent } from './add-update-invoice/add-update-invoice.component';

@Component({
  selector: 'app-invoice',
  templateUrl: './invoice.component.html',
  styleUrl: './invoice.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceComponent implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly commonHelper = inject(CommonHelperService);

  readonly invoices = signal<InvoiceListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('customer');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly deletingInvoiceId = signal<number | null>(null);
  readonly selectedSubscriptionId = signal<number | null>(null);
  subscriptionId: string | null = null;
  subscriptionNumber: string | null = null;
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Customer', value: 'customer' },
    { label: 'Name', value: 'name' },
    { label: 'Subscription', value: 'subscription' },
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
  readonly dueFilterOptions: CommonDropdownOption[] = [
    { id: 'Overdue', name: 'Overdue', value: 'Overdue' },
    { id: 'Due', name: 'Due', value: 'Due' },
  ];
  readonly selectedDueFilter = signal<string | null>(null);
  readonly dateFilterFrom = signal<string | null>(null);
  readonly dateFilterTo = signal<string | null>(null);
  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.loadStatusDropdown();
    this.subscriptionId = history.state?.subscriptionId ?? null;
    this.subscriptionNumber = history.state?.subscriptionNumber ?? null;

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const subscriptionId = Number(params.get('subscriptionId'));
      this.selectedSubscriptionId.set(
        Number.isFinite(subscriptionId) && subscriptionId > 0 ? subscriptionId : null,
      );
      this.resetAndLoad();
    });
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

  onDueFilterChange(value: number | string | null): void {
    const next = value == null || value === '' ? null : String(value);
    if (this.selectedDueFilter() === next) return;
    this.selectedDueFilter.set(next);
    this.resetAndLoad();
  }

  onDateFilterChange(range: DateRangeUtcResult): void {
    this.dateFilterFrom.set(range.from_date);
    this.dateFilterTo.set(range.to_date);
    this.resetAndLoad();
  }

  emptyListMessage(): string {
    if (this.searchQuery().trim()) {
      return 'No invoices match your search.';
    }
    if (
      this.selectedStatusIds().length > 0 ||
      this.selectedPaymentStatuses().length > 0 ||
      this.selectedDueFilter() ||
      this.dateFilterFrom() ||
      this.dateFilterTo()
    ) {
      return 'No invoices match your search.';
    }
    return 'No invoices available.';
  }

  backToSubscriptions(): void {
    void this.router.navigate(['/subscriptions']);
  }

  backToSubscription(): void {
    void this.router.navigate(['/subscriptions/details', this.subscriptionId]);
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
    this.loadInvoiceList();
  }

  onPageSizeChange(size: number): void {
    if (this.isLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  addInvoice(): void {
    this.openInvoiceModal();
  }

  openInvoiceDetails(invoice: InvoiceListItem): void {
    const recordId = this.commonHelper.getRecordId(invoice.id);
    if (recordId === null || this.isDeletingInvoice(invoice)) return;

    const invoiceIds = this.invoices()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);

    void this.router.navigate(['/customers/invoices/details', recordId], {
      state: {
        invoice,
        invoiceIds,
        subscriptionId: this.subscriptionId,
        subscriptionNumber: this.subscriptionNumber,
      },
    });
  }

  onInvoiceRowKeydown(event: KeyboardEvent, invoice: InvoiceListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    this.openInvoiceDetails(invoice);
  }

  editInvoice(invoice: InvoiceListItem, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (!this.isDraft(invoice.state) || this.isDeletingInvoice(invoice)) return;

    this.openInvoiceModal(invoice);
  }

  deleteInvoice(invoice: InvoiceListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (!this.isDraft(invoice.state)) {
      this.toastService.error('Only draft invoices can be deleted');
      return;
    }

    const recordId = this.commonHelper.getRecordId(invoice.id);
    if (recordId === null) {
      this.toastService.error('Invoice ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Invoice?';
    modalRef.componentInstance.message = 'Are you sure you want to delete ';
    modalRef.componentInstance.entityName = invoice.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteInvoice(recordId)).catch(() => { });
  }

  isDeletingInvoice(invoice: InvoiceListItem): boolean {
    return this.deletingInvoiceId() === Number(invoice.id);
  }

  isDraft(state: string | null | undefined): boolean {
    return state?.trim().toLowerCase() === 'draft';
  }

  formatAmount(amount: number | null): string {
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

  private openInvoiceModal(invoice: InvoiceListItem | null = null): void {
    const modalRef = this.modalService.open(AddUpdateInvoiceComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.invoice = invoice;
    modalRef.result.then((saved) => saved && this.loadInvoiceList()).catch(() => { });
  }

  private loadStatusDropdown(): void {
    this.isStatusLoading.set(true);
    this.customerService
      .getAccountMoveStatusDropdown()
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

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadInvoiceList();
  }

  private loadInvoiceList(): void {
    const subscriptionId = this.selectedSubscriptionId();
    const searchWord = this.searchQuery().trim();
    const payload: GetInvoiceListPayload = {
      page: this.currentPage(),
      search_word: searchWord,
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (subscriptionId !== null) {
      payload.subscription_id = subscriptionId;
    }

    if (searchWord) {
      payload.column = this.selectedSearchField();
    }
    if (this.selectedStatusIds().length > 0) {
      payload.status_ids = this.selectedStatusIds();
    }
    if (this.selectedPaymentStatuses().length > 0) {
      payload.payment_status = this.selectedPaymentStatuses();
    }
    if (this.selectedDueFilter()) {
      payload.due_filter = this.selectedDueFilter();
    }
    if (this.dateFilterFrom()) {
      payload.from_date = this.dateFilterFrom()!;
    }
    if (this.dateFilterTo()) {
      payload.to_date = this.dateFilterTo()!;
    }

    this.isLoading.set(true);
    this.customerService.getInvoiceList(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isLoading.set(false);

        if (!response.status) {
          this.resetInvoiceList();
          this.toastService.error(response.message?.trim() || 'Failed to load invoices');
          return;
        }

        const invoices = Array.isArray(response.data) ? response.data : [];
        this.invoices.set(invoices);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, invoices.length));
      },
      error: (err) => {
        this.isLoading.set(false);
        this.resetInvoiceList();
        this.toastService.error(err?.error?.message || 'Failed to load invoices');
      },
    });
  }

  private resetInvoiceList(): void {
    this.invoices.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteInvoice(recordId: number): void {
    if (this.deletingInvoiceId() !== null) return;

    this.deletingInvoiceId.set(recordId);
    this.customerService.deleteAccountMove(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.deletingInvoiceId.set(null);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete invoice');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Invoice deleted successfully');
        this.loadInvoiceList();
      },
      error: (err) => {
        this.deletingInvoiceId.set(null);
        this.toastService.error(err?.error?.message || 'Failed to delete invoice');
      },
    });
  }
}
