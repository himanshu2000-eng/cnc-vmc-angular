import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { ClientVendorService } from '../../client-vendor.service';
import { ClientBillInvoiceSettlementOption } from '../../client-vendor.model';

@Component({
  selector: 'app-settle-client-bill-invoice',
  standalone: false,
  templateUrl: './settle-client-bill-invoice.component.html',
  styleUrl: '../../../client-customer/client-invoices/make-client-invoice-payment/make-client-invoice-payment.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettleClientBillInvoiceComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly clientVendorService = inject(ClientVendorService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() billId: number | null = null;
  @Input() billAmountDue = 0;
  @Input() invoice: ClientBillInvoiceSettlementOption | null = null;

  readonly isSubmitting = signal(false);
  readonly form = this.formBuilder.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
  });

  get maximumSettlementAmount(): number {
    const invoiceOutstanding = Number(this.invoice?.outstanding_amount);
    const billDue = Number(this.billAmountDue);
    if (!Number.isFinite(invoiceOutstanding) || !Number.isFinite(billDue)) return 0;
    return Math.min(invoiceOutstanding, billDue);
  }

  ngOnInit(): void {
    const amountControl = this.form.controls.amount;
    amountControl.addValidators(Validators.max(this.maximumSettlementAmount));
    amountControl.setValue(this.maximumSettlementAmount);
    amountControl.updateValueAndValidity();
  }

  cancel(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  submit(): void {
    if (this.isSubmitting()) return;

    this.form.markAllAsTouched();
    const billId = Number(this.billId);
    const invoiceId = Number(this.invoice?.id);
    const amount = Number(this.form.controls.amount.value);
    if (
      this.form.invalid ||
      !Number.isFinite(billId) || billId <= 0 ||
      !Number.isFinite(invoiceId) || invoiceId <= 0 ||
      !Number.isFinite(amount) || amount <= 0 || amount > this.maximumSettlementAmount
    ) {
      return;
    }

    this.isSubmitting.set(true);
    this.clientVendorService
      .settleClientInvoiceBill({ invoice_id: invoiceId, bill_id: billId, amount })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to apply invoice settlement');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Invoice settlement applied successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to apply invoice settlement');
        },
      });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(this.commonHelper.toNumber(amount));
  }
}
