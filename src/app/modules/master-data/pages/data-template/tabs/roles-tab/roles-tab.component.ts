import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../../shared/components/confirm-modal/confirm-modal.component';
import { ERP_PAGE_SIZE_OPTIONS, PAGINATION_ALL_PAGE_SIZE } from '../../../../../../shared/components/pagination/app-pagination.component';
import { SearchFieldOption } from '../../../../../../shared/components/search-bar/app-search-bar.component';
import { ClientRoleListItem, ClientRoleListRequest } from '../../../../../client-roles/client-roles.model';
import { DataTemplateRolesService } from './roles-tab.service';

@Component({
  selector: 'app-data-template-roles-tab',
  templateUrl: './roles-tab.component.html',
  styleUrls: ['./roles-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTemplateRolesTabComponent implements OnInit {
  private readonly rolesService = inject(DataTemplateRolesService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);

  readonly roleEditor = signal<{ id: number | null; readOnly: boolean } | null>(null);

  readonly roles = signal<ClientRoleListItem[]>([]);
  readonly isLoading = signal(false);
  readonly searchQuery = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(80);
  readonly totalRecords = signal(0);
  readonly pageSizeOptions = ERP_PAGE_SIZE_OPTIONS;
  readonly allPageSize = PAGINATION_ALL_PAGE_SIZE;
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  ngOnInit(): void {
    this.loadRolesList();
  }

  loadRolesList(): void {
    this.isLoading.set(true);
    const payload: ClientRoleListRequest = {
      page: this.currentPage(),
      column: 'name',
      search_word: this.searchQuery().trim() || null,
    };

    payload.limit = this.pageSize() === this.allPageSize ? this.totalRecords() : this.pageSize();

    this.rolesService
      .getClientUserRoleList(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status) {
            this.roles.set(res.data ?? []);
            this.totalRecords.set(res.total_records ?? res.data?.length ?? 0);
          } else {
            this.roles.set([]);
            this.totalRecords.set(0);
          }
        },
        error: (err) => {
          this.isLoading.set(false);
          this.roles.set([]);
          this.totalRecords.set(0);
          this.toastService.error(err?.error?.message || 'Failed to load role templates');
        },
      });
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

  onSearchFieldChange(): void {
    this.resetAndLoad();
  }

  onPageChange(page: number): void {
    if (page === this.currentPage()) return;
    this.currentPage.set(page);
    this.loadRolesList();
  }

  onPageSizeChange(size: number): void {
    if (size === this.pageSize()) return;
    this.pageSize.set(size);
    this.resetAndLoad();
  }

  resetAndLoad(): void {
    this.currentPage.set(1);
    this.loadRolesList();
  }

  isOwnerRole(role: ClientRoleListItem): boolean {
    return role.name?.trim().toLowerCase() === 'owner';
  }

  openCreateRole(): void {
    this.roleEditor.set({ id: null, readOnly: false });
  }

  openEditRole(role: ClientRoleListItem, event: Event): void {
    if (this.isOwnerRole(role)) return;
    event.preventDefault();
    event.stopPropagation();
    this.roleEditor.set({ id: role.id, readOnly: false });
  }

  openRoleDetails(role: ClientRoleListItem): void {
    this.roleEditor.set({ id: role.id, readOnly: true });
  }

  closeRoleEditor(saved: boolean): void {
    this.roleEditor.set(null);
    if (saved) this.loadRolesList();
  }

  openDeleteConfirm(role: ClientRoleListItem): void {
    const modalRef = this.modalService.open(ConfirmModalComponent, {
      centered: true,
      backdrop: 'static',
      keyboard: true,
    });
    modalRef.componentInstance.title = 'Delete Role Template?';
    modalRef.componentInstance.message = 'This will permanently delete ';
    modalRef.componentInstance.entityName = role.name;
    modalRef.componentInstance.confirmLabel = 'Delete';
    modalRef.componentInstance.variant = 'destructive';

    modalRef.result
      .then((confirmed) => {
        if (confirmed) this.confirmDelete(role.id);
      })
      .catch(() => {});
  }

  private confirmDelete(id: number): void {
    this.rolesService
      .deleteClientUserRole(id)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          if (res?.status) {
            this.toastService.success(res.message || 'Role template deleted successfully');
            this.loadRolesList();
          } else {
            this.toastService.error(res?.message || 'Failed to delete role template');
          }
        },
        error: (err) => {
          this.toastService.error(err?.error?.message || 'Failed to delete role template');
        },
      });
  }
}
