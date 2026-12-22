import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import { FuelStationPaymentTypeListItem } from '../../../../configuration/payment-type.component/payment-type.model';
import { PaymentTypeService } from '../../../../configuration/payment-type.component/payment-type.service';
import {
  InternalTransferFormData,
  InternalTransferItem,
  UpdateInternalTransferRequest,
} from '../internal-transfers.model';
import { InternalTransfersService } from '../internal-transfers.service';

@Component({
  selector: 'app-add-edit-internal-transfer-modal',
  standalone: false,
  templateUrl: './add-edit-internal-transfer-modal.component.html',
  styleUrl: './add-edit-internal-transfer-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditInternalTransferModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly internalTransfersService = inject(InternalTransfersService);
  private readonly paymentTypeService = inject(PaymentTypeService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() transfer: InternalTransferItem | null = null;

  private originalData: Partial<InternalTransferFormData> | null = null;

  readonly isSubmitting = signal(false);
  readonly isFormLoading = signal(false);
  readonly isPaymentTypesLoading = signal(false);
  readonly paymentTypes = signal<FuelStationPaymentTypeListItem[]>([]);

  readonly form = this.formBuilder.group({
    from_payment_type_id: [null as number | null, [Validators.required]],
    to_payment_type_id: [null as number | null, [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    date: [this.getTodayDate(), [Validators.required]],
    narration: [''],
  });

  get isEditMode(): boolean {
    return !!this.transfer?.id;
  }

  readonly paymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTypes().map((pt) => ({ id: pt.id, name: pt.name })),
  );

  get selectedFromPaymentTypeLabel(): string {
    const id = Number(this.form.controls.from_payment_type_id.value);
    return this.paymentTypes().find((pt) => pt.id === id)?.name ?? '';
  }

  get selectedToPaymentTypeLabel(): string {
    const id = Number(this.form.controls.to_payment_type_id.value);
    return this.paymentTypes().find((pt) => pt.id === id)?.name ?? '';
  }

  ngOnInit(): void {
    this.loadPaymentTypes();
    if (this.transfer?.id) {
      this.originalData = {
        id: this.transfer.id,
        from_payment_type_id: this.transfer.from_payment_type_id,
        to_payment_type_id: this.transfer.to_payment_type_id,
        amount: this.transfer.amount,
        date: this.transfer.date,
        narration: this.transfer.narration,
      };
      this.loadTransferForm(this.transfer.id);
    }
  }

  loadPaymentTypes(): void {
    this.isPaymentTypesLoading.set(true);
    this.paymentTypeService
      .getPaymentTypesList({ page: 1, limit: 100 })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isPaymentTypesLoading.set(false);
          this.paymentTypes.set(Array.isArray(res.data) ? res.data : []);
        },
        error: () => {
          this.isPaymentTypesLoading.set(false);
          this.toastService.error('Failed to load payment methods');
        },
      });
  }

  loadTransferForm(recId: number): void {
    this.isFormLoading.set(true);
    this.internalTransfersService
      .getInternalTransferForm(recId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isFormLoading.set(false);
          const data = response.data;
          if (data) {
            this.originalData = data;
            this.form.patchValue({
              from_payment_type_id: data.from_payment_type_id,
              to_payment_type_id: data.to_payment_type_id,
              amount: data.amount,
              date: data.date ? data.date.substring(0, 10) : this.getTodayDate(),
              narration: data.narration || '',
            });
          }
        },
        error: (error: Error) => {
          this.isFormLoading.set(false);
          this.toastService.error(error.message || 'Failed to load transfer form');
        },
      });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { from_payment_type_id, to_payment_type_id, amount, date, narration } =
      this.form.getRawValue();

    if (Number(from_payment_type_id) === Number(to_payment_type_id)) {
      this.toastService.error('From and To payment methods cannot be the same');
      return;
    }

    if (this.isEditMode && this.transfer) {
      const payload: UpdateInternalTransferRequest = {
        id: this.transfer.id,
      };

      const origFrom = Number(this.originalData?.from_payment_type_id);
      if (Number(from_payment_type_id) !== origFrom) {
        payload.from_payment_type_id = Number(from_payment_type_id);
      }

      const origTo = Number(this.originalData?.to_payment_type_id);
      if (Number(to_payment_type_id) !== origTo) {
        payload.to_payment_type_id = Number(to_payment_type_id);
      }

      const origAmount = Number(this.originalData?.amount);
      if (Number(amount) !== origAmount) {
        payload.amount = Number(amount);
      }

      const origDate = this.originalData?.date ? this.originalData.date.substring(0, 10) : '';
      const currentDate = (date || '').substring(0, 10);
      if (currentDate !== origDate) {
        payload.date = currentDate || null;
      }

      const origNarration = (this.originalData?.narration || '').trim();
      const currentNarration = (narration || '').trim();
      if (currentNarration !== origNarration) {
        payload.narration = currentNarration || null;
      }

      const modifiedKeys = Object.keys(payload).filter((k) => k !== 'id');
      if (modifiedKeys.length === 0) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);
      this.internalTransfersService
        .updateInternalTransfer(payload)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            this.isSubmitting.set(false);
            if (response.status === false) {
              this.toastService.error(response.message || 'Operation failed');
              return;
            }
            this.toastService.success(response.message || 'Internal transfer updated successfully');
            this.activeModal.close(true);
          },
          error: (error: Error) => {
            this.isSubmitting.set(false);
            this.toastService.error(error.message || 'Operation failed');
          },
        });
      return;
    }

    this.isSubmitting.set(true);
    this.internalTransfersService
      .createInternalTransfer({
        from_payment_type_id: Number(from_payment_type_id),
        to_payment_type_id: Number(to_payment_type_id),
        amount: Number(amount),
        date: date || null,
        narration: narration?.trim() || null,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          if (response.status === false) {
            this.toastService.error(response.message || 'Operation failed');
            return;
          }
          this.toastService.success(response.message || 'Internal transfer created successfully');
          this.activeModal.close(true);
        },
        error: (error: Error) => {
          this.isSubmitting.set(false);
          this.toastService.error(error.message || 'Operation failed');
        },
      });
  }

  close(): void {
    this.activeModal.dismiss();
  }

  private getTodayDate(): string {
    return new Date().toISOString().substring(0, 10);
  }
}
