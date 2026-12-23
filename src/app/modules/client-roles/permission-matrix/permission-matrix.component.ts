import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../core/services/toast.service';
import { TopbarService } from '../../../layout/components/topbar/topbar.service';
import {
  RbacAdminService,
  RbacAuditEntry,
  RbacPermissionItem,
  RbacRoleSummary,
} from '../rbac-admin.service';

interface PermissionGroup {
  module: string;
  label: string;
  isReserved: boolean;
  items: RbacPermissionItem[];
  allSelected: boolean;
  selectedCount: number;
}

@Component({
  selector: 'app-permission-matrix',
  templateUrl: './permission-matrix.component.html',
  styleUrl: './permission-matrix.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionMatrixComponent implements OnInit {
  private readonly rbacApi = inject(RbacAdminService);
  private readonly topbar = inject(TopbarService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loadingRoles = signal(true);
  readonly loadingMatrix = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');

  readonly roles = signal<RbacRoleSummary[]>([]);
  readonly selectedRoleId = signal<number | null>(null);
  readonly selectedRoleName = signal('');
  readonly permissions = signal<RbacPermissionItem[]>([]);
  readonly draftState = signal<Record<string, boolean>>({});
  readonly searchQuery = signal('');

  readonly showAudit = signal(false);
  readonly auditEntries = signal<RbacAuditEntry[]>([]);
  readonly loadingAudit = signal(false);

  readonly showNewRoleModal = signal(false);
  readonly newRoleName = signal('');
  readonly creatingRole = signal(false);

  readonly dirtyKeys = computed(() => {
    const draft = this.draftState();
    return this.permissions()
      .filter((p) => !p.is_reserved && draft[p.permission_key] !== undefined && draft[p.permission_key] !== p.is_allowed)
      .map((p) => p.permission_key);
  });

  readonly hasUnsavedChanges = computed(() => this.dirtyKeys().length > 0);

  readonly groups = computed<PermissionGroup[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const draft = this.draftState();
    const filtered = this.permissions().filter((p) => {
      if (!q) return true;
      return (
        p.permission_key.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.resource.toLowerCase().includes(q)
      );
    });

    const map = new Map<string, RbacPermissionItem[]>();
    for (const item of filtered) {
      const bucket = map.get(item.module) ?? [];
      bucket.push(item);
      map.set(item.module, bucket);
    }

    const result: PermissionGroup[] = [];
    for (const [module, items] of map.entries()) {
      const editable = items.filter((i) => !i.is_reserved);
      const selectedCount = editable.filter((i) => draft[i.permission_key] === true).length;
      result.push({
        module,
        label: module === 'cnc' ? 'CNC / VMC Shop Floor' : module === 'quality' ? 'Quality Management (Reserved)' : module.toUpperCase(),
        isReserved: items.every((i) => i.is_reserved),
        items,
        selectedCount,
        allSelected: editable.length > 0 && selectedCount === editable.length,
      });
    }
    return result;
  });

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  ngOnInit(): void {
    this.loadRoles();
    this.topbar.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadRoles());
  }

  loadRoles(selectId?: number): void {
    this.loadingRoles.set(true);
    this.error.set('');
    this.rbacApi.listRoles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.roles.set(res.data);
        this.loadingRoles.set(false);
        const preferred = selectId ?? this.selectedRoleId() ?? res.data[0]?.id ?? null;
        if (preferred !== null) {
          this.selectRole(preferred);
        }
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loadingRoles.set(false);
        this.error.set(err?.error?.detail || 'You do not have permission to manage role permissions.');
      },
    });
  }

  selectRole(roleId: number): void {
    if (this.hasUnsavedChanges() && !confirm('Discard unsaved permission changes?')) {
      return;
    }
    this.selectedRoleId.set(roleId);
    this.loadingMatrix.set(true);
    this.error.set('');
    this.rbacApi.getRolePermissions(roleId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.selectedRoleName.set(res.data.role.name);
        this.permissions.set(res.data.permissions);
        const nextDraft: Record<string, boolean> = {};
        for (const p of res.data.permissions) {
          nextDraft[p.permission_key] = p.is_allowed;
        }
        this.draftState.set(nextDraft);
        this.loadingMatrix.set(false);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loadingMatrix.set(false);
        this.error.set(err?.error?.detail || 'Failed to load role permission matrix.');
      },
    });
  }

  isChecked(key: string): boolean {
    return this.draftState()[key] === true;
  }

  togglePermission(item: RbacPermissionItem, checked: boolean): void {
    if (item.is_reserved) return;
    this.draftState.update((state) => ({ ...state, [item.permission_key]: checked }));
  }

  toggleGroupAll(group: PermissionGroup, checked: boolean): void {
    if (group.isReserved) return;
    this.draftState.update((state) => {
      const next = { ...state };
      for (const item of group.items) {
        if (!item.is_reserved) {
          next[item.permission_key] = checked;
        }
      }
      return next;
    });
  }

  resetDraft(): void {
    const next: Record<string, boolean> = {};
    for (const p of this.permissions()) {
      next[p.permission_key] = p.is_allowed;
    }
    this.draftState.set(next);
  }

  saveChanges(): void {
    const roleId = this.selectedRoleId();
    const keys = this.dirtyKeys();
    if (roleId === null || keys.length === 0 || this.saving()) return;

    const draft = this.draftState();
    const payload: Record<string, boolean> = {};
    for (const k of keys) {
      payload[k] = draft[k] === true;
    }

    this.saving.set(true);
    this.rbacApi.updateRolePermissions(roleId, payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.toast.success(res.message || 'Permissions saved.');
        this.permissions.update((list) =>
          list.map((item) =>
            payload[item.permission_key] !== undefined
              ? { ...item, is_allowed: payload[item.permission_key] }
              : item,
          ),
        );
        this.loadRoles(roleId);
        if (this.showAudit()) this.loadAuditLogs();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.saving.set(false);
        this.toast.error(err?.error?.detail || 'Failed to save permissions.');
      },
    });
  }

  toggleAudit(): void {
    const next = !this.showAudit();
    this.showAudit.set(next);
    if (next) this.loadAuditLogs();
  }

  loadAuditLogs(): void {
    this.loadingAudit.set(true);
    this.rbacApi.getAuditLogs(40).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.auditEntries.set(res.data);
        this.loadingAudit.set(false);
      },
      error: () => {
        this.loadingAudit.set(false);
        this.toast.error('Failed to load permission audit logs.');
      },
    });
  }

  createRole(): void {
    const name = this.newRoleName().trim();
    if (name.length < 2 || this.creatingRole()) return;
    this.creatingRole.set(true);
    this.rbacApi.createCustomRole(name, ['cnc.dashboard.view']).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.creatingRole.set(false);
        this.showNewRoleModal.set(false);
        this.newRoleName.set('');
        this.toast.success(`Role '${res.data.name}' created.`);
        this.loadRoles(res.data.id);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.creatingRole.set(false);
        this.toast.error(err?.error?.detail || 'Could not create role.');
      },
    });
  }
}

