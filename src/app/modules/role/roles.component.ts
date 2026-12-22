import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../core/models/common.model';
import { ToastService } from '../../core/services/toast.service';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../shared/components/pagination/app-pagination.component';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { AddEditRoleComponent } from './add-edit-role/add-edit-role.component';
import { GetUserRoleListPayload, UserRoleListItem } from './roles.model';
import { RolesService } from './roles.service';

@Component({
  selector: 'app-roles',
  standalone: false,
  templateUrl: './roles.component.html',
  styleUrl: './roles.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesComponent implements OnInit {
  private readonly rolesService = inject(RolesService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  readonly roles = signal<UserRoleListItem[]>([]);
  readonly isRolesLoading = signal<boolean>(false);
  readonly searchQuery = signal<string>('');
  readonly selectedSearchField = signal<string>('name');
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(80);
  readonly totalRecords = signal<number>(0);
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  ngOnInit(): void {
    this.loadRoles();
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
    if (this.isRolesLoading() || page === this.currentPage() || page < 1) return;

    this.currentPage.set(page);
    this.loadRoles();
  }

  onPageSizeChange(size: number): void {
    if (this.isRolesLoading() || size === this.pageSize()) return;

    this.pageSize.set(size);
    this.resetAndLoad();
  }

  openCreateRoleModal(): void {
    this.openRoleModal();
  }

  openUpdateRoleModal(role: UserRoleListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.isAdminRole(role)) {
      this.toastService.error('Admin Role Cannot Be Edited');
      return;
    }

    this.openRoleModal(role);
  }

  deleteRole(role: UserRoleListItem, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.isAdminRole(role)) {
      this.toastService.error('Admin Role Cannot Be Deleted');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Role?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = role.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result.then((confirmed) => {
      if (confirmed) this.confirmDeleteRole(role.id);
    }).catch(() => { });
  }

  isAdminRole(role: UserRoleListItem): boolean {
    return role.name?.toLowerCase() === 'admin';
  }

  private openRoleModal(role: UserRoleListItem | null = null): void {
    const modalRef = this.modalService.open(AddEditRoleComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.role = role;

    modalRef.result.then((saved) => {
      if (saved) this.loadRoles();
    }).catch(() => { });
  }

  private resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadRoles();
  }

  private createListRequest(): GetUserRoleListPayload {
    const request: GetUserRoleListPayload = { page: this.currentPage() };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }

    return request;
  }

  private loadRoles(): void {
    this.isRolesLoading.set(true);
    this.rolesService.getUserRoleList(this.createListRequest()).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isRolesLoading.set(false);

        if (response.status === false) {
          this.resetRoleList();
          this.toastService.error(response.message?.trim() || 'Failed To Load Roles');
          return;
        }

        const roles = Array.isArray(response.data)
          ? response.data.filter((role): role is UserRoleListItem => Boolean(role))
          : [];
        this.roles.set(roles);
        this.totalRecords.set(this.commonHelper.getTotalRecords(response.total_records, roles.length));
      },
      error: (error: Error) => {
        this.isRolesLoading.set(false);
        this.resetRoleList();
        this.toastService.error(error.message?.trim() || 'Failed To Load Roles');
      },
    });
  }

  private resetRoleList(): void {
    this.roles.set([]);
    this.totalRecords.set(0);
  }

  private confirmDeleteRole(recordId: number): void {
    this.rolesService.deleteUserRole(recordId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed To Delete Role');
          return;
        }

        this.toastService.success(
          response.message?.trim() || 'User Role Deleted Successfully',
        );
        this.loadRoles();
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed To Delete Role');
      },
    });
  }
}
