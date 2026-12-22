import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { AccountMovePayment } from '../../../modules/customer/customer.model';
import { formatLocalDateTime } from '../../utils/date.util';

export type PaymentAllocationModalAction = 'view' | 'delete' | 'view-journal-entry' | 'unreconcile-net-off';

export interface PaymentAllocationModalResult {
  action: PaymentAllocationModalAction;
  payment: AccountMovePayment;
  journalEntryId?: number;
}

@Component({
  selector: 'app-payment-allocation-detail-modal',
  templateUrl: './payment-allocation-detail-modal.component.html',
  styleUrl: './payment-allocation-detail-modal.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CurrencyPipe],
})
export class PaymentAllocationDetailModalComponent {
  readonly activeModal = inject(NgbActiveModal);
  private readonly currencyPipe = inject(CurrencyPipe);

  @Output() readonly deleteRequest = new EventEmitter<void>();

  @Input() payment!: AccountMovePayment;
  @Input() invoiceName?: string | null = null;
  @Input() isDeleting = false;
  @Input() canDelete = true;
  @Input() canUnreconcileNetOff = false;
  @Input() isJournalEntry = false;
  @Input() showPaymentDetails = false;
  @Input() keepOpenOnDelete = false;
  @Input() journalEntryId: number | null = null;
  @Input() journalEntryName?: string | null = null;
  @Input() journalEntryDate?: string | null = null;
  @Input() journalEntryAmount = 0;

  formatPaymentDate(dateStr: string | null | undefined): string {
    return formatLocalDateTime(dateStr, 'd MMM, yyyy') || '-';
  }

  formatAmount(val: number | null | undefined): string {
    if (val === null || val === undefined || isNaN(val)) return '₹0.00';
    return this.currencyPipe.transform(val, 'INR', 'symbol', '1.2-2') ?? `₹${Number(val).toFixed(2)}`;
  }

  onView(): void {
    this.activeModal.close({
      action: 'view',
      payment: this.payment,
    } as PaymentAllocationModalResult);
  }

  onDelete(): void {
    if (this.keepOpenOnDelete) {
      this.deleteRequest.emit();
      return;
    }

    this.activeModal.close({
      action: 'delete',
      payment: this.payment,
    } as PaymentAllocationModalResult);
  }

  onViewJournalEntry(): void {
    if (!this.journalEntryId) return;
    this.activeModal.close({
      action: 'view-journal-entry',
      payment: this.payment,
      journalEntryId: this.journalEntryId,
    } as PaymentAllocationModalResult);
  }

  onUnreconcileNetOff(): void {
    if (!this.canUnreconcileNetOff || !this.journalEntryId || this.isDeleting) return;
    this.activeModal.close({
      action: 'unreconcile-net-off',
      payment: this.payment,
      journalEntryId: this.journalEntryId,
    } as PaymentAllocationModalResult);
  }

  onClose(): void {
    this.activeModal.dismiss();
  }
}
