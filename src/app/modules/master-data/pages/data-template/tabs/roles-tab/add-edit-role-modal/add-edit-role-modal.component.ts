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
import { ToastService } from '../../../../../../../core/services/toast.service';
import { CommonHelperService } from '../../../../../../../shared/services/common-helper.service';
import {
  ClientUserRoleModuleGroup,
  CreateClientUserRoleRequest,
  UpdateClientUserRoleRequest,
} from '../../../../../../client-roles/client-roles.model';
import { DataTemplateRolesService } from '../roles-tab.service';

interface FlatPermissionItem {
  key: string;
  name: string;
  module_name: string;
}

@Component({
  selector: 'app-add-edit-template-role-modal',
  templateUrl: './add-edit-role-modal.component.html',
  styleUrls: ['./add-edit-role-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditTemplateRoleModalComponent implements OnInit {
  private readonly rolesService = inject(DataTemplateRolesService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject(ElementRef);
  private readonly commonHelper = inject(CommonHelperService);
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

  originalData: { name: string; permissions: Record<string, boolean> } = { name: '', permissions: {} };

  get isEditMode(): boolean {
    return this.roleId() !== null;
  }

  readonly isNameInvalid = computed(() => this.isNameTouched() && !this.roleName().trim());
  readonly leftColumnGroups = computed(() => this.splitColumns().left);
  readonly rightColumnGroups = computed(() => this.splitColumns().right);
  readonly isAllPermissionsSelected = computed(
    () =>
      this.groups().length > 0 &&
      this.groups().every((group) => group.permissions.every((perm) => perm.is_enabled)),
  );
  readonly filteredPermissionSuggestions = computed<FlatPermissionItem[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return [];

    return this.groups()
      .flatMap((group) =>
        group.permissions.map((perm) => ({
          key: perm.key,
          name: perm.name,
          module_name: group.module_name,
        })),
      )
      .filter(
        (perm) =>
          perm.name.toLowerCase().includes(query) ||
          perm.module_name.toLowerCase().includes(query) ||
          perm.key.toLowerCase().includes(query),
      );
  });

  private readonly splitColumns = computed(() => {
    const groups = this.groups();
    const left = groups.filter((group) => Number(group.column) === 1);
    const right = groups.filter((group) => Number(group.column) === 2);
    if (left.length || right.length) {
      return { left, right };
    }

    return {
      left: groups.filter((_, index) => index % 2 === 0),
      right: groups.filter((_, index) => index % 2 === 1),
    };
  });

  ngOnInit(): void {
    this.isReadOnly.set(this.readOnly);
    this.roleId.set(this.commonHelper.getRecordId(this.recordId));
    this.roleName.set('');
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
              permissions: group.permissions.map((perm) =>
                perm.key === permissionKey ? { ...perm, is_enabled: isChecked } : perm,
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
        permissions: group.permissions.map((perm) => ({ ...perm, is_enabled: isChecked })),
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
    if (this.isEditMode) {
      const roleId = this.commonHelper.getRecordId(this.roleId());
      if (roleId === null) {
        this.isSubmitting.set(false);
        this.toastService.error('Role ID not found');
        return;
      }

      const updatePayload: UpdateClientUserRoleRequest = {
        id: roleId,
      };

      const roleNameTrimmed = this.roleName().trim();
      if (roleNameTrimmed !== (this.originalData?.name ?? '')) {
        updatePayload.name = roleNameTrimmed;
      }

      for (const group of this.groups()) {
        for (const perm of group.permissions) {
          const key = perm.key?.trim();
          if (!key) continue;
          const currentVal = Boolean(perm.is_enabled);
          const origVal = Boolean(this.originalData?.permissions?.[key]);
          if (currentVal !== origVal) {
            updatePayload[key] = currentVal;
          }
        }
      }

      const modifiedKeys = Object.keys(updatePayload).filter((k) => k !== 'id');
      if (modifiedKeys.length === 0) {
        this.isSubmitting.set(false);
        this.toastService.info('No changes detected');
        this.closed.emit(false);
        return;
      }

      this.rolesService
        .updateClientUserRole(updatePayload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            if (res.status) {
              this.toastService.success(res.message || 'Role template updated successfully');
              this.closed.emit(true);
            } else {
              this.toastService.error(res.message || 'Failed to update role template');
            }
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.toastService.error(err?.error?.message || 'Failed to update role template');
          },
        });
    } else {
      const createPayload: CreateClientUserRoleRequest = {
        name: this.roleName().trim(),
      };
      for (const group of this.groups()) {
        for (const perm of group.permissions) {
          const key = perm.key?.trim();
          if (!key) continue;
          createPayload[key] = Boolean(perm.is_enabled);
        }
      }

      this.rolesService
        .createClientUserRole(createPayload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.isSubmitting.set(false);
            if (res.status) {
              this.toastService.success(res.message || 'Role template created successfully');
              this.closed.emit(true);
            } else {
              this.toastService.error(res.message || 'Failed to create role template');
            }
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.toastService.error(err?.error?.message || 'Failed to create role template');
          },
        });
    }
  }

  private loadForm(): void {
    this.isLoading.set(true);
    this.rolesService
      .getClientUserRoleForm({ id: this.roleId() })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (res?.status === false) {
            this.toastService.error(res.message?.trim() || 'Failed to load role permissions');
            return;
          }
          const name = res?.role_name?.trim() || '';
          if (name && !this.roleName()) {
            this.roleName.set(name);
          }
          const rights = Array.isArray(res?.access_rights) ? res.access_rights : [];
          this.groups.set(rights);

          const permMap: Record<string, boolean> = {};
          for (const group of rights) {
            for (const perm of group.permissions) {
              const key = perm.key?.trim();
              if (key) {
                permMap[key] = Boolean(perm.is_enabled);
              }
            }
          }
          this.originalData = {
            name,
            permissions: permMap,
          };
        },
        error: (err) => {
          this.isLoading.set(false);
          this.toastService.error(err?.error?.message || 'Failed to load permissions form');
        },
      });
  }

  private scrollActiveSuggestionIntoView(suggestionIndex: number): void {
    setTimeout(() => {
      const suggestionItems = this.elementRef.nativeElement.querySelectorAll('.suggestion-item');
      suggestionItems[suggestionIndex]?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    }, 0);
  }

  private scrollToAndHighlightPermission(permissionKey: string): void {
    this.highlightedPermissionKey.set(permissionKey);
    if (this.highlightTimeoutTimer) clearTimeout(this.highlightTimeoutTimer);

    setTimeout(() => {
      const targetRow = this.elementRef.nativeElement.querySelector(
        `[data-permission-key="${permissionKey}"]`,
      );
      targetRow?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);

    this.highlightTimeoutTimer = setTimeout(() => {
      if (this.highlightedPermissionKey() === permissionKey) {
        this.highlightedPermissionKey.set(null);
      }
    }, 3000);
  }
}
