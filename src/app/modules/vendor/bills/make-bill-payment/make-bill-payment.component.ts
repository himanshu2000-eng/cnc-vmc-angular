import { ChangeDetectionStrategy, Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { ToastService } from '../../../../core/services/toast.service';
import { CustomerService } from '../../../customer/customer.service';
import { AvailableInvoicePayment } from '../../../customer/customer.model';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';

@Component({
  selector: 'app-make-bill-payment',
  standalone: false,
  templateUrl: './make-bill-payment.component.html',
  styleUrl: './make-bill-payment.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MakeBillPaymentComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() moveId: number | null = null;
  @Input() payment: AvailableInvoicePayment | null = null;

  readonly isSubmitting = signal(false);
  readonly form = this.formBuilder.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
  });

  get maximumAllocationAmount(): number {
    const amount = Number(this.payment?.default_allocation_amount);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  }

  get paymentReference(): string {
    return this.payment?.payment_name?.trim() || 'selected payment';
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
    const moveId = Number(this.moveId);
    const paymentId = Number(this.payment?.payment_id);
    const amount = Number(this.form.controls.amount.value);

    if (
      this.form.invalid ||
      !Number.isFinite(moveId) || moveId <= 0 ||
      !Number.isFinite(paymentId) || paymentId <= 0 ||
      !Number.isFinite(amount) || amount <= 0 || amount > this.maximumAllocationAmount
    ) {
      return;
    }

    this.isSubmitting.set(true);
    this.customerService.createAccountMovePaymentRelation({
      move_id: moveId,
      payment_id: paymentId,
      amount,
      type: 'Bill',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to apply payment');
          return;
        }

        this.toastService.success(response.message?.trim() || 'Payment applied successfully');
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to apply payment');
      },
    });
  }

  formatAmount(amount: number): string {
    return this.commonHelper.formatAmount(amount);
  }
}
