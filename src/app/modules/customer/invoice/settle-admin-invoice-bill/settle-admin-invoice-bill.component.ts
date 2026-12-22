import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { CustomerService } from '../../customer.service';
import { AdminInvoiceBillSettlementOption } from '../../customer.model';

@Component({
  selector: 'app-settle-admin-invoice-bill',
  standalone: false,
  templateUrl: './settle-admin-invoice-bill.component.html',
  styleUrl: '../make-payment/make-payment.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettleAdminInvoiceBillComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() invoiceId: number | null = null;
  @Input() invoiceAmountDue = 0;
  @Input() bill: AdminInvoiceBillSettlementOption | null = null;

  readonly isSubmitting = signal(false);
  readonly form = this.formBuilder.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
  });

  get maximumSettlementAmount(): number {
    const billOutstanding = Number(this.bill?.outstanding_amount);
    const invoiceDue = Number(this.invoiceAmountDue);
    if (!Number.isFinite(billOutstanding) || !Number.isFinite(invoiceDue)) return 0;
    return Math.min(billOutstanding, invoiceDue);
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
    const invoiceId = Number(this.invoiceId);
    const billId = Number(this.bill?.id);
    const amount = Number(this.form.controls.amount.value);
    if (
      this.form.invalid ||
      !Number.isFinite(invoiceId) || invoiceId <= 0 ||
      !Number.isFinite(billId) || billId <= 0 ||
      !Number.isFinite(amount) || amount <= 0 || amount > this.maximumSettlementAmount
    ) {
      return;
    }

    this.isSubmitting.set(true);
    this.customerService
      .settleAdminInvoiceBill({ invoice_id: invoiceId, bill_id: billId, amount })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to apply bill settlement');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Bill settlement applied successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to apply bill settlement');
        },
      });
  }

  formatAmount(amount: number | null | undefined): string {
    return this.commonHelper.formatAmount(this.commonHelper.toNumber(amount));
  }
}
