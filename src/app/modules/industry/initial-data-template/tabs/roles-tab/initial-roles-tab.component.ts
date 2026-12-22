import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import { ConfirmModalComponent } from '../../../../../shared/components/confirm-modal/confirm-modal.component';
import { SearchFieldOption } from '../../../../../shared/components/search-bar/app-search-bar.component';
import { InitialRole } from '../../initial-data-template.model';
import { InitialDataTemplateStore } from '../../initial-data-template.store';

@Component({
  selector: 'app-initial-roles-tab',
  templateUrl: './initial-roles-tab.component.html',
  styleUrls: ['./initial-roles-tab.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InitialRolesTabComponent {
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);

  readonly roleEditor = signal<{ id: number | null; readOnly: boolean } | null>(null);
  readonly searchQuery = signal('');
  readonly appliedSearch = signal('');
  readonly searchFields: SearchFieldOption[] = [{ label: 'Name', value: 'name' }];

  readonly filteredRoles = computed(() => {
    const query = this.appliedSearch().trim().toLowerCase();
    const roles = this.templateStore.template().roles;
    if (!query) return roles;
    return roles.filter((role) => String(role.name ?? '').toLowerCase().includes(query));
  });

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
  }

  onSearchSubmit(value: string): void {
    this.searchQuery.set(value);
    this.appliedSearch.set(value);
  }

  onSearchClear(): void {
    this.searchQuery.set('');
    this.appliedSearch.set('');
  }

  isOwnerRole(role: InitialRole): boolean {
    return String(role.name ?? '').trim().toLowerCase() === 'owner';
  }

  openCreateRole(): void {
    this.roleEditor.set({ id: null, readOnly: false });
  }

  openEditRole(role: InitialRole, event: Event): void {
    if (this.isOwnerRole(role)) return;
    event.preventDefault();
    event.stopPropagation();
    this.roleEditor.set({ id: role.id, readOnly: false });
  }

  openRoleDetails(role: InitialRole): void {
    this.roleEditor.set({ id: role.id, readOnly: true });
  }

  closeRoleEditor(): void {
    this.roleEditor.set(null);
  }

  openDeleteConfirm(role: InitialRole): void {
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
        if (!confirmed) return;
        this.templateStore.deleteRole(role.id);
        this.toastService.success('Role template deleted successfully');
      })
      .catch(() => {});
  }
}
