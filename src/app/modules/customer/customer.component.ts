import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Router } from '@angular/router';
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../core/models/common.model';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import { CommonDropdownOption, CommonDropdownValue } from '../../shared/components/common-dropdown/common-dropdown.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { UsersService } from '../users/pages/users-page/users-page.service';
import { AddEditCustomerComponent } from './add-edit-customer/add-edit-customer.component';
import { CustomerListRequest, FuelstationCustomerList } from './customer.model';
import { CustomerService } from './customer.service';

@Component({
  selector: 'app-customer',
  standalone: false,
  templateUrl: './customer.component.html',
  styleUrl: './customer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerComponent implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly customers = signal<FuelstationCustomerList[]>([]);
  readonly isCustomersLoading = signal(false);
  readonly updatingCustomerIds = signal<ReadonlySet<number>>(new Set());
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly selectedStatus = signal<string | null>('true');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Email', value: 'email' },
    { label: 'Mobile', value: 'mobile' },
  ];

  readonly statusFilterOptions: readonly CommonDropdownOption[] = [
    { id: 'true', name: 'Active' },
    { id: 'false', name: 'Inactive' },
  ];

  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.getCustomerList();
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((visible) => !visible);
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

  onStatusFilterChange(value: CommonDropdownValue | null): void {
    let statusValue: string | null = null;
    if (value !== null && value !== undefined && value !== '') {
      statusValue = String(value);
    }
    if (this.selectedStatus() === statusValue) {
      return;
    }
    this.selectedStatus.set(statusValue);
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
  openCreateUpdateModal(customer?: FuelstationCustomerList, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.openCustomerModal(customer ?? null);
  }
  openCustomerDetails(customer: FuelstationCustomerList): void {
    const customerId = this.commonHelper.getRecordId(customer.id);
    if (!customerId) {
      this.toastService.error('Customer ID not found');
      return;
    }
    const customerIds = this.customers()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);
    void this.router.navigate(['/customers', 'customers', 'details', customerId], {
      state: { customerIds },
    });
  }
  onCustomerRowKeydown(event: KeyboardEvent, customer: FuelstationCustomerList): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.openCustomerDetails(customer);
  }
  onStatusToggleClick(customer: FuelstationCustomerList, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.isCustomerUpdating(customer.id)) return;
    const isActivating = !customer.is_active;
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = isActivating ? 'Activate Customer?' : 'Deactivate Customer?';
    modalRef.componentInstance.message = `Are you sure you want to ${isActivating ? 'activate' : 'deactivate'} this customer?`;
    modalRef.componentInstance.iconName = isActivating ? 'circle-check' : 'circle-x';
    modalRef.componentInstance.confirmLabel = 'Yes';
    modalRef.componentInstance.cancelLabel = 'No';
    modalRef.componentInstance.variant = isActivating ? 'success' : 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.updateCustomerStatus(customer, isActivating)).catch(() => { });
  }
  isCustomerUpdating(customerId: number): boolean {
    return this.updatingCustomerIds().has(customerId);
  }
  deleteCustomer(customer: FuelstationCustomerList, event: Event): void {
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
    modalRef.result.then((confirmed) => confirmed && this.confirmDeleteCustomer(customer)).catch(() => { });
  }
  private openCustomerModal(customer: FuelstationCustomerList | null = null): void {
    const modalRef = this.modalService.open(AddEditCustomerComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.customer = customer;
    modalRef.result.then((saved) => saved && this.getCustomerList()).catch(() => { });
  }
  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.getCustomerList();
  }
  private createListRequest(): CustomerListRequest {
    const request: CustomerListRequest = {
      page: this.currentPage(),
    };

    const status = this.selectedStatus();
    if (status === 'true') {
      request.active = true;
    } else if (status === 'false') {
      request.active = false;
    }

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
    this.customerService.getCustomerList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isCustomersLoading.set(false);
        if (response.status === false) {
          this.resetCustomerList();
          this.toastService.error(response.message?.trim() || 'Failed to load customers');
          return;
        }
        const customers = Array.isArray(response.data) ? response.data : [];
        this.customers.set(customers);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, customers.length));
      },
      error: (err) => {
        this.isCustomersLoading.set(false);
        this.resetCustomerList();
        this.toastService.error(err?.error?.message || 'Failed to load customers');
      },
    });
  }
  private resetCustomerList(): void {
    this.customers.set([]);
    this.totalRecords.set(0);
  }
  private updateCustomerStatus(customer: FuelstationCustomerList, isActive: boolean): void {
    const customerId = this.commonHelper.getRecordId(customer.id);
    if (!customerId) {
      this.toastService.error('Customer ID not found');
      return;
    }
    this.setCustomerUpdating(customerId, true);
    this.usersService.updateUser({ id: customerId, is_active: isActive }).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.setCustomerUpdating(customerId, false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to update customer status');
          return;
        }
        this.toastService.success(
          response.message?.trim() || `Customer ${isActive ? 'activated' : 'deactivated'} successfully`,
        );
        this.getCustomerList();
      },
      error: (error: Error) => {
        this.setCustomerUpdating(customerId, false);
        this.toastService.error(error.message?.trim() || 'Failed to update customer status');
      },
    });
  }
  private setCustomerUpdating(customerId: number, isUpdating: boolean): void {
    const updatingIds = new Set(this.updatingCustomerIds());
    if (isUpdating) {
      updatingIds.add(customerId);
    } else {
      updatingIds.delete(customerId);
    }
    this.updatingCustomerIds.set(updatingIds);
  }
  private confirmDeleteCustomer(customer: FuelstationCustomerList): void {
    const customerId = this.commonHelper.getRecordId(customer.id);
    if (!customerId) {
      this.toastService.error('Customer ID not found');
      return;
    }
    this.usersService.deleteUser(customerId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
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
}
