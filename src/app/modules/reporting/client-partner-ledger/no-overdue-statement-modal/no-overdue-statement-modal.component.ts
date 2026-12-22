import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

/**
 * Informational popup shown when a partner has no overdue documents,
 * so the overdue statement download is skipped.
 */
@Component({
  selector: 'app-no-overdue-statement-modal',
  templateUrl: './no-overdue-statement-modal.component.html',
  styleUrls: ['./no-overdue-statement-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoOverdueStatementModalComponent {
  readonly activeModal = inject(NgbActiveModal);

  @Input() partnerName: string | null = null;

  onClose(): void {
    this.activeModal.dismiss();
  }
}
