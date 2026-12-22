import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { EntityLinkOrigin } from '../../../../shared/utils/entity-route.util';
import {
  ClientPartnerLedgerOverdueAdjustmentBill,
  ClientPartnerLedgerOverdueAdjustmentPayment,
} from '../client-partner-ledger.model';

export type OverdueAdjustmentAction = 'download' | 'email';

@Component({
  selector: 'app-overdue-adjustment-modal',
  templateUrl: './overdue-adjustment-modal.component.html',
  styleUrls: ['./overdue-adjustment-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CurrencyPipe],
})
export class OverdueAdjustmentModalComponent {
  readonly activeModal = inject(NgbActiveModal);
  private readonly currencyPipe = inject(CurrencyPipe);

  @Input() advancePayments: ClientPartnerLedgerOverdueAdjustmentPayment[] = [];
  @Input() outstandingBills: ClientPartnerLedgerOverdueAdjustmentBill[] = [];
  @Input() advancePaymentAmount: number | null = null;
  @Input() outstandingBillAmount: number | null = null;
  @Input() partnerName: string | null = null;
  @Input() overdueAmount: number | null = null;
  @Input() overdueTransactionCount = 0;
  /** Email flow reuses this popup with its own confirm label and warning copy. */
  @Input() action: OverdueAdjustmentAction = 'download';
  /** Breadcrumb context so transaction pages return to this Partner Ledger view. */
  @Input() origin: EntityLinkOrigin | null = null;

  /** Bottom action label, action-specific for the download and email flows. */
  get confirmLabel(): string {
    return this.action === 'email' ? 'Continue to Email' : 'Download Statement';
  }

  /** Warning copy keeps the download wording while the email flow asks about sending. */
  get warningAction(): string {
    return this.action === 'email' ? 'sending' : 'downloading';
  }

  get advancePaymentsTotal(): string {
    return this.formatAmount(this.advancePaymentTotal);
  }

  get outstandingBillsTotal(): string {
    return this.formatAmount(this.outstandingBillTotal);
  }

  /** Combined amount available for netting-off, shown in the warning message. */
  get totalAvailableAdjustment(): string {
    return this.formatAmount(this.advancePaymentTotal + this.outstandingBillTotal);
  }

  /** Count label shown below the total overdue amount. */
  get overdueTransactionLabel(): string {
    const count = Math.max(0, Math.trunc(this.overdueTransactionCount));
    return `${count} overdue transaction${count === 1 ? '' : 's'}`;
  }

  formatAmount(value: number | null): string {
    const amount = this.toPositiveAmount(value) ?? 0;
    return (
      this.currencyPipe.transform(amount, 'INR', 'symbol', '1.2-2') ?? `INR ${amount.toFixed(2)}`
    );
  }

  onClose(): void {
    this.activeModal.dismiss();
  }

  /** A reference link navigated away: close the popup without downloading the PDF. */
  onReferenceOpen(): void {
    this.activeModal.dismiss('navigate');
  }

  onConfirm(): void {
    this.activeModal.close(this.action);
  }

  private get advancePaymentTotal(): number {
    return (
      this.toPositiveAmount(this.advancePaymentAmount) ?? this.sumPayments(this.advancePayments)
    );
  }

  private get outstandingBillTotal(): number {
    return (
      this.toPositiveAmount(this.outstandingBillAmount) ?? this.sumBills(this.outstandingBills)
    );
  }

  private sumPayments(payments: ClientPartnerLedgerOverdueAdjustmentPayment[]): number {
    return payments.reduce(
      (total, payment) => total + (this.toPositiveAmount(payment.available_amount) ?? 0),
      0,
    );
  }

  private sumBills(bills: ClientPartnerLedgerOverdueAdjustmentBill[]): number {
    return bills.reduce(
      (total, bill) => total + (this.toPositiveAmount(bill.outstanding_amount) ?? 0),
      0,
    );
  }

  private toPositiveAmount(value: number | string | null | undefined): number | null {
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  }
}
