import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { ToastService } from '../../../../../../core/services/toast.service';
import { ClientUserRoleModuleGroup } from '../../../../../../modules/client-roles/client-roles.model';
import { InitialRole, applyRolePermissionFlags } from '../../../initial-data-template.model';
import { InitialDataTemplateService } from '../../../initial-data-template.service';
import { InitialDataTemplateStore } from '../../../initial-data-template.store';

interface FlatPermissionItem {
  key: string;
  name: string;
  module_name: string;
}

@Component({
  selector: 'app-add-edit-initial-role',
  templateUrl: './add-edit-initial-role.component.html',
  styleUrls: [
    '../../../../../../modules/master-data/pages/data-template/tabs/roles-tab/add-edit-role-modal/add-edit-role-modal.component.scss',
  ],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInitialRoleComponent implements OnInit {
  private readonly templateService = inject(InitialDataTemplateService);
  private readonly templateStore = inject(InitialDataTemplateStore);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject(ElementRef);
  private highlightTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

  @Input() recordId: number | null = null;
  @Input() readOnly = false;
  @Output() closed = new EventEmitter<boolean>();

  readonly roleId = signal<number | null>(null);
  readonly isReadOnly = signal(false);
  readonly roleName = signal('');
  readonly isNameTouched = signal(false);
  readonly isSubmitting = signal(false);
  readonly isLoading = signal(false);
  readonly groups = signal<ClientUserRoleModuleGroup[]>([]);
  readonly searchQuery = signal('');
  readonly isSuggestionsOpen = signal(false);
  readonly selectedSuggestionIndex = signal(-1);
  readonly highlightedPermissionKey = signal<string | null>(null);

  get isEditMode(): boolean {
    return this.roleId() !== null;
  }

  readonly isNameInvalid = computed(() => this.isNameTouched() && !this.roleName().trim());
  readonly leftColumnGroups = computed(() => this.splitColumns().left);
  readonly rightColumnGroups = computed(() => this.splitColumns().right);
  readonly isAllPermissionsSelected = computed(
    () =>
      this.groups().length > 0 &&
      this.groups().every((group) => group.permissions.every((permission) => permission.is_enabled)),
  );
  readonly filteredPermissionSuggestions = computed<FlatPermissionItem[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return [];

    return this.groups()
      .flatMap((group) =>
        group.permissions.map((permission) => ({
          key: permission.key,
          name: permission.name,
          module_name: group.module_name,
        })),
      )
      .filter(
        (permission) =>
          permission.name.toLowerCase().includes(query) ||
          permission.module_name.toLowerCase().includes(query) ||
          permission.key.toLowerCase().includes(query),
      );
  });

  private readonly splitColumns = computed(() => {
    const groups = this.groups();
    const left = groups.filter((group) => Number(group.column) === 1);
    const right = groups.filter((group) => Number(group.column) === 2);
    if (left.length || right.length) return { left, right };

    return {
      left: groups.filter((_, index) => index % 2 === 0),
      right: groups.filter((_, index) => index % 2 === 1),
    };
  });

  ngOnInit(): void {
    this.isReadOnly.set(this.readOnly);
    this.roleId.set(this.recordId && this.recordId > 0 ? this.recordId : null);
    this.loadForm();
  }

  onRoleNameInput(event: Event): void {
    this.roleName.set((event.target as HTMLInputElement).value);
  }

  onRoleNameBlur(): void {
    this.isNameTouched.set(true);
  }

  onTogglePermission(moduleName: string, permissionKey: string, event: Event): void {
    if (this.isReadOnly()) return;
    const isChecked = (event.target as HTMLInputElement).checked;
    this.groups.update((currentGroups) =>
      currentGroups.map((group) =>
        group.module_name !== moduleName
          ? group
          : {
              ...group,
              permissions: group.permissions.map((permission) =>
                permission.key === permissionKey ? { ...permission, is_enabled: isChecked } : permission,
              ),
            },
      ),
    );
  }

  onToggleSelectAll(event: Event): void {
    if (this.isReadOnly()) return;
    const isChecked = (event.target as HTMLInputElement).checked;
    this.groups.update((currentGroups) =>
      currentGroups.map((group) => ({
        ...group,
        permissions: group.permissions.map((permission) => ({ ...permission, is_enabled: isChecked })),
      })),
    );
  }

  onSearchInput(event: Event): void {
    const searchInputValue = (event.target as HTMLInputElement).value;
    this.searchQuery.set(searchInputValue);
    this.selectedSuggestionIndex.set(-1);
    this.isSuggestionsOpen.set(searchInputValue.trim().length > 0);
  }

  onSearchFocus(): void {
    if (this.searchQuery().trim()) this.isSuggestionsOpen.set(true);
  }

  onClearSearch(): void {
    this.searchQuery.set('');
    this.isSuggestionsOpen.set(false);
    this.selectedSuggestionIndex.set(-1);
  }

  onSearchKeyDown(event: KeyboardEvent): void {
    const suggestions = this.filteredPermissionSuggestions();
    if (!suggestions.length) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = (this.selectedSuggestionIndex() + step + suggestions.length) % suggestions.length;
      this.selectedSuggestionIndex.set(nextIndex);
      this.isSuggestionsOpen.set(true);
      this.scrollActiveSuggestionIntoView(nextIndex);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const selectedItem = suggestions[this.selectedSuggestionIndex()] || suggestions[0];
      if (selectedItem) this.onSelectSuggestion(selectedItem);
      return;
    }

    if (event.key === 'Escape') this.isSuggestionsOpen.set(false);
  }

  onSelectSuggestion(item: FlatPermissionItem): void {
    this.isSuggestionsOpen.set(false);
    this.searchQuery.set(item.name);
    this.selectedSuggestionIndex.set(-1);
    this.scrollToAndHighlightPermission(item.key);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.isSuggestionsOpen()) this.isSuggestionsOpen.set(false);
  }

  navigateBackToRoles(): void {
    this.closed.emit(false);
  }

  submit(): void {
    if (this.isReadOnly()) return;
    this.isNameTouched.set(true);
    if (!this.roleName().trim()) {
      this.toastService.error('Role name is required');
      return;
    }
    if (this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.templateStore.saveRole(this.roleId(), this.roleName(), this.groups());
    this.isSubmitting.set(false);
    this.toastService.success(this.isEditMode ? 'Role template updated successfully' : 'Role template created successfully');
    this.closed.emit(true);
  }

  private loadForm(): void {
    const role = this.roleId() === null ? null : this.templateStore.getRole(this.roleId() as number);
    if (role?.name) this.roleName.set(String(role.name));
    this.isLoading.set(true);

    this.templateService
      .getRolePermissionForm()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          const accessRights = Array.isArray(response?.access_rights) ? response.access_rights : [];
          if (response?.status === false || accessRights.length === 0) {
            if (response?.status === false) {
              this.toastService.error(response.message || 'Failed to load role permissions');
            }
            this.groups.set(this.groupsFromRole(role));
            return;
          }
          this.groups.set(applyRolePermissionFlags(accessRights, role));
        },
        error: (error) => {
          this.isLoading.set(false);
          this.groups.set(this.groupsFromRole(role));
          this.toastService.error(error?.error?.message || 'Failed to load permissions form');
        },
      });
  }

  private groupsFromRole(role: InitialRole | null): ClientUserRoleModuleGroup[] {
    if (!role) return [];
    const permissions = Object.entries(role)
      .filter(([key, value]) => key !== 'id' && key !== 'name' && key !== 'is_template' && (typeof value === 'boolean' || value === null))
      .map(([key, value]) => ({
        key,
        name: key.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()),
        is_enabled: value === true,
      }));
    if (!permissions.length) return [];
    return [{ module_name: 'Permissions', column: 1, permissions }];
  }

  private scrollActiveSuggestionIntoView(suggestionIndex: number): void {
    setTimeout(() => {
      const suggestionItems = this.elementRef.nativeElement.querySelectorAll('.suggestion-item');
      suggestionItems[suggestionIndex]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 0);
  }

  private scrollToAndHighlightPermission(permissionKey: string): void {
    this.highlightedPermissionKey.set(permissionKey);
    if (this.highlightTimeoutTimer) clearTimeout(this.highlightTimeoutTimer);

    setTimeout(() => {
      const targetRow = this.elementRef.nativeElement.querySelector(`[data-permission-key="${permissionKey}"]`);
      targetRow?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);

    this.highlightTimeoutTimer = setTimeout(() => {
      if (this.highlightedPermissionKey() === permissionKey) this.highlightedPermissionKey.set(null);
    }, 3000);
  }
}
