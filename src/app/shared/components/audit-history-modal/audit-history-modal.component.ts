import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { AuditLogEntry, AuditLogService } from '../../../core/services/audit-log.service';
import { AuthService } from '../../../core/services/auth.service';
import { formatLocalDateTime } from '../../utils/date.util';

@Component({
  selector: 'app-audit-history-modal',
  templateUrl: './audit-history-modal.component.html',
  styleUrl: './audit-history-modal.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditHistoryModalComponent implements OnInit {
  private readonly activeModal = inject(NgbActiveModal);
  private readonly auditLogService = inject(AuditLogService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  @Input() title = 'Audit History';
  @Input() entityTypes: string[] = [];
  @Input() recordId: number | null = null;
  @Input() parentEntityType: string | null = null;
  @Input() parentRecordId: number | null = null;
  @Input() shiftId: number | null = null;
  @Input() includeChildren = true;
  @Input() subtype: string | null = null;
  @Input() initialPanelType: 'admin' | 'client' | 'all' | null = null;
  @Input() fuelStationId: number | null = null;

  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly logs = signal<AuditLogEntry[]>([]);
  readonly totalRecords = signal(0);
  readonly totalPages = signal(0);
  readonly currentPage = signal(1);
  readonly pageSize = 15;

  readonly actionFilter = signal<'ALL' | 'CREATE' | 'UPDATE' | 'DELETE'>('ALL');
  readonly panelFilter = signal<'all' | 'admin' | 'client'>('all');
  readonly searchQuery = signal('');

  readonly isAdmin = computed(
    () => (this.authService.currentUser()?.type ?? '').trim().toLowerCase() === 'admin',
  );
  readonly viewerPanel = computed<'admin' | 'client'>(() =>
    this.isAdmin() ? (this.initialPanelType === 'client' ? 'client' : 'admin') : 'client',
  );
  readonly activeStationName = computed(
    () => this.authService.currentUser()?.stationName?.trim() || '',
  );

  ngOnInit(): void {
    this.panelFilter.set('all');
    this.loadLogs(1);
  }

  loadLogs(page = this.currentPage()): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const viewer = this.viewerPanel();
    const activeFsId =
      viewer === 'client'
        ? (this.fuelStationId ?? this.authService.fuelStationId())
        : (this.fuelStationId ?? null);

    this.auditLogService
      .getAuditLogs({
        entityTypes: this.entityTypes,
        recordId: this.recordId,
        parentEntityType: this.parentEntityType,
        parentRecordId: this.parentRecordId,
        shiftId: this.shiftId,
        includeChildren: this.includeChildren,
        subtype: this.subtype,
        action: this.actionFilter(),
        panelType: this.panelFilter(),
        viewerPanel: viewer,
        fuelStationId: activeFsId,
        search: this.searchQuery(),
        page,
        limit: this.pageSize,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          if (!res?.status) {
            this.errorMessage.set(res?.message || 'Unable to load audit history.');
            this.logs.set([]);
            this.totalRecords.set(0);
            this.totalPages.set(0);
            return;
          }
          this.logs.set(Array.isArray(res.data) ? res.data : []);
          this.totalRecords.set(Number(res.total_records || 0));
          this.totalPages.set(Number(res.total_pages || 0));
          this.currentPage.set(Number(res.current_page || page));
        },
        error: () => {
          this.isLoading.set(false);
          this.errorMessage.set('Failed to fetch audit history.');
        },
      });
  }

  setActionFilter(action: 'ALL' | 'CREATE' | 'UPDATE' | 'DELETE'): void {
    if (this.actionFilter() === action) return;
    this.actionFilter.set(action);
    this.loadLogs(1);
  }

  setPanelFilter(panel: 'all' | 'admin' | 'client'): void {
    if (this.panelFilter() === panel) return;
    this.panelFilter.set(panel);
    this.loadLogs(1);
  }

  getEntryRoute(entry: AuditLogEntry): string | null {
    return this.auditLogService.resolveEntryRoute(entry, this.viewerPanel());
  }

  onEntryClick(entry: AuditLogEntry): void {
    const target = this.auditLogService.resolveEntryNavigation(entry, this.viewerPanel());
    if (!target) return;
    this.activeModal.dismiss();
    const targetTree = this.router.createUrlTree([target.url], { queryParams: target.queryParams });
    const serializedTarget = this.router.serializeUrl(targetTree);
    if (this.router.url !== serializedTarget || target.state) {
      void this.router.navigateByUrl(targetTree, { state: target.state });
    }
  }

  onSearchSubmit(): void {
    this.loadLogs(1);
  }

  clearSearch(): void {
    if (!this.searchQuery()) return;
    this.searchQuery.set('');
    this.loadLogs(1);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) return;
    this.loadLogs(page);
  }

  getInitials(name: string | null | undefined): string {
    const clean = (name || 'SY').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }

  formatTimestamp(iso: string | null | undefined): string {
    return formatLocalDateTime(iso, 'dd MMM yyyy, hh:mm a') || '-';
  }

  close(): void {
    this.activeModal.dismiss();
  }
}
