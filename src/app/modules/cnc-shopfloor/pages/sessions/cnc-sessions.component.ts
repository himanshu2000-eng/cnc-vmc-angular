import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { TopbarService } from '../../../../layout/components/topbar/topbar.service';
import { CncJobBreak, CncMachine, CncWorkSession, DEFAULT_BREAK_REASONS } from '../../cnc-shopfloor.model';
import { CncShopfloorService } from '../../cnc-shopfloor.service';

@Component({
  selector: 'app-cnc-sessions',
  templateUrl: './cnc-sessions.component.html',
  styleUrl: './cnc-sessions.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CncSessionsComponent implements OnInit, OnDestroy {
  private readonly api = inject(CncShopfloorService);
  private readonly topbar = inject(TopbarService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly activeTab = signal<'sessions' | 'breaks'>('sessions');
  readonly sessions = signal<CncWorkSession[]>([]);
  readonly breaks = signal<CncJobBreak[]>([]);
  readonly machines = signal<CncMachine[]>([]);
  readonly statusFilter = signal<'running' | 'stopped' | ''>('');
  readonly breakStatusFilter = signal<'active' | 'ended' | ''>('');
  readonly breakReasonFilter = signal('');
  readonly machineIdFilter = signal<number | null>(null);
  readonly breakReasons = DEFAULT_BREAK_REASONS;
  readonly nowMs = signal(Date.now());

  ngOnInit(): void {
    this.api.retainLiveSocket();
    this.reload();

    interval(1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.nowMs.set(Date.now()));

    this.api.events$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((e) => {
        if (e.type === 'session_started' || e.type === 'session_stopped') {
          this.loadSessions(false);
          this.loadBreaks(false);
        }
      });

    this.topbar.industryChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reload());
  }

  ngOnDestroy(): void {
    this.api.releaseLiveSocket();
  }

  reload(): void {
    this.api.listMachines().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => this.machines.set(res.data),
    });
    this.loadSessions(this.activeTab() === 'sessions');
    this.loadBreaks(this.activeTab() === 'breaks');
  }

  switchTab(tab: 'sessions' | 'breaks'): void {
    this.activeTab.set(tab);
    if (tab === 'sessions') this.loadSessions(true);
    else this.loadBreaks(true);
  }

  loadBreaks(showSpinner = true): void {
    if (showSpinner) this.loading.set(true);
    this.api.listBreaks({
      status: this.breakStatusFilter(),
      machineId: this.machineIdFilter(),
      reason: this.breakReasonFilter(),
      limit: 100,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.breaks.set(res.data);
        this.loading.set(false);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loading.set(false);
        this.toast.error(err?.error?.detail || 'Failed to load breaks.');
      },
    });
  }

  formatBreakElapsed(item: CncJobBreak): string {
    return this.api.formatDuration(this.api.computeLiveBreakElapsed(item, this.nowMs()));
  }

  loadSessions(showSpinner = true): void {
    if (showSpinner) this.loading.set(true);
    this.api.listSessions({
      status: this.statusFilter(),
      machineId: this.machineIdFilter(),
      limit: 100,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.sessions.set(res.data);
        this.loading.set(false);
      },
      error: (err: { error?: { detail?: string } }) => {
        this.loading.set(false);
        this.toast.error(err?.error?.detail || 'Failed to load work logs.');
      },
    });
  }

  formatElapsed(session: CncWorkSession): string {
    return this.api.formatDuration(this.api.computeLiveElapsed(session, this.nowMs()));
  }
}

