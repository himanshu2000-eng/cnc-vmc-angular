import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../core/services/toast.service';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import { CncMachine, CncMe, CncOperator, MachineType } from '../../cnc-shopfloor.model';
import { CncShopfloorService } from '../../cnc-shopfloor.service';

@Component({
  selector: 'app-cnc-machines',
  templateUrl: './cnc-machines.component.html',
  styleUrl: './cnc-machines.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CncMachinesComponent implements OnInit {
  private readonly api = inject(CncShopfloorService);
  private readonly topbar = inject(TopbarService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly me = signal<CncMe | null>(null);
  readonly machines = signal<CncMachine[]>([]);
  readonly operators = signal<CncOperator[]>([]);
  readonly typeFilter = signal<MachineType | ''>('');
  readonly search = signal('');

  readonly showModal = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly formCode = signal('');
  readonly formName = signal('');
  readonly formType = signal<MachineType>('CNC');
  readonly formManufacturer = signal('');
  readonly formModel = signal('');
  readonly formNotes = signal('');
  readonly formActive = signal(true);
  readonly formUserIds = signal<Set<number>>(new Set());
  readonly saving = signal(false);

  readonly isManager = computed(() => this.me()?.is_manager ?? false);

  hasPerm(key: string): boolean {
    const profile = this.me();
    if (!profile) return false;
    if (profile.is_admin) return true;
    return profile.effective_permissions?.includes(key) ?? false;
  }

  ngOnInit(): void {
    this.reload();
    this.topbar.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reload());
  }

  reload(): void {
    this.loading.set(true);
    this.api.getMe().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.me.set(res.data);
        if (res.data.is_manager) {
          this.api.getOperators().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (opRes) => this.operators.set(opRes.data),
          });
        }
        this.loadMachines();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loading.set(false);
        this.toast.error(err?.error?.detail || 'Could not load shop-floor context.');
      },
    });
  }

  loadMachines(): void {
    this.loading.set(true);
    this.api.listMachines({ machineType: this.typeFilter(), search: this.search() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.machines.set(res.data);
          this.loading.set(false);
        },
        error: (err: { error?: { detail?: string } }) => {
          this.loading.set(false);
          this.toast.error(err?.error?.detail || 'Failed to load machines.');
        },
      });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.formCode.set('');
    this.formName.set('');
    this.formType.set('CNC');
    this.formManufacturer.set('');
    this.formModel.set('');
    this.formNotes.set('');
    this.formActive.set(true);
    this.formUserIds.set(new Set());
    this.showModal.set(true);
  }

  openEdit(machine: CncMachine): void {
    this.editingId.set(machine.id);
    this.formCode.set(machine.code);
    this.formName.set(machine.name);
    this.formType.set(machine.machine_type);
    this.formManufacturer.set(machine.manufacturer || '');
    this.formModel.set(machine.model_number || '');
    this.formNotes.set(machine.notes || '');
    this.formActive.set(machine.is_active);
    this.formUserIds.set(new Set(machine.assigned_users.map((u) => u.id)));
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  isUserSelected(userId: number): boolean {
    return this.formUserIds().has(userId);
  }

  toggleUser(userId: number, checked: boolean): void {
    const next = new Set(this.formUserIds());
    if (checked) next.add(userId);
    else next.delete(userId);
    this.formUserIds.set(next);
  }

  saveMachine(): void {
    if (!this.formCode().trim() || !this.formName().trim()) {
      this.toast.error('Machine code and name are required.');
      return;
    }
    this.saving.set(true);
    const payload = {
      code: this.formCode().trim().toUpperCase(),
      name: this.formName().trim(),
      machine_type: this.formType(),
      manufacturer: this.formManufacturer().trim() || null,
      model_number: this.formModel().trim() || null,
      notes: this.formNotes().trim() || null,
      is_active: this.formActive(),
      assigned_user_ids: Array.from(this.formUserIds()),
    };
    const editId = this.editingId();
    const req$ = editId !== null
      ? this.api.updateMachine(editId, payload)
      : this.api.createMachine(payload);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.showModal.set(false);
        this.toast.success(editId !== null ? 'Machine updated.' : 'Machine created.');
        this.loadMachines();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.saving.set(false);
        this.toast.error(err?.error?.detail || 'Failed to save machine.');
      },
    });
  }

  deleteMachine(machine: CncMachine): void {
    if (!confirm(`Delete machine ${machine.code} (${machine.name})?`)) return;
    this.api.deleteMachine(machine.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.success('Machine deleted.');
        this.loadMachines();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.toast.error(err?.error?.detail || 'Could not delete machine.');
      },
    });
  }
}

