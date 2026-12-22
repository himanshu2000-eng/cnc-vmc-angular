import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { ShiftDebitInvoicesTabService } from '../../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.service';
import { AvailableClientInvoiceForPayment } from '../../client-customer.model';

@Component({
  selector: 'app-apply-client-customer-payment-to-invoice',
  standalone: false,
  templateUrl: './apply-client-customer-payment-to-invoice.component.html',
  styleUrl: './apply-client-customer-payment-to-invoice.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplyClientCustomerPaymentToInvoiceComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly debitInvoicesService = inject(ShiftDebitInvoicesTabService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() paymentId: number | null = null;
  @Input() invoice: AvailableClientInvoiceForPayment | null = null;
  @Input() allocationLimit = 0;

  readonly isSubmitting = signal(false);
  readonly form = this.formBuilder.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
  });

  get maximumAllocationAmount(): number {
    const requestedLimit = Number(this.allocationLimit);
    if (Number.isFinite(requestedLimit) && requestedLimit > 0) return requestedLimit;

    const invoiceLimit = Number(this.invoice?.default_allocation_amount);
    return Number.isFinite(invoiceLimit) && invoiceLimit > 0 ? invoiceLimit : 0;
  }

  ngOnInit(): void {
    const amountControl = this.form.controls.amount;
    amountControl.addValidators(Validators.max(this.maximumAllocationAmount));
    amountControl.setValue(this.maximumAllocationAmount);
    amountControl.updateValueAndValidity();
  }

  cancel(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  submit(): void {
    if (this.isSubmitting()) return;

    this.form.markAllAsTouched();
    const paymentId = Number(this.paymentId);
    const moveId = Number(this.invoice?.move_id);
    const amount = Number(this.form.controls.amount.value);

    if (
      this.form.invalid ||
      !Number.isFinite(paymentId) ||
      paymentId <= 0 ||
      !Number.isFinite(moveId) ||
      moveId <= 0 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > this.maximumAllocationAmount
    ) {
      return;
    }

    this.isSubmitting.set(true);
    this.debitInvoicesService
      .createClientAccountMovePaymentRel({
        move_id: moveId,
        payment_id: paymentId,
        amount,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to apply payment to invoice');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Payment applied to invoice successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to apply payment to invoice');
        },
      });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(amount);
  }
}
