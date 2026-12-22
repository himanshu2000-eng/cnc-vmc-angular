import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  ClientUserRoleModuleGroup,
  CreateClientUserRoleRequest,
  UpdateClientUserRoleRequest,
} from '../client-roles.model';
import { ClientRolesService } from '../client-roles.service';
import { CommonHelperService } from '../../../shared/services/common-helper.service';

interface FlatPermissionItem {
  key: string;
  name: string;
  module_name: string;
}

@Component({
  selector: 'app-add-edit-client-role',
  standalone: false,
  templateUrl: './add-edit-client-role.component.html',
  styleUrl: './add-edit-client-role.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditClientRoleComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly clientRolesService = inject(ClientRolesService);
  private readonly toastService = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elementRef = inject(ElementRef);
  private readonly commonHelper = inject(CommonHelperService);
  private highlightTimer: ReturnType<typeof setTimeout> | null = null;

  readonly canManageRoles = this.authService.canManageRoles;
  readonly roleId = signal<number | null>(null);
  readonly roleIds = signal<number[]>([]);
  readonly isReadOnly = signal(false);
  readonly roleName = signal('');
  readonly isNameTouched = signal(false);
  readonly isSaving = signal(false);
  readonly isLoading = signal(false);
  readonly permissionGroups = signal<ClientUserRoleModuleGroup[]>([]);
  readonly searchQuery = signal('');
  readonly isSuggestionsOpen = signal(false);
  readonly selectedSuggestionIndex = signal(-1);
  readonly highlightedPermissionKey = signal<string | null>(null);

  private originalRole: { name: string; permissions: Record<string, boolean> } = {
    name: '',
    permissions: {},
  };

  readonly isEditMode = computed(() => this.roleId() !== null);
  private readonly currentRoleIndex = computed(() => this.roleIds().indexOf(this.roleId() ?? 0));
  readonly isNameInvalid = computed(() => this.isNameTouched() && !this.roleName().trim());
  readonly leftColumnGroups = computed(() =>
    this.permissionGroups().filter((group) => Number(group.column) === 1),
  );
  readonly rightColumnGroups = computed(() =>
    this.permissionGroups().filter((group) => Number(group.column) === 2),
  );
  readonly isAllPermissionsSelected = computed(
    () =>
      this.permissionGroups().length > 0 &&
      this.permissionGroups().every((group) =>
        group.permissions.every((permission) => permission.is_enabled),
      ),
  );
  private readonly allPermissions = computed<FlatPermissionItem[]>(() =>
    this.permissionGroups().flatMap((group) =>
      group.permissions.map((permission) => ({
        key: permission.key,
        name: permission.name,
        module_name: group.module_name,
      })),
    ),
  );
  readonly filteredPermissionSuggestions = computed<FlatPermissionItem[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return [];

    return this.allPermissions().filter(
      (permission) =>
        permission.name.toLowerCase().includes(query) ||
        permission.module_name.toLowerCase().includes(query) ||
        permission.key.toLowerCase().includes(query),
    );
  });

  ngOnInit(): void {
    this.loadRoleIds();

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.isReadOnly.set(this.route.snapshot.url[0]?.path === 'details');
      const roleId = this.commonHelper.getRecordId(params.get('id'));
      this.roleId.set(roleId);
      this.roleName.set('');
      this.isNameTouched.set(false);
      this.searchQuery.set('');
      this.isSuggestionsOpen.set(false);
      this.loadRoleFormData(roleId);
    });
  }

  canNavigatePrevious(): boolean {
    return !this.isLoading() && this.currentRoleIndex() > 0;
  }

  canNavigateNext(): boolean {
    const index = this.currentRoleIndex();
    return !this.isLoading() && index >= 0 && index < this.roleIds().length - 1;
  }

  onPreviousRole(): void {
    const index = this.currentRoleIndex();
    if (index > 0) {
      this.navigateToRole(this.roleIds()[index - 1]);
    }
  }

  onNextRole(): void {
    const index = this.currentRoleIndex();
    if (index >= 0 && index < this.roleIds().length - 1) {
      this.navigateToRole(this.roleIds()[index + 1]);
    }
  }

  openEditRole(): void {
    const roleId = this.roleId();
    if (!roleId || this.isOwnerRole() || !this.canManageRoles()) return;
    void this.router.navigate(['/client-roles', 'edit', roleId], {
      state: { roleIds: this.roleIds() },
    });
  }

  isOwnerRole(): boolean {
    return this.roleName().trim().toLowerCase() === 'owner';
  }

  onRoleNameInput(event: Event): void {
    this.roleName.set((event.target as HTMLInputElement).value);
  }

  onRoleNameBlur(): void {
    this.isNameTouched.set(true);
  }

  onTogglePermission(moduleName: string, permissionKey: string, event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    this.permissionGroups.update((currentGroups) =>
      currentGroups.map((group) => {
        if (group.module_name !== moduleName) return group;

        return {
          ...group,
          permissions: group.permissions.map((permission) =>
            permission.key === permissionKey
              ? { ...permission, is_enabled: isChecked }
              : permission,
          ),
        };
      }),
    );
  }

  onToggleSelectAll(event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    this.permissionGroups.update((currentGroups) =>
      currentGroups.map((group) => ({
        ...group,
        permissions: group.permissions.map((permission) => ({
          ...permission,
          is_enabled: isChecked,
        })),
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
      const nextIndex =
        (this.selectedSuggestionIndex() + step + suggestions.length) % suggestions.length;
      this.selectedSuggestionIndex.set(nextIndex);
      this.isSuggestionsOpen.set(true);
      this.scrollActiveSuggestionIntoView(nextIndex);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      this.onSelectSuggestion(suggestions[this.selectedSuggestionIndex()] ?? suggestions[0]);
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
    this.isSuggestionsOpen.set(false);
  }

  navigateBackToRoles(): void {
    void this.router.navigate(['/client-roles']);
  }

  saveClientRole(): void {
    this.isNameTouched.set(true);

    const trimmedRoleName = this.roleName().trim();
    if (!trimmedRoleName) {
      this.toastService.error('Role name is required');
      return;
    }

    if (this.isSaving()) return;

    const roleId = this.roleId();
    if (roleId === null) {
      this.createClientRole(trimmedRoleName);
    } else {
      this.updateClientRole(roleId, trimmedRoleName);
    }
  }

  private updateClientRole(roleId: number, roleName: string): void {
    const updatePayload: UpdateClientUserRoleRequest = { id: roleId };

    if (roleName !== this.originalRole.name) {
      updatePayload.name = roleName;
    }

    for (const group of this.permissionGroups()) {
      for (const permission of group.permissions) {
        const key = permission.key?.trim();
        if (!key) continue;
        const isEnabledNow = Boolean(permission.is_enabled);
        const wasEnabledBefore = Boolean(this.originalRole.permissions[key]);
        if (isEnabledNow !== wasEnabledBefore) {
          updatePayload[key] = isEnabledNow;
        }
      }
    }

    const changedFields = Object.keys(updatePayload).filter((fieldName) => fieldName !== 'id');
    if (changedFields.length === 0) {
      this.toastService.info('No changes detected');
      void this.router.navigate(['/client-roles']);
      return;
    }

    this.isSaving.set(true);
    this.clientRolesService
      .updateClientUserRole(updatePayload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to update client role');
            return;
          }

          this.toastService.success(
            response.message?.trim() || 'Client user role updated successfully.',
          );
          void this.router.navigate(['/client-roles']);
        },
        error: (error: Error) => {
          this.isSaving.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to update client role');
        },
      });
  }

  private createClientRole(roleName: string): void {
    this.isSaving.set(true);
    this.clientRolesService
      .createClientUserRole(this.buildCreatePayload(roleName))
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to create client role');
            return;
          }

          this.toastService.success(
            response.message?.trim() || 'Client user role created successfully.',
          );
          void this.router.navigate(['/client-roles']);
        },
        error: (error: Error) => {
          this.isSaving.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to create client role');
        },
      });
  }

  private loadRoleFormData(roleId: number | null): void {
    this.isLoading.set(true);
    this.clientRolesService
      .getClientUserRoleForm({ id: roleId })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to load role permissions');
            return;
          }

          const name = response.role_name?.trim() || '';
          const accessRights = Array.isArray(response.access_rights) ? response.access_rights : [];
          this.roleName.set(name);
          this.permissionGroups.set(accessRights);

          const permissionMap: Record<string, boolean> = {};
          for (const group of accessRights) {
            for (const permission of group.permissions) {
              const key = permission.key?.trim();
              if (key) {
                permissionMap[key] = Boolean(permission.is_enabled);
              }
            }
          }
          this.originalRole = {
            name,
            permissions: permissionMap,
          };
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load role permissions');
        },
      });
  }

  private loadRoleIds(): void {
    const stateIds = (this.router.getCurrentNavigation()?.extras.state ?? history.state)?.roleIds;
    if (Array.isArray(stateIds) && stateIds.length > 0) {
      this.roleIds.set(stateIds);
    } else {
      this.clientRolesService
        .getClientUserRoleList({ page: 1 })
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            if (response.status !== false && Array.isArray(response.data)) {
              const ids = response.data
                .map((item) => this.commonHelper.getRecordId(item.id))
                .filter((id): id is number => id !== null);
              this.roleIds.set(ids);
            }
          },
        });
    }
  }

  private navigateToRole(roleId: number): void {
    void this.router.navigate(['/client-roles', this.isReadOnly() ? 'details' : 'edit', roleId], {
      state: { roleIds: this.roleIds() },
    });
  }

  private buildCreatePayload(roleName: string): CreateClientUserRoleRequest {
    const payload: CreateClientUserRoleRequest = { name: roleName };
    for (const group of this.permissionGroups()) {
      for (const permission of group.permissions) {
        const key = permission.key?.trim();
        if (!key) continue;
        payload[key] = Boolean(permission.is_enabled);
      }
    }
    return payload;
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
    if (this.highlightTimer) clearTimeout(this.highlightTimer);

    setTimeout(() => {
      const targetRow = this.elementRef.nativeElement.querySelector(
        `[data-permission-key="${permissionKey}"]`,
      );
      targetRow?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);

    this.highlightTimer = setTimeout(() => {
      if (this.highlightedPermissionKey() === permissionKey) {
        this.highlightedPermissionKey.set(null);
      }
    }, 3000);
  }
}
