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
import { take } from 'rxjs/operators';
import { SearchFieldOption } from '../../core/models/common.model';
import { ToastService } from '../../core/services/toast.service';
import { AuthService } from '../../core/services/auth.service';
import { TopbarService } from '../../layout/components/topbar/topbar.service';
import { ConfirmModalComponent } from '../../shared/components/confirm-modal/confirm-modal.component';
import {
  ERP_PAGE_SIZE_OPTIONS,
  PAGINATION_ALL_PAGE_SIZE,
} from '../../shared/components/pagination/app-pagination.component';
import { CommonHelperService } from '../../shared/services/common-helper.service';
import { ClientRoleListItem, ClientRoleListRequest } from './client-roles.model';
import { ClientRolesService } from './client-roles.service';

@Component({
  selector: 'app-client-roles',
  standalone: false,
  templateUrl: './client-roles.component.html',
  styleUrl: './client-roles.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientRolesComponent implements OnInit {
  private readonly clientRolesService = inject(ClientRolesService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly topbarService = inject(TopbarService);
  private readonly commonHelper = inject(CommonHelperService);

  readonly canManageRoles = this.authService.canManageRoles;

  readonly clientRoles = signal<ClientRoleListItem[]>([]);
  readonly isClientRolesLoading = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSearchField = signal('name');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;

  ngOnInit(): void {
    this.loadClientRoles();
    this.topbarService.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reloadFromFirstPage());
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.reloadFromFirstPage();
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.reloadFromFirstPage();
  }

  onSearchFieldChange(field: string): void {
    this.selectedSearchField.set(field);
    this.reloadFromFirstPage();
  }

  onPageChange(page: number): void {
    if (this.isClientRolesLoading()) return;

    this.currentPage.set(page);
    this.loadClientRoles();
  }

  onPageSizeChange(size: number): void {
    if (this.isClientRolesLoading()) return;

    this.pageSize.set(size);
    this.reloadFromFirstPage();
  }

  openCreateRole(): void {
    if (!this.canManageRoles()) return;
    void this.router.navigate(['create'], { relativeTo: this.route });
  }

  openEditRole(role: ClientRoleListItem): void {
    if (!this.canManageRoles() || this.isOwnerRole(role)) return;
    const roleIds = this.getRoleIds();
    void this.router.navigate(['edit', role.id], {
      relativeTo: this.route,
      state: { roleIds },
    });
  }

  openRoleDetails(role: ClientRoleListItem): void {
    const roleIds = this.getRoleIds();
    void this.router.navigate(['details', role.id], {
      relativeTo: this.route,
      state: { roleIds },
    });
  }

  openDeleteModal(role: ClientRoleListItem): void {
    if (!this.canManageRoles() || this.isOwnerRole(role)) return;

    const recordId = this.commonHelper.getRecordId(role.id);
    if (recordId === null) {
      this.toastService.error('Client role ID not found');
      return;
    }

    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Client Role?';
    modalRef.componentInstance.message = 'Are you sure you want to delete this client role?';
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.deleteClientRole(recordId);
      })
      .catch(() => {});
  }

  isOwnerRole(role: ClientRoleListItem): boolean {
    return role.name?.trim().toLowerCase() === 'owner';
  }

  private getRoleIds(): number[] {
    return this.clientRoles()
      .map((item) => this.commonHelper.getRecordId(item.id))
      .filter((id): id is number => id !== null);
  }

  private reloadFromFirstPage(): void {
    this.currentPage.set(1);
    this.loadClientRoles();
  }

  private buildListRequest(): ClientRoleListRequest {
    const request: ClientRoleListRequest = { page: this.currentPage() };
    const searchWord = this.searchQuery().trim();

    request.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();
    if (searchWord) {
      request.column = this.selectedSearchField();
      request.search_word = searchWord;
    }
    return request;
  }

  private loadClientRoles(): void {
    this.isClientRolesLoading.set(true);
    this.clientRolesService
      .getClientUserRoleList(this.buildListRequest())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isClientRolesLoading.set(false);

          if (response.status === false) {
            this.clearClientRoleList();
            this.toastService.error(response.message?.trim() || 'Failed to load client roles');
            return;
          }

          const clientRoles = Array.isArray(response.data)
            ? response.data.filter((role): role is ClientRoleListItem => Boolean(role))
            : [];
          this.clientRoles.set(clientRoles);
          this.totalRecords.set(
            this.commonHelper.getTotalRecords(response.total_records, clientRoles.length),
          );
        },
        error: (error: Error) => {
          this.isClientRolesLoading.set(false);
          this.clearClientRoleList();
          this.toastService.error(error.message?.trim() || 'Failed to load client roles');
        },
      });
  }

  private clearClientRoleList(): void {
    this.clientRoles.set([]);
    this.totalRecords.set(0);
  }

  private deleteClientRole(recordId: number): void {
    this.clientRolesService
      .deleteClientUserRole(recordId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to delete client role');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Client role deleted successfully');
          this.loadClientRoles();
        },
        error: (error: Error) => {
          this.toastService.error(error.message?.trim() || 'Failed to delete client role');
        },
      });
  }
}
