import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { CommonDropdownOption, CommonDropdownValue } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../shared/components/search-bar/app-search-bar.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import { DateRangeUtcResult } from '../../../shared/utils/date.util';
import { CustomerService } from '../../customer/customer.service';
import { GetClientAccountMoveListRequest } from '../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.model';
import { ShiftDebitInvoicesTabService } from '../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.service';
import { ClientInvoiceListItem } from '../client-customer.model';
import { AddUpdateClientInvoiceComponent } from './add-update-client-invoice/add-update-client-invoice.component';

export type ClientInvoiceTypeFilter = 'all' | 'debit' | 'split' | 'fuel_browser' | 'daily_transaction_fuel';

@Component({
  selector: 'app-client-invoices',
  templateUrl: './client-invoices.component.html',
  styleUrl: './client-invoices.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientInvoicesComponent implements OnInit {
  private readonly debitInvoicesService = inject(ShiftDebitInvoicesTabService);
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly modalService = inject(NgbModal);
  private readonly authService = inject(AuthService);

  readonly canCreateInvoices = this.authService.canCreateInvoices;

  readonly invoices = signal<ClientInvoiceListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly selectedTypeFilter = signal<ClientInvoiceTypeFilter>('all');
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Customer', value: 'customer' },
  ];

  readonly invoiceTypeFilters: Array<{ value: ClientInvoiceTypeFilter; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'debit', label: 'Debit Invoices' },
    { value: 'split', label: 'Split Invoices' },
    { value: 'fuel_browser', label: 'Browser sales' },
    { value: 'daily_transaction_fuel', label: 'Daily invoice' },
  ];

  readonly invoiceTypeDropdownOptions: CommonDropdownOption[] = [
    { id: 'all', name: 'All', value: 'all' },
    { id: 'debit', name: 'Debit Invoices', value: 'debit' },
    { id: 'split', name: 'Split Invoices', value: 'split' },
    { id: 'fuel_browser', name: 'Browser sales', value: 'fuel_browser' },
    { id: 'daily_transaction_fuel', name: 'Daily invoice', value: 'daily_transaction_fuel' },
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
    this.loadInvoiceList();
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((visible) => !visible);
  }

  get documentLabel(): string {
    return 'Invoice';
  }

  get documentPluralLabel(): string {
    return 'Invoices';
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

  onTypeFilterChange(filter: ClientInvoiceTypeFilter | CommonDropdownValue | null): void {
    const value = ((filter as ClientInvoiceTypeFilter) || 'all');
    if (this.selectedTypeFilter() === value) return;
    this.selectedTypeFilter.set(value);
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
    if (!this.canCreateInvoices()) return;

    const modalRef = this.modalService.open(AddUpdateClientInvoiceComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.invoice = null;
    modalRef.result.then((saved) => saved && this.resetAndLoad()).catch(() => {});
  }

  openInvoiceDetails(invoice: ClientInvoiceListItem): void {
    const recordId = this.commonHelper.getRecordId(invoice.id);
    if (recordId === null) return;

    const invoiceIds = this.invoices()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);

    void this.router.navigate(['details', recordId], {
      relativeTo: this.route,
      state: { invoice, invoiceIds },
    });
  }

  onInvoiceRowKeydown(event: KeyboardEvent, invoice: ClientInvoiceListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.openInvoiceDetails(invoice);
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
    const documentName = this.documentPluralLabel.toLowerCase();
    if (this.searchQuery().trim()) {
      return `No ${documentName} match your search.`;
    }
    if (
      this.selectedStatusIds().length > 0 ||
      this.selectedPaymentStatuses().length > 0 ||
      this.selectedDueFilter()
    ) {
      return `No ${documentName} match your search.`;
    }
    if (this.selectedTypeFilter() !== 'all') {
      return `No ${documentName} match your search.`;
    }
    return `No ${documentName} available.`;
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

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadInvoiceList();
  }

  private loadInvoiceList(): void {
    const payload: GetClientAccountMoveListRequest = {
      page: this.currentPage(),
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    const searchWord = this.searchQuery().trim();
    const column = this.selectedSearchField()?.trim();
    if (searchWord && column) {
      payload.search_word = searchWord;
      payload.column = column;
    }

    const selectedFilter = this.selectedTypeFilter();
    if (selectedFilter !== 'all') {
      payload.invoice_type = selectedFilter;
    }

    const statusIds = this.selectedStatusIds();
    if (statusIds.length > 0) {
      payload.status_ids = statusIds;
    }

    const paymentStatuses = this.selectedPaymentStatuses();
    if (paymentStatuses.length > 0) {
      payload.payment_status = paymentStatuses;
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
    this.debitInvoicesService
      .getClientAccountMoveList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          const responseData: unknown = response?.data;
          let invoices: ClientInvoiceListItem[] = [];
          let nestedTotalRecords: number | undefined;
          if (Array.isArray(responseData)) {
            invoices = responseData as ClientInvoiceListItem[];
          } else if (responseData && typeof responseData === 'object') {
            const nestedResponse = responseData as { data?: ClientInvoiceListItem[]; total_records?: number };
            if (Array.isArray(nestedResponse.data)) {
              invoices = nestedResponse.data;
            }
            nestedTotalRecords = nestedResponse.total_records;
          }

          if (response?.status === false && invoices.length === 0) {
            this.resetInvoiceList();
            this.toastService.error(
              response.message?.trim() || `Failed to load ${this.documentPluralLabel.toLowerCase()}`,
            );
            return;
          }

          this.invoices.set(invoices);
          const total = response.total_records ?? nestedTotalRecords ?? invoices.length;
          this.totalRecords.set(this.commonHelper.getTotalRecords(total, invoices.length));
        },
        error: (err) => {
          this.isLoading.set(false);
          this.resetInvoiceList();
          this.toastService.error(
            err?.error?.message || `Failed to load ${this.documentPluralLabel.toLowerCase()}`,
          );
        },
      });
  }

  private resetInvoiceList(): void {
    this.invoices.set([]);
    this.totalRecords.set(0);
  }
}
