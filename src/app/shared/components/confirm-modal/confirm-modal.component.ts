import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';

@Component({
  selector: 'app-confirm-modal',
  templateUrl: './confirm-modal.component.html',
  styleUrl: './confirm-modal.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmModalComponent {
  readonly activeModal = inject(NgbActiveModal);

  @Input() title = 'Delete Confirmation';
  /** Plain text only — never pass HTML. */
  @Input() message = 'Are you sure you want to delete this item? This action cannot be undone.';
  /** Optional highlighted entity name rendered after `message` (escaped by Angular). */
  @Input() entityName: string | null = null;
  /** Plain text after the entity name. Used when `entityName` is set. */
  @Input() messageSuffix = '. This action cannot be undone.';
  @Input() confirmLabel = 'Delete';
  @Input() cancelLabel = 'Cancel';
  @Input() variant: 'destructive' | 'primary' | 'success' | 'warning' = 'destructive';
  @Input() isLoading = false;
  @Input() iconName = 'trash-2';

  onCancel(): void {
    if (this.isLoading) return;
    this.activeModal.dismiss();
  }

  onConfirm(): void {
    if (this.isLoading) return;
    this.activeModal.close(true);
  }
}
