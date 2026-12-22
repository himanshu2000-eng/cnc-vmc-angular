import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../core/services/toast.service';
import { ShiftDebitInvoicesTabService } from '../../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.service';
import { computed } from '@angular/core';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { FuelStationPaymentTypeListItem } from '../../../configuration/payment-type.component/payment-type.model';
import { PaymentTypeService } from '../../../configuration/payment-type.component/payment-type.service';

@Component({
  selector: 'app-register-client-bill-payment',
  standalone: false,
  templateUrl: './register-client-bill-payment.component.html',
  styleUrl: './register-client-bill-payment.component.scss',
  providers: [PaymentTypeService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterClientBillPaymentComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly debitInvoicesService = inject(ShiftDebitInvoicesTabService);
  private readonly paymentTypeService = inject(PaymentTypeService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() moveId: number | null = null;
  @Input() mobileUserId: number | null = null;
  @Input() mobileUserName = '';
  @Input() billName = '';
  @Input() amountDue = 0;

  readonly isSubmitting = signal(false);
  readonly isPaymentTypesLoading = signal(false);
  readonly paymentTypesLoadFailed = signal(false);
  readonly paymentTypes = signal<FuelStationPaymentTypeListItem[]>([]);
  readonly form = this.formBuilder.group({
    payment_type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    amount: [0, [Validators.required, Validators.min(0.01)]],
  });

  readonly paymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTypes().map((paymentType) => ({ id: paymentType.id, name: paymentType.name })),
  );

  get selectedPaymentTypeLabel(): string {
    const selectedId = Number(this.form.controls.payment_type_id.value);
    return this.paymentTypes().find((paymentType) => paymentType.id === selectedId)?.name ?? '';
  }

  ngOnInit(): void {
    const maxAmount = this.maxAmount;
    const amountControl = this.form.controls.amount;
    if (maxAmount > 0) {
      amountControl.addValidators(Validators.max(maxAmount));
    }
    amountControl.setValue(maxAmount > 0 ? maxAmount : 0);
    amountControl.updateValueAndValidity();
    this.loadPaymentTypes();
  }

  get maxAmount(): number {
    const amount = Number(this.amountDue);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  }

  get remainingAmount(): number {
    const paid = Number(this.form.controls.amount.value);
    if (!Number.isFinite(paid) || paid <= 0) return 0;

    const remaining = Math.round((this.maxAmount - paid) * 100) / 100;
    return remaining > 0 ? remaining : 0;
  }

  cancel(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  retryLoadPaymentTypes(): void {
    this.loadPaymentTypes();
  }

  submit(): void {
    if (this.isSubmitting()) return;

    this.form.markAllAsTouched();
    const moveId = Number(this.moveId);
    const mobileUserId = Number(this.mobileUserId);
    const paymentTypeId = Number(this.form.controls.payment_type_id.value);
    const amount = Number(this.form.controls.amount.value);

    if (
      this.form.invalid ||
      !Number.isFinite(moveId) || moveId <= 0 ||
      !Number.isFinite(mobileUserId) || mobileUserId <= 0 ||
      !Number.isFinite(paymentTypeId) || paymentTypeId <= 0 ||
      !Number.isFinite(amount) || amount <= 0
    ) {
      return;
    }

    this.isSubmitting.set(true);
    this.debitInvoicesService
      .clientRegisterPayment({
        amount,
        mobile_user_id: mobileUserId,
        move_id: moveId,
        payment_type_id: paymentTypeId,
        is_out: true,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: any) => {
          this.isSubmitting.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to register payment');
            return;
          }

          this.toastService.success(response.message?.trim() || 'Payment registered successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to register payment');
        },
      });
  }

  private loadPaymentTypes(): void {
    this.isPaymentTypesLoading.set(true);
    this.paymentTypesLoadFailed.set(false);
    this.paymentTypeService
      .getPaymentTypesList({ page: 1, limit: 80 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isPaymentTypesLoading.set(false);
          if (response.status === false) {
            this.paymentTypesLoadFailed.set(true);
            this.toastService.error(response.message?.trim() || 'Failed to load payment types');
            return;
          }

          const paymentTypes = Array.isArray(response.data)
            ? response.data.filter((paymentType) => Number(paymentType.id) > 0 && Boolean(paymentType.name?.trim()))
            : [];
          this.paymentTypes.set(paymentTypes);
          const defaultPaymentType = paymentTypes.find(
            (paymentType) => paymentType.type_code?.toLowerCase() === 'cash' || paymentType.name?.toLowerCase() === 'cash',
          );
          if (!this.form.controls.payment_type_id.value && defaultPaymentType) {
            this.form.controls.payment_type_id.setValue(defaultPaymentType.id);
          }
        },
        error: (error: Error) => {
          this.isPaymentTypesLoading.set(false);
          this.paymentTypesLoadFailed.set(true);
          this.toastService.error(error.message?.trim() || 'Failed to load payment types');
        },
      });
  }

  formatAmount(amount: number): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amount);
  }
}
