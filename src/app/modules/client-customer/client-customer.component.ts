import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../core/models/common.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { TopbarService } from '../../layout/components/topbar/topbar.service';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { AddEditClientCustomerComponent } from './add-edit-client-customer/add-edit-client-customer.component';
import { ClientCustomerListItem, ClientCustomerListRequest } from './client-customer.model';
import { ClientCustomerService } from './client-customer.service';

@Component({
  selector: 'app-client-customer',
  standalone: false,
  templateUrl: './client-customer.component.html',
  styleUrl: './client-customer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientCustomerComponent implements OnInit {
  private readonly clientCustomerService = inject(ClientCustomerService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly topbarService = inject(TopbarService);
  private readonly authService = inject(AuthService);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly router = inject(Router);

  readonly canManageCustomers = this.authService.canManageCustomers;

  readonly customers = signal<ClientCustomerListItem[]>([]);
  readonly isCustomersLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Email', value: 'email' },
    { label: 'Mobile', value: 'mobile' },
    { label: 'State', value: 'state' },
    { label: 'City', value: 'city' },
  ];

  ngOnInit(): void {
    this.getCustomerList();
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.resetAndLoad());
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
    if (this.isCustomersLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.getCustomerList();
  }

  onPageSizeChange(size: number): void {
    if (this.isCustomersLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateUpdateModal(customer?: ClientCustomerListItem, event?: Event): void {
    if (!this.canManageCustomers()) return;
    event?.preventDefault();
    event?.stopPropagation();
    this.openCustomerModal(customer ?? null);
  }

  openCustomerDetails(customer: ClientCustomerListItem): void {
    const customerId = this.commonHelper.getRecordId(customer.id);
    if (!customerId) {
      this.toastService.error('Customer ID not found');
      return;
    }

    const customerIds = this.customers()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);
    void this.router.navigate(['/client-customers', 'customers', 'details', customerId], {
      state: { customerIds },
    });
  }

  onCustomerRowKeydown(event: KeyboardEvent, customer: ClientCustomerListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    this.openCustomerDetails(customer);
  }

  deleteCustomer(customer: ClientCustomerListItem, event: Event): void {
    if (!this.canManageCustomers()) return;
    event.preventDefault();
    event.stopPropagation();

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Customer?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this customer?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => {
      if (confirmed) this.confirmDeleteCustomer(customer);
    }).catch(() => { });
  }

  private openCustomerModal(customer: ClientCustomerListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditClientCustomerComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.customer = customer;

    modalRef.result.then((saved) => {
      if (saved) this.getCustomerList();
    }).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.getCustomerList();
  }

  private createListRequest(): ClientCustomerListRequest {
    const request: ClientCustomerListRequest = {
      page: this.currentPage(),
      is_fuel_customer: true,
      is_fuel_vendor: false,
    };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private getCustomerList(): void {
    this.isCustomersLoading.set(true);
    this.clientCustomerService.getClientCustomerList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCustomersLoading.set(false);

        if (response.status === false) {
          this.resetCustomerList();
          this.toastService.error(response.message?.trim() || 'Failed to load customers');
          return;
        }

        const customerList = this.mapCustomerList(response.data);
        this.customers.set(customerList);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, customerList.length));
      },
      error: (error: Error) => {
        this.isCustomersLoading.set(false);
        this.resetCustomerList();
        this.toastService.error(error.message?.trim() || 'Failed to load customers');
      },
    });
  }

  private resetCustomerList(): void {
    this.customers.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteCustomer(customer: ClientCustomerListItem): void {
    const customerId = this.commonHelper.getRecordId(customer.id);
    if (customerId === null) {
      this.toastService.error('Customer ID not found');
      return;
    }

    this.clientCustomerService.deleteClientCustomer(customerId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to delete customer');
          return;
        }
        this.toastService.success(response.message?.trim() || 'Customer deleted');
        this.getCustomerList();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed to delete customer');
      },
    });
  }

  private mapCustomerList(customerRows: ClientCustomerListItem[] | undefined): ClientCustomerListItem[] {
    const customerList = Array.isArray(customerRows) ? customerRows : [];
    return customerList.map((customerItem) => ({
      ...customerItem,
      id: Number(customerItem.id),
      is_active: this.toActiveFlag(customerItem.is_active),
      is_fuel_customer: this.toActiveFlag(customerItem.is_fuel_customer),
      is_fuel_vendor: this.toActiveFlag(customerItem.is_fuel_vendor),
      is_default_customer: this.toActiveFlag(customerItem.is_default_customer),
    }));
  }

  private toActiveFlag(rawValue: unknown): boolean {
    return rawValue === true || rawValue === 1 || rawValue === '1' || rawValue === 'true';
  }
}
