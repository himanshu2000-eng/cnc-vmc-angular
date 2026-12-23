import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../core/services/toast.service';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import { CncJob, CncJobDetail, CncMachine, CncMe, CncOperator, JobPriority, JobStatus } from '../../cnc-shopfloor.model';
import { CncShopfloorService } from '../../cnc-shopfloor.service';

@Component({
  selector: 'app-cnc-jobs',
  templateUrl: './cnc-jobs.component.html',
  styleUrl: './cnc-jobs.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CncJobsComponent implements OnInit {
  private readonly api = inject(CncShopfloorService);
  private readonly topbar = inject(TopbarService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly me = signal<CncMe | null>(null);
  readonly jobs = signal<CncJob[]>([]);
  readonly machines = signal<CncMachine[]>([]);
  readonly operators = signal<CncOperator[]>([]);
  readonly statusFilter = signal<JobStatus | ''>('');
  readonly priorityFilter = signal<JobPriority | ''>('');
  readonly search = signal('');

  // Create/Edit job modal
  readonly showFormModal = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly formTitle = signal('');
  readonly formJobCode = signal('');
  readonly formPartNumber = signal('');
  readonly formDescription = signal('');
  readonly formDefaultMachineId = signal<number | null>(null);
  readonly formTargetPieces = signal(100);
  readonly formExpectedHours = signal(8);
  readonly formPriority = signal<JobPriority>('medium');
  readonly formStatus = signal<JobStatus>('pending');
  readonly formDueDate = signal('');
  readonly formUserIds = signal<Set<number>>(new Set());
  readonly saving = signal(false);

  // Detail modal
  readonly detailJob = signal<CncJobDetail | null>(null);

  // Start work modal (operator or manager from web)
  readonly startJobTarget = signal<CncJob | null>(null);
  readonly startMachineId = signal<number | null>(null);
  readonly starting = signal(false);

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
        this.api.listMachines({ includeInactive: false }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (mRes) => this.machines.set(mRes.data),
        });
        if (res.data.is_manager) {
          this.api.getOperators().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (opRes) => this.operators.set(opRes.data),
          });
        }
        this.loadJobs();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loading.set(false);
        this.toast.error(err?.error?.detail || 'Could not load job context.');
      },
    });
  }

  loadJobs(): void {
    this.loading.set(true);
    this.api.listJobs({
      status: this.statusFilter(),
      priority: this.priorityFilter(),
      search: this.search(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.jobs.set(res.data);
        this.loading.set(false);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loading.set(false);
        this.toast.error(err?.error?.detail || 'Failed to load jobs.');
      },
    });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.formTitle.set('');
    this.formJobCode.set('');
    this.formPartNumber.set('');
    this.formDescription.set('');
    this.formDefaultMachineId.set(null);
    this.formTargetPieces.set(100);
    this.formExpectedHours.set(8);
    this.formPriority.set('medium');
    this.formStatus.set('pending');
    this.formDueDate.set('');
    this.formUserIds.set(new Set());
    this.showFormModal.set(true);
  }

  openEdit(job: CncJob): void {
    this.editingId.set(job.id);
    this.formTitle.set(job.title);
    this.formJobCode.set(job.job_code);
    this.formPartNumber.set(job.part_number || '');
    this.formDescription.set(job.description || '');
    this.formDefaultMachineId.set(job.default_machine_id);
    this.formTargetPieces.set(job.target_pieces);
    this.formExpectedHours.set(job.expected_hours);
    this.formPriority.set(job.priority);
    this.formStatus.set(job.status);
    this.formDueDate.set(job.due_date || '');
    this.formUserIds.set(new Set(job.assigned_users.map((u) => u.id)));
    this.showFormModal.set(true);
  }

  closeFormModal(): void {
    this.showFormModal.set(false);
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

  saveJob(): void {
    const targetPieces = Number(this.formTargetPieces());
    const expectedHours = Number(this.formExpectedHours());
    if (!this.formTitle().trim()) {
      this.toast.error('Job title is required.');
      return;
    }
    if (!Number.isFinite(targetPieces) || targetPieces <= 0) {
      this.toast.error('Enter target pieces greater than 0.');
      return;
    }
    if (!Number.isFinite(expectedHours) || expectedHours <= 0) {
      this.toast.error('Enter expected completion hours greater than 0.');
      return;
    }

    this.saving.set(true);
    const basePayload = {
      title: this.formTitle().trim(),
      job_code: this.formJobCode().trim() || null,
      part_number: this.formPartNumber().trim() || null,
      description: this.formDescription().trim() || null,
      default_machine_id: this.formDefaultMachineId() ? Number(this.formDefaultMachineId()) : null,
      target_pieces: Math.round(targetPieces),
      expected_hours: expectedHours,
      priority: this.formPriority(),
      due_date: this.formDueDate() || null,
      assigned_user_ids: Array.from(this.formUserIds()),
    };

    const editId = this.editingId();
    const req$ = editId !== null
      ? this.api.updateJob(editId, { ...basePayload, status: this.formStatus() })
      : this.api.createJob(basePayload);

    req$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        this.showFormModal.set(false);
        this.toast.success(editId !== null ? 'Job updated.' : 'Job created.');
        this.loadJobs();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.saving.set(false);
        this.toast.error(err?.error?.detail || 'Failed to save job.');
      },
    });
  }

  deleteJob(job: CncJob): void {
    if (!confirm(`Delete job ${job.job_code} (${job.title})?`)) return;
    this.api.deleteJob(job.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.success('Job deleted.');
        this.loadJobs();
      },
      error: (err: { error?: { detail?: string } }) => {
        this.toast.error(err?.error?.detail || 'Could not delete job.');
      },
    });
  }

  openDetail(job: CncJob): void {
    this.api.getJobDetail(job.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => this.detailJob.set(res.data),
      error: (err: { error?: { detail?: string } }) => {
        this.toast.error(err?.error?.detail || 'Failed to load job details.');
      },
    });
  }

  closeDetail(): void {
    this.detailJob.set(null);
  }

  openStartModal(job: CncJob): void {
    this.startJobTarget.set(job);
    const defaultId = job.default_machine_id;
    const assignedIds = new Set(this.machines().map((m) => m.id));
    if (defaultId && assignedIds.has(defaultId)) {
      this.startMachineId.set(defaultId);
    } else {
      this.startMachineId.set(this.machines()[0]?.id ?? null);
    }
  }

  closeStartModal(): void {
    this.startJobTarget.set(null);
  }

  confirmStart(): void {
    const job = this.startJobTarget();
    const machineId = this.startMachineId();
    if (!job || !machineId || this.starting()) return;
    this.starting.set(true);
    this.api.startSession({ job_id: job.id, machine_id: Number(machineId), source: 'web' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.starting.set(false);
          this.startJobTarget.set(null);
          this.toast.success(`Started ${job.job_code}.`);
          this.reload();
        },
        error: (err: { error?: { detail?: string } }) => {
          this.starting.set(false);
          this.toast.error(err?.error?.detail || 'Could not start work session.');
        },
      });
  }

  formatDuration(seconds: number): string {
    return this.api.formatDuration(seconds);
  }

  formatStatus(status: JobStatus): string {
    return status.replace('_', ' ');
  }

  getHoursPercent(job: CncJob): number {
    if (job.expected_hours <= 0) return 0;
    return Math.min(100, Math.round((job.actual_hours / job.expected_hours) * 100));
  }
}

