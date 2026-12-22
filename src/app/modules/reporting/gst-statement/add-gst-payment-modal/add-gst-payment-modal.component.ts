import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { toApiDate } from '../../../../shared/utils/date.util';
import { FuelStationPaymentTypeListItem } from '../../../configuration/payment-type.component/payment-type.model';
import { PaymentTypeService } from '../../../configuration/payment-type.component/payment-type.service';
import { PayVatStatementPayload } from '../../vat-report/vat-report.model';
import { GstReportService } from '../../gst-report/gst-report.service';

@Component({
  selector: 'app-add-gst-payment-modal',
  templateUrl: './add-gst-payment-modal.component.html',
  styleUrls: ['./add-gst-payment-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddGstPaymentModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly paymentTypeService = inject(PaymentTypeService);
  private readonly gstReportService = inject(GstReportService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() statementId: number | null = null;
  @Input() statementName = '';
  @Input() remainingBalance: number | null = null;
  @Input() netPayableVat = 0;
  /** When true the modal only collects the payment details; it does not post the payment. */
  @Input() selectionOnly = false;
  /** Heading shown when the modal is used to collect the payment method before validating the statement. */
  @Input() selectionHeading = '';

  readonly isSubmitting = signal(false);
  readonly isPaymentTypesLoading = signal(false);
  readonly paymentTypesLoadFailed = signal(false);
  readonly paymentTypes = signal<FuelStationPaymentTypeListItem[]>([]);

  readonly form = this.formBuilder.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    payment_method_id: [null as number | null, [Validators.required, Validators.min(1)]],
    payment_date: [toApiDate(new Date()), [Validators.required]],
    remarks: [''],
  });

  readonly paymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTypes().map((paymentType) => ({
      id: paymentType.id,
      name: paymentType.name,
    })),
  );

  get selectedPaymentTypeLabel(): string {
    const selectedId = Number(this.form.controls.payment_method_id.value);
    return this.paymentTypes().find((paymentType) => paymentType.id === selectedId)?.name ?? '';
  }

  get displayBalance(): number {
    if (this.remainingBalance !== null && this.remainingBalance !== undefined) {
      return this.remainingBalance > 0 ? this.remainingBalance : 0;
    }
    return this.netPayableVat > 0 ? this.netPayableVat : 0;
  }

  ngOnInit(): void {
    this.form.controls.amount.setValue(this.displayBalance);
    this.loadPaymentTypes();
  }

  loadPaymentTypes(): void {
    this.isPaymentTypesLoading.set(true);
    this.paymentTypesLoadFailed.set(false);

    this.paymentTypeService
      .getPaymentTypesList({ page: 1, limit: 100 })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isPaymentTypesLoading.set(false);
          if (response?.status === false) {
            this.paymentTypesLoadFailed.set(true);
            this.toastService.error(response?.message || 'Failed to load payment methods');
            return;
          }

          const types = Array.isArray(response?.data)
            ? response.data.filter((item) => Number(item.id) > 0 && Boolean(item.name?.trim()))
            : [];
          this.paymentTypes.set(types);

          if (!this.form.controls.payment_method_id.value && types.length > 0) {
            const defaultType = types.find((item) => item.type_code === 'cash' || item.type_name?.toLowerCase() === 'cash' || item.is_cash) || types[0];
            this.form.controls.payment_method_id.setValue(defaultType.id);
          }
        },
        error: (error) => {
          this.isPaymentTypesLoading.set(false);
          this.paymentTypesLoadFailed.set(true);
          this.toastService.error(error?.error?.message || 'Failed to load payment methods');
        },
      });
  }

  cancel(): void {
    this.activeModal.dismiss();
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting() || !this.statementId) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    const payload: PayVatStatementPayload = {
      statement_id: this.statementId,
      amount: Number(this.form.controls.amount.value),
      payment_type_id: Number(this.form.controls.payment_method_id.value),
      payment_date: this.form.controls.payment_date.value || toApiDate(new Date()),
      remarks: this.form.controls.remarks.value?.trim() || '',
      payment_method_name: this.selectedPaymentTypeLabel,
    };

    if (this.selectionOnly) {
      this.isSubmitting.set(false);
      this.activeModal.close(payload);
      return;
    }

    this.gstReportService
      .payVatStatement(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response?.status === false) {
            this.toastService.error(response?.message || 'Failed to add payment');
            return;
          }
          this.toastService.success(response?.message || 'Payment added successfully');
          this.activeModal.close(true);
        },
        error: (error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error?.error?.message || 'Failed to add payment');
        },
      });
  }
}
