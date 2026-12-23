import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import { CncDashboardData, CncJobBreak, CncMachine, CncMe, CncWorkSession, DEFAULT_BREAK_REASONS, MachineType } from '../../cnc-shopfloor.model';
import { CncShopfloorService } from '../../cnc-shopfloor.service';

@Component({
  selector: 'app-cnc-dashboard',
  templateUrl: './cnc-dashboard.component.html',
  styleUrl: './cnc-dashboard.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CncDashboardComponent implements OnInit, OnDestroy {
  private readonly api = inject(CncShopfloorService);
  private readonly topbar = inject(TopbarService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly me = signal<CncMe | null>(null);
  readonly dashboard = signal<CncDashboardData | null>(null);
  readonly machineFilter = signal<MachineType | ''>('');
  readonly nowMs = signal(Date.now());
  readonly stopTarget = signal<CncWorkSession | null>(null);
  readonly stopPieces = signal(0);
  readonly stopReason = signal('');
  readonly stopNotes = signal('');
  readonly stopMarkCompleted = signal(false);
  readonly isStopping = signal(false);

  readonly breakReasons = computed(() => this.dashboard()?.break_reasons ?? DEFAULT_BREAK_REASONS);

  readonly liveState = this.api.connectionState;
  readonly isManager = computed(() => this.me()?.is_manager ?? false);

  hasPerm(key: string): boolean {
    const profile = this.me();
    if (!profile) return false;
    if (profile.is_admin) return true;
    return profile.effective_permissions?.includes(key) ?? false;
  }

  canStopSession(session: CncWorkSession): boolean {
    const profile = this.me();
    if (!profile) return false;
    if (session.user_id === profile.user_id) {
      return this.hasPerm('cnc.session.stop_own') || this.hasPerm('cnc.session.force_stop');
    }
    return this.hasPerm('cnc.session.force_stop');
  }

  readonly outputPercent = computed(() => {
    const k = this.dashboard()?.kpis;
    if (!k || k.target_pieces <= 0) return 0;
    return Math.min(100, Math.round((k.completed_pieces / k.target_pieces) * 100));
  });

  readonly hoursPercent = computed(() => {
    const k = this.dashboard()?.kpis;
    if (!k || k.expected_hours <= 0) return 0;
    return Math.min(100, Math.round((k.actual_hours / k.expected_hours) * 100));
  });

  ngOnInit(): void {
    this.api.retainLiveSocket();
    this.reloadAll();

    // Tick every second so active timers update live without server chatter.
    interval(1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.nowMs.set(Date.now()));

    // Fallback poll every 12 seconds when WebSocket is not connected.
    interval(12000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.liveState() !== 'connected') {
          this.loadDashboard(false);
        }
      });

    // Real-time refresh whenever mobile or web clients start/stop/edit work.
    this.api.events$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event.type !== 'connected') {
          this.loadDashboard(false);
        }
      });

    // Reload whenever admin switches industry in the top bar.
    this.topbar.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reloadAll());
  }

  ngOnDestroy(): void {
    this.api.releaseLiveSocket();
  }

  reloadAll(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getMe().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.me.set(res.data);
        this.loadDashboard(true);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loading.set(false);
        this.error.set(err?.error?.detail || 'Select an industry with an active subscription to view the live floor.');
      },
    });
  }

  loadDashboard(showSpinner = true): void {
    if (showSpinner) this.loading.set(true);
    this.api.getDashboard(this.machineFilter()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.dashboard.set(res.data);
        this.error.set('');
        this.loading.set(false);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loading.set(false);
        this.error.set(err?.error?.detail || 'Failed to load dashboard.');
      },
    });
  }

  setFilter(type: MachineType | ''): void {
    this.machineFilter.set(type);
    this.loadDashboard(true);
  }

  formatElapsed(session: CncWorkSession): string {
    return this.api.formatDuration(this.api.computeLiveElapsed(session, this.nowMs()));
  }

  formatBreakElapsed(item: CncJobBreak): string {
    return this.api.formatDuration(this.api.computeLiveBreakElapsed(item, this.nowMs()));
  }

  formatTotalSeconds(seconds: number): string {
    return this.api.formatDuration(seconds);
  }

  setStopMarkCompleted(checked: boolean): void {
    this.stopMarkCompleted.set(checked);
    if (checked) {
      this.stopReason.set('Job Completed');
    } else if (this.stopReason() === 'Job Completed') {
      this.stopReason.set('Tea Break');
    }
  }

  getPiecePercent(session: CncWorkSession): number {
    if (session.target_pieces <= 0) return 0;
    return Math.min(100, Math.round((session.job_completed_pieces / session.target_pieces) * 100));
  }

  getSessionHoursPercent(session: CncWorkSession): number {
    if (session.expected_hours <= 0) return 0;
    const hrs = this.api.computeLiveElapsed(session, this.nowMs()) / 3600;
    return Math.min(100, Math.round((hrs / session.expected_hours) * 100));
  }

  isSessionOverBudget(session: CncWorkSession): boolean {
    return this.api.computeLiveElapsed(session, this.nowMs()) > session.expected_hours * 3600;
  }

  getInitials(name: string): string {
    return this.api.getInitials(name);
  }

  trackMachine(_: number, machine: CncMachine): number {
    return machine.id;
  }

  openStopModal(session: CncWorkSession): void {
    this.stopTarget.set(session);
    this.stopPieces.set(0);
    this.stopReason.set('Tea Break');
    this.stopNotes.set('');
    this.stopMarkCompleted.set(false);
  }

  closeStopModal(): void {
    this.stopTarget.set(null);
  }

  confirmStop(): void {
    const target = this.stopTarget();
    if (!target || this.isStopping()) return;
    if (!this.stopMarkCompleted() && !this.stopReason().trim()) {
      this.toast.error('Please select a break/stop reason.');
      return;
    }
    this.isStopping.set(true);
    this.api.stopSession({
      session_id: target.id,
      pieces_completed: Math.max(0, Number(this.stopPieces()) || 0),
      mark_job_completed: this.stopMarkCompleted(),
      stop_reason: this.stopReason().trim() || 'Job Completed',
      notes: this.stopNotes().trim() || null,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isStopping.set(false);
        this.stopTarget.set(null);
        this.toast.success('Work session stopped.');
        this.loadDashboard(false);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.isStopping.set(false);
        this.toast.error(err?.error?.detail || 'Could not stop session.');
      },
    });
  }
}

