import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Router } from '@angular/router';
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../../../core/models/common.model';
import { ToastService } from '../../../../core/services/toast.service';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../shared/components/pagination/app-pagination.component';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { CommonDropdownOption, CommonDropdownValue } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { AddEditUserComponent } from './add-edit-user/add-edit-user.component';
import {
  IndustryUserListApiItem,
  IndustryUserRole,
  GetUserListRequest,
  StationUserListItem,
  UpdateUserRequest,
} from './users-page.model';
import { UsersService } from './users-page.service';

@Component({
  selector: 'app-users-page',
  standalone: false,
  templateUrl: './users-page.component.html',
  styleUrl: './users-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPageComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly users = signal<StationUserListItem[]>([]);
  readonly isUsersLoading = signal<boolean>(false);
  readonly searchQuery = signal<string>('');
  readonly selectedSearchField = signal<string>('name');
  readonly selectedStatus = signal<string | null>('true');
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(80);
  readonly totalRecords = signal<number>(0);

  readonly searchFields: SearchFieldOption[] = [
    { label: 'Name', value: 'name' },
    { label: 'Email', value: 'email' },
    { label: 'Mobile', value: 'mobile' },
    { label: 'Role', value: 'role' },
  ];

  readonly statusFilterOptions: readonly CommonDropdownOption[] = [
    { id: 'true', name: 'Active' },
    { id: 'false', name: 'Inactive' },
  ];

  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  readonly updatingUserStatus = signal<Set<string>>(new Set());
  readonly updatingUser2FA = signal<Set<string>>(new Set());

  readonly isFilterVisible = signal(true);

  ngOnInit(): void {
    this.loadUsersList();
  }

  toggleFilterVisibility(): void {
    this.isFilterVisible.update((visible) => !visible);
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
    this.currentPage.set(1);
    this.loadUsersList();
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

  onPageSizeChange(size: number): void {
    if (this.isUsersLoading() || size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (this.isUsersLoading() || page === this.currentPage() || page < 1) return;
    this.currentPage.set(page);
    this.loadUsersList();
  }

  openCreateUserModal(): void {
    this.openUserModal();
  }

  openUpdateUserModal(user: StationUserListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.openUserModal(user);
  }

  openUserDetails(user: StationUserListItem): void {
    const userId = Number(user.id);
    if (!Number.isFinite(userId) || userId <= 0) {
      this.toastService.error('User ID not found');
      return;
    }
    const userIds = this.users()
      .map((item) => Number(item.id))
      .filter((id) => Number.isFinite(id) && id > 0);
    void this.router.navigate(['/users', 'details', userId], {
      state: { userIds },
    });
  }

  onUserRowKeydown(event: KeyboardEvent, user: StationUserListItem): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    this.openUserDetails(user);
  }

  deleteUser(user: StationUserListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete User?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = user.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';
    modalRef.result.then((confirmed) => confirmed && this.confirmDelete(user.id)).catch(() => { });
  }

  isStatusUpdating(userId?: string): boolean {
    return !!userId && this.updatingUserStatus().has(userId);
  }

  is2FAUpdating(userId?: string): boolean {
    return !!userId && this.updatingUser2FA().has(userId);
  }

  onStatusToggleClick(user: StationUserListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.isStatusUpdating(user.id)) return;

    const newStatus = !user.is_active;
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

    modalRef.result.then((confirmed) => confirmed && this.performStatusToggle(user, newStatus)).catch(() => { });
  }

  on2FAToggleClick(user: StationUserListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (!user.two_fa || this.is2FAUpdating(user.id)) return;

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Deactivate 2FA?';
    modalRef.componentInstance.message = 'Are you sure you want to deactivate two-factor authentication for ';
    modalRef.componentInstance.entityName = user.name;
    modalRef.componentInstance.confirmLabel = 'Yes';
    modalRef.componentInstance.cancelLabel = 'No';
    modalRef.componentInstance.variant = 'primary';

    modalRef.result.then((confirmed) => confirmed && this.performDeactivate2FA(user)).catch(() => { });
  }

  private loadUsersList(): void {
    this.isUsersLoading.set(true);

    this.usersService
      .getUserList(this.createListRequest())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isUsersLoading.set(false);
          if (response?.status) {
            this.users.set(this.mapUsersList(response.data));
            this.totalRecords.set(response.total_records ?? 0);
          } else {
            this.users.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isUsersLoading.set(false);
          this.users.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || 'Failed to load users');
        },
      });
  }

  private createListRequest(): GetUserListRequest {
    const searchQuery = this.searchQuery().trim();
    const request: GetUserListRequest = {
      page: this.currentPage(),
    };

    const status = this.selectedStatus();
    if (status === 'true') {
      request.active = true;
    } else if (status === 'false') {
      request.active = false;
    }

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchQuery) {
      request.column = this.selectedSearchField();
      request.search_word = searchQuery;
    }

    return request;
  }

  private openUserModal(user?: StationUserListItem): void {
    const modalRef = this.modalService.open(AddEditUserComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    if (user) {
      modalRef.componentInstance.user = user;
    }

    modalRef.result.then((saved) => saved && this.loadUsersList()).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadUsersList();
  }

  private confirmDelete(userIdStr?: string): void {
    const userId = Number(userIdStr);
    if (!Number.isFinite(userId) || userId <= 0) {
      this.toastService.error('User ID not found');
      return;
    }

    this.usersService.deleteUser(userId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status) {
          this.toastService.success(response.message?.trim() || 'User deleted successfully');
          this.loadUsersList();
        } else {
          this.toastService.error(response.message?.trim() || 'Failed to delete user');
        }
      },
      error: (err) => {
        this.toastService.error(err?.error?.message || 'Failed to delete user');
      },
    });
  }

  private performStatusToggle(user: StationUserListItem, newStatus: boolean): void {
    const userId = Number(user.id);
    if (!Number.isFinite(userId) || userId <= 0) {
      this.toastService.error('User ID not found');
      return;
    }

    const key = user.id!;
    this.updatingUserStatus.update((set) => new Set(set).add(key));

    const payload: UpdateUserRequest = {
      id: userId,
      is_active: newStatus,
    };

    this.usersService.updateUser(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.updatingUserStatus.update((set) => {
          const next = new Set(set);
          next.delete(key);
          return next;
        });

        if (response.status) {
          this.toastService.success(
            response.message?.trim() ||
            `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
          );
          this.loadUsersList();
        } else {
          this.toastService.error(response.message?.trim() || 'Failed to update status');
        }
      },
      error: (err) => {
        this.updatingUserStatus.update((set) => {
          const next = new Set(set);
          next.delete(key);
          return next;
        });
        this.toastService.error(err?.error?.message || 'Failed to update user status');
      },
    });
  }

  private performDeactivate2FA(user: StationUserListItem): void {
    const userId = Number(user.id);
    if (!Number.isFinite(userId) || userId <= 0) {
      this.toastService.error('User ID not found');
      return;
    }

    const key = user.id!;
    this.updatingUser2FA.update((set) => new Set(set).add(key));

    this.usersService.deactivate2FA({ user_id: userId }).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.updatingUser2FA.update((set) => {
          const next = new Set(set);
          next.delete(key);
          return next;
        });

        if (response.status) {
          this.users.update((list) =>
            list.map((u) => (u.id === user.id ? { ...u, two_fa: false } : u)),
          );

          this.toastService.success(
            response.message?.trim() || '2FA deactivated successfully',
          );
          this.loadUsersList();
        } else {
          this.toastService.error(response.message?.trim() || 'Failed to deactivate 2FA');
        }
      },
      error: (err) => {
        this.updatingUser2FA.update((set) => {
          const next = new Set(set);
          next.delete(key);
          return next;
        });
        this.toastService.error(err?.error?.message || 'Failed to deactivate 2FA');
      },
    });
  }

  private mapUsersList(rows: IndustryUserListApiItem[] | undefined): StationUserListItem[] {
    const list = Array.isArray(rows) ? rows : [];
    const mapped: StationUserListItem[] = [];

    for (const item of list) {
      const id = Number(item.id);
      const name = String(item.name ?? '').trim();
      if (!Number.isFinite(id) || id <= 0 || !name) continue;

      mapped.push({
        id: String(id),
        name,
        email: String(item.email ?? '').trim(),
        mobile_number: String(item.mobile_number ?? '').trim(),
        role: String(item.user_role_name ?? '').trim() as IndustryUserRole,
        user_role_id: Number(item.user_role_id) || 0,
        is_active: Boolean(item.is_active),
        state_id: Number(item.state_id) || 0,
        city: String(item.city ?? '').trim(),
        city_id: item.city_id ? Number(item.city_id) : (typeof item.city === 'number' ? Number(item.city) : null),
        city_name: item.city_name || (typeof item.city === 'string' ? item.city : null),
        street: String(item.street ?? '').trim(),
        two_fa: Boolean(item['2fa'] ?? item.two_fa ?? item.two_factor_authentication),
        is_dealer: Boolean(item.is_dealer),
        is_fuel_customer: Boolean(item.is_fuel_customer),
        is_fuel_vendor: Boolean(item.is_fuel_vendor),
        is_super_user: Boolean(item.system_admin_user ?? (item as any).is_super_user),
        image_url: item.image_url?.trim() || null,
      });
    }

    return mapped;
  }
}
