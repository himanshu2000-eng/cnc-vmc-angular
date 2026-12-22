import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../core/models/common.model';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/services/auth.service';
import { TopbarService } from '../../layout/components/topbar/topbar.service';
import { extractApiErrorMessage, isApiSuccess } from '../../core/utils/api-error.util';
import { CommonDropdownOption, CommonDropdownValue } from '../../shared/components/common-dropdown/common-dropdown.component';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { AddEditClientUserComponent } from './add-edit-client-user/add-edit-client-user.component';
import {
  ClientUserListItem,
  ClientUserListRequest,
  UpdateClientUserRequest,
} from './client-users.model';
import { ClientUsersService } from './client-users.service';

@Component({
  selector: 'app-client-users',
  standalone: false,
  templateUrl: './client-users.component.html',
  styleUrl: './client-users.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientUsersComponent implements OnInit {
  private readonly clientUsersService = inject(ClientUsersService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly topbarService = inject(TopbarService);
  private readonly commonHelper = inject(CommonHelperService);

  readonly canManageUsers = this.authService.canManageUsers;

  readonly clientUsers = signal<ClientUserListItem[]>([]);
  readonly isClientUsersLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly updatingUserStatus = signal<Set<number>>(new Set());
  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Email', value: 'email' },
    { label: 'Mobile', value: 'mobile' },
    { label: 'Role', value: 'role' },
  ];
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  readonly selectedStatus = signal<string>('true');
  readonly statusFilterOptions: CommonDropdownOption[] = [
    { id: 'true', name: 'Active', value: 'true' },
    { id: 'false', name: 'Inactive', value: 'false' },
  ];
  readonly isFilterVisible = signal(true);

  private clientUsersListRequestInFlight = false;

  ngOnInit(): void {
    this.loadClientUsers();
    this.topbarService.industryChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.resetAndLoad());
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((visible) => !visible);
  }

  onStatusFilterChange(value: CommonDropdownValue): void {
    if (value === null || value === undefined || value === '') {
      this.selectedStatus.set('');
    } else {
      this.selectedStatus.set(String(value));
    }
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

  onPageChange(page: number): void {
    if (this.isClientUsersLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadClientUsers();
  }

  onPageSizeChange(size: number): void {
    if (this.isClientUsersLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  isStatusUpdating(userId: number): boolean {
    return this.updatingUserStatus().has(userId);
  }

  onStatusToggleClick(user: ClientUserListItem, event: Event): void {
    if (!this.canManageUsers()) return;

    event.preventDefault();
    event.stopPropagation();

    const recordId = this.commonHelper.getRecordId(user.id);
    if (recordId === null) {
      this.toastService.error('User ID not found');
      return;
    }

    if (this.isStatusUpdating(recordId)) return;

    const newStatus = !(user.is_active !== false);
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = newStatus ? 'Activate User?' : 'Deactivate User?';
    modalRef.componentInstance.message = `Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} `;
    modalRef.componentInstance.entityName = user.name;
    modalRef.componentInstance.confirmLabel = 'Yes';
    modalRef.componentInstance.cancelLabel = 'No';
    modalRef.componentInstance.variant = 'primary';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.performStatusToggle(user, newStatus);
      })
      .catch(() => { });
  }

  openCreateUserModal(): void {
    if (!this.canManageUsers()) return;
    this.openUserModal();
  }

  openUpdateUserModal(user: ClientUserListItem, event: Event): void {
    if (!this.canManageUsers()) return;
    event.preventDefault();
    event.stopPropagation();
    this.openUserModal(user);
  }

  deleteClientUser(user: ClientUserListItem, event: Event): void {
    if (!this.canManageUsers()) return;
    event.preventDefault();
    event.stopPropagation();

    const recordId = this.commonHelper.getRecordId(user.id);
    if (recordId === null) {
      this.toastService.error('User ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete User?';
    modalRef.componentInstance.message = 'Are you sure you want to delete ';
    modalRef.componentInstance.entityName = user.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.confirmDeleteClientUser(recordId);
      })
      .catch(() => { });
  }

  private openUserModal(user: ClientUserListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditClientUserComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.user = user;

    modalRef.result
      .then((saved) => {
        if (saved) this.loadClientUsers();
      })
      .catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadClientUsers();
  }

  private createListRequest(): ClientUserListRequest {
    const request: ClientUserListRequest = { page: this.currentPage() };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }
    if (this.selectedStatus() !== '') {
      request.active = this.selectedStatus() === 'true';
    }

    return request;
  }

  private loadClientUsers(): void {
    if (this.clientUsersListRequestInFlight) return;
    this.clientUsersListRequestInFlight = true;
    this.isClientUsersLoading.set(true);

    const request = this.createListRequest();
    this.clientUsersService.getClientUserList(request).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.clientUsersListRequestInFlight = false;
        this.isClientUsersLoading.set(false);

        if (response.status === false) {
          this.resetClientUsersList();
          this.toastService.error(response.message?.trim() || 'Failed to load users');
          return;
        }

        const records = Array.isArray(response.data) ? response.data : [];
        this.clientUsers.set(records);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, records.length));
      },
      error: (error: Error) => {
        this.clientUsersListRequestInFlight = false;
        this.isClientUsersLoading.set(false);
        this.resetClientUsersList();
        this.toastService.error(error.message?.trim() || 'Failed to load users');
      },
    });
  }

  private resetClientUsersList(): void {
    this.clientUsers.set([]);
    this.totalRecords.set(0);
  }

  private performStatusToggle(user: ClientUserListItem, newStatus: boolean): void {
    const userId = this.commonHelper.getRecordId(user.id);
    if (userId === null) return;

    this.updatingUserStatus.update((set) => new Set(set).add(userId));

    const payload: UpdateClientUserRequest = {
      id: userId,
      name: user.name,
      email: user.email,
      mobile_number: user.mobile_number || '',
      user_role_id: user.user_role_id && user.user_role_id > 0 ? user.user_role_id : 0,
      street: user.street || '',
      city_id: user.city_id ? Number(user.city_id) : 0,
      state_id: user.state_id && user.state_id > 0 ? user.state_id : 0,
      is_active: newStatus,
      is_dealer: false,
      is_fuel_customer: false,
      is_fuel_vendor: false,
      is_super_user: false,
    };

    this.clientUsersService.updateClientUser(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.updatingUserStatus.update((set) => {
          const next = new Set(set);
          next.delete(userId);
          return next;
        });

        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || 'Failed to update user status');
          return;
        }

        this.toastService.success(
          response.message?.trim() || `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
        );
        this.loadClientUsers();
      },
      error: (error: unknown) => {
        this.updatingUserStatus.update((set) => {
          const next = new Set(set);
          next.delete(userId);
          return next;
        });
        this.toastService.error(extractApiErrorMessage(error, 'Failed to update user status'));
      },
    });
  }

  private confirmDeleteClientUser(recordId: number): void {
    this.clientUsersService.deleteClientUser(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (!isApiSuccess(response)) {
          this.toastService.error(response.message?.trim() || 'Failed to delete user');
          return;
        }

        this.toastService.success(response.message?.trim() || 'User deleted successfully');
        this.loadClientUsers();
      },
      error: (error: unknown) => {
        this.toastService.error(extractApiErrorMessage(error, 'Failed to delete user'));
      },
    });
  }
}
