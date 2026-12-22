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
import { CreateVatAdjustmentPayload } from '../../vat-report/vat-report.model';
import { GstReportService } from '../../gst-report/gst-report.service';

@Component({
  selector: 'app-add-gst-adjustment-modal',
  templateUrl: './add-gst-adjustment-modal.component.html',
  styleUrls: ['./add-gst-adjustment-modal.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddGstAdjustmentModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly paymentTypeService = inject(PaymentTypeService);
  private readonly gstReportService = inject(GstReportService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() statementId: number | null = null;
  @Input() statementName = '';

  readonly submittingType = signal<'credit' | 'debit' | null>(null);
  readonly isSubmitting = computed(() => this.submittingType() !== null);
  readonly isPaymentTypesLoading = signal(false);
  readonly paymentTypesLoadFailed = signal(false);
  readonly paymentTypes = signal<FuelStationPaymentTypeListItem[]>([]);

  readonly form = this.formBuilder.group({
    date: [toApiDate(new Date()), [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    payment_type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    reference: ['', [Validators.required]],
    remarks: [''],
  });

  readonly paymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTypes().map((paymentType) => ({
      id: paymentType.id,
      name: paymentType.name,
    })),
  );

  get selectedPaymentTypeLabel(): string {
    const selectedId = Number(this.form.controls.payment_type_id.value);
    return this.paymentTypes().find((paymentType) => paymentType.id === selectedId)?.name ?? '';
  }

  ngOnInit(): void {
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

          if (!this.form.controls.payment_type_id.value && types.length > 0) {
            const defaultType =
              types.find((item) => item.type_code === 'cash' || item.type_name?.toLowerCase() === 'cash' || item.is_cash) ||
              types[0];
            this.form.controls.payment_type_id.setValue(defaultType.id);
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

  submit(type: 'credit' | 'debit'): void {
    if (this.form.invalid || this.isSubmitting() || !this.statementId) {
      this.form.markAllAsTouched();
      return;
    }

    this.submittingType.set(type);

    const payload: CreateVatAdjustmentPayload = {
      statement_id: this.statementId,
      amount: Number(this.form.controls.amount.value),
      adjustment_type: type,
      date: this.form.controls.date.value || toApiDate(new Date()),
      payment_type_id: Number(this.form.controls.payment_type_id.value),
      reference: this.form.controls.reference.value?.trim() || '',
      remarks: this.form.controls.remarks.value?.trim() || '',
    };

    this.gstReportService
      .createVatAdjustment(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.submittingType.set(null);
          if (response?.status === false) {
            this.toastService.error(response?.message || 'Failed to create adjustment');
            return;
          }
          this.toastService.success(response?.message || 'Adjustment created successfully');
          this.activeModal.close(true);
        },
        error: (error) => {
          this.submittingType.set(null);
          this.toastService.error(error?.error?.message || 'Failed to create adjustment');
        },
      });
  }
}
