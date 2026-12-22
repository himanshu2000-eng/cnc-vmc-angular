import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { AuditLogService } from '../../../core/services/audit-log.service';
import { AuditHistoryModalComponent } from '../audit-history-modal/audit-history-modal.component';

@Component({
  selector: 'app-history-button',
  templateUrl: './history-button.component.html',
  styleUrl: './history-button.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryButtonComponent {
  private readonly modalService = inject(NgbModal);
  private readonly router = inject(Router);
  private readonly auditLogService = inject(AuditLogService);

  @Input() entityTypes?: string[];
  @Input() recordId?: number | null;
  @Input() parentEntityType?: string | null;
  @Input() parentRecordId?: number | null;
  @Input() shiftId?: number | null;
  @Input() includeChildren?: boolean;
  @Input() subtype?: string | null;
  @Input() title?: string;
  @Input() label = 'History';
  @Input() compact = false;
  @Input() fuelStationId?: number | null;

  openHistory(event?: Event): void {
    event?.stopPropagation();
    const resolved = this.auditLogService.resolveFromUrl(this.router.url);
    const ref = this.modalService.open(AuditHistoryModalComponent, {
      size: 'lg',
      centered: true,
      scrollable: false,
      windowClass: 'audit-history-modal-window',
    });
    ref.componentInstance.title = this.title?.trim() || resolved.title;
    ref.componentInstance.entityTypes =
      this.entityTypes && this.entityTypes.length > 0 ? this.entityTypes : resolved.entityTypes;
    ref.componentInstance.recordId =
      this.recordId !== undefined ? this.recordId : resolved.recordId ?? null;
    ref.componentInstance.parentEntityType =
      this.parentEntityType !== undefined ? this.parentEntityType : resolved.parentEntityType ?? null;
    ref.componentInstance.parentRecordId =
      this.parentRecordId !== undefined ? this.parentRecordId : resolved.parentRecordId ?? null;
    ref.componentInstance.shiftId =
      this.shiftId !== undefined ? this.shiftId : resolved.shiftId ?? null;
    ref.componentInstance.includeChildren =
      this.includeChildren !== undefined ? this.includeChildren : resolved.includeChildren ?? true;
    ref.componentInstance.subtype =
      this.subtype !== undefined ? this.subtype : resolved.subtype ?? null;
    ref.componentInstance.initialPanelType = resolved.panelHint;
    ref.componentInstance.fuelStationId = this.fuelStationId ?? null;
  }
}
