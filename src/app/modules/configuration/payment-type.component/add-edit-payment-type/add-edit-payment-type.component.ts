import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../core/services/toast.service';
import {
  CreateFuelStationPaymentTypeRequest,
  FuelStationPaymentTypeListItem,
  PaymentTypeMasterOption,
  UpdateFuelStationPaymentTypeRequest,
} from '../payment-type.model';
import { PaymentTypeService } from '../payment-type.service';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { ClientAccountDropdownItem } from '../../account-configuration/account-configuration.model';
import { convertLocalDateTimeToUtc, toDateTimeLocalValue } from '../../../../shared/utils/date.util';

@Component({
  selector: 'app-add-edit-payment-type',
  standalone: false,
  templateUrl: './add-edit-payment-type.component.html',
  styleUrl: './add-edit-payment-type.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditPaymentTypeComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly paymentTypeService = inject(PaymentTypeService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() paymentType: FuelStationPaymentTypeListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly accountLabel = signal<string | null>(null);
  private readonly accounts = signal<ClientAccountDropdownItem[]>([]);

  readonly isTypesLoading = signal(false);
  readonly typesLoadFailed = signal(false);
  readonly typeLabel = signal<string | null>(null);
  private readonly masterTypes = signal<PaymentTypeMasterOption[]>([]);

  readonly isTargetPaymentTypesLoading = signal(false);
  readonly targetPaymentTypesLoadFailed = signal(false);
  readonly targetPaymentTypeLabel = signal<string | null>(null);
  private readonly targetPaymentTypes = signal<FuelStationPaymentTypeListItem[]>([]);

  private readonly formRevision = signal(0);

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: `${acc.code} - ${acc.name}`,
    })),
  );

  readonly typeOptions = computed<CommonDropdownOption[]>(() =>
    this.masterTypes().map((t) => ({
      id: t.id,
      name: t.name,
    })),
  );

  readonly targetPaymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.targetPaymentTypes()
      .filter((pt) => !this.paymentType || Number(pt.id) !== Number(this.paymentType.id))
      .map((pt) => ({
        id: pt.id,
        name: pt.name,
      })),
  );

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    type_id: [null as number | null, [Validators.required]],
    account_id: [null as number | null],
    use_for_daily_transaction_and_product_sale: [true],
    is_auto_transfer: [false],
    auto_transfer_to_payment_type_id: [null as number | null],
    auto_transfer_interval_hours: [1, [Validators.min(1)]],
    auto_transfer_start_datetime: [''],
  });

  readonly isUpdateDirty = computed(() => {
    this.formRevision();
    if (!this.paymentType) return false;
    const formValues = this.form.getRawValue();
    const currentAccountId = formValues.account_id ? Number(formValues.account_id) : null;
    const originalAccountId = this.paymentType.account_id ? Number(this.paymentType.account_id) : null;
    const currentTypeId = formValues.type_id ? Number(formValues.type_id) : null;
    const originalTypeId = this.paymentType.type_id ? Number(this.paymentType.type_id) : null;
    const currentUseDaily = Boolean(formValues.use_for_daily_transaction_and_product_sale);
    const originalUseDaily = this.paymentType.use_for_daily_transaction_and_product_sale !== false;
    const currentIsAuto = Boolean(formValues.is_auto_transfer);
    const originalIsAuto = Boolean(this.paymentType.is_auto_transfer);
    const currentTargetId = formValues.auto_transfer_to_payment_type_id ? Number(formValues.auto_transfer_to_payment_type_id) : null;
    const originalTargetId = this.paymentType.auto_transfer_to_payment_type_id ? Number(this.paymentType.auto_transfer_to_payment_type_id) : null;
    const currentInterval = formValues.auto_transfer_interval_hours ? Number(formValues.auto_transfer_interval_hours) : 1;
    const originalInterval = this.paymentType.auto_transfer_interval_hours ? Number(this.paymentType.auto_transfer_interval_hours) : 1;
    const currentStartDt = String(formValues.auto_transfer_start_datetime ?? '').trim();
    const originalStartDt = this.formatForDateTimeLocal(this.paymentType.auto_transfer_start_datetime);

    return (
      formValues.name.trim() !== String(this.paymentType.name ?? '').trim() ||
      currentTypeId !== originalTypeId ||
      currentAccountId !== originalAccountId ||
      currentUseDaily !== originalUseDaily ||
      currentIsAuto !== originalIsAuto ||
      (currentIsAuto && currentTargetId !== originalTargetId) ||
      (currentIsAuto && currentInterval !== originalInterval) ||
      (currentIsAuto && currentStartDt !== originalStartDt)
    );
  });

  get isEditMode(): boolean {
    return this.paymentType !== null;
  }

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((revision) => revision + 1);
    });

    this.form.controls.is_auto_transfer.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isAuto) => {
        const targetCtrl = this.form.controls.auto_transfer_to_payment_type_id;
        const intervalCtrl = this.form.controls.auto_transfer_interval_hours;
        if (isAuto) {
          targetCtrl.setValidators([Validators.required]);
          intervalCtrl.setValidators([Validators.required, Validators.min(1)]);
          if (!intervalCtrl.value || Number(intervalCtrl.value) < 1) {
            intervalCtrl.setValue(1);
          }
        } else {
          targetCtrl.clearValidators();
          intervalCtrl.clearValidators();
        }
        targetCtrl.updateValueAndValidity({ emitEvent: false });
        intervalCtrl.updateValueAndValidity({ emitEvent: false });
      });
  }

  ngOnInit(): void {
    this.loadAccounts();
    this.loadTypes();
    this.loadTargetPaymentTypes();
    if (!this.paymentType) return;
    this.originalData = JSON.parse(JSON.stringify(this.paymentType));
    this.patchForm(this.paymentType);
  }

  loadAccounts(): void {
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);

    this.paymentTypeService
      .getAccountDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountsLoading.set(false);
          if (response.status === false) {
            this.accountsLoadFailed.set(true);
            return;
          }
          this.accounts.set(response.data ?? []);
          this.resolveAccountLabel();
        },
        error: () => {
          this.isAccountsLoading.set(false);
          this.accountsLoadFailed.set(true);
        },
      });
  }

  loadTypes(): void {
    this.isTypesLoading.set(true);
    this.typesLoadFailed.set(false);

    this.paymentTypeService
      .getPaymentTypeMasterDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTypesLoading.set(false);
          if (response.status === false) {
            this.typesLoadFailed.set(true);
            return;
          }
          const list = Array.isArray(response.data) ? response.data : [];
          this.masterTypes.set(list);
          this.resolveTypeLabel();
        },
        error: () => {
          this.isTypesLoading.set(false);
          this.typesLoadFailed.set(true);
          this.masterTypes.set([]);
          this.resolveTypeLabel();
        },
      });
  }

  loadTargetPaymentTypes(): void {
    this.isTargetPaymentTypesLoading.set(true);
    this.targetPaymentTypesLoadFailed.set(false);

    this.paymentTypeService
      .getPaymentTypesList({ page: 1, limit: 100 })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTargetPaymentTypesLoading.set(false);
          if (response.status === false) {
            this.targetPaymentTypesLoadFailed.set(true);
            return;
          }
          const list = Array.isArray(response.data) ? response.data : [];
          this.targetPaymentTypes.set(list);
          this.resolveTargetPaymentTypeLabel();
        },
        error: () => {
          this.isTargetPaymentTypesLoading.set(false);
          this.targetPaymentTypesLoadFailed.set(true);
        },
      });
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.isSubmitting()) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValues = this.form.getRawValue();
    const name = formValues.name.trim();
    if (!name) {
      this.form.markAllAsTouched();
      return;
    }

    const typeId = formValues.type_id ? Number(formValues.type_id) : null;
    const accountId = formValues.account_id ? Number(formValues.account_id) : null;
    const useDaily = Boolean(formValues.use_for_daily_transaction_and_product_sale);
    const isAuto = Boolean(formValues.is_auto_transfer);
    const autoTargetId = isAuto && formValues.auto_transfer_to_payment_type_id
      ? Number(formValues.auto_transfer_to_payment_type_id)
      : null;
    const autoInterval = isAuto && formValues.auto_transfer_interval_hours
      ? Number(formValues.auto_transfer_interval_hours)
      : 1;
    const autoStartDt = isAuto ? this.formatToBackendDateTime(formValues.auto_transfer_start_datetime) : null;

    if (this.paymentType) {
      const payload: UpdateFuelStationPaymentTypeRequest = {
        res_id: this.paymentType.id,
      };
      let hasChanges = false;
      const originalName = String(this.originalData?.name ?? this.paymentType.name ?? '').trim();
      if (name !== originalName) {
        payload.name = name;
        hasChanges = true;
      }
      const originalTypeId = (this.originalData?.type_id ?? this.paymentType.type_id)
        ? Number(this.originalData?.type_id ?? this.paymentType.type_id)
        : null;
      if (typeId !== originalTypeId) {
        payload.type_id = typeId;
        hasChanges = true;
      }
      const originalAccountId = (this.originalData?.account_id ?? this.paymentType.account_id) ? Number(this.originalData?.account_id ?? this.paymentType.account_id) : null;
      if (accountId !== originalAccountId) {
        payload.account_id = accountId ?? 0;
        hasChanges = true;
      }
      const originalUseDaily = (this.originalData?.use_for_daily_transaction_and_product_sale ?? this.paymentType.use_for_daily_transaction_and_product_sale) !== false;
      if (useDaily !== originalUseDaily) {
        payload.use_for_daily_transaction_and_product_sale = useDaily;
        hasChanges = true;
      }

      const originalIsAuto = Boolean(this.originalData?.is_auto_transfer ?? this.paymentType.is_auto_transfer);
      if (isAuto !== originalIsAuto) {
        payload.is_auto_transfer = isAuto;
        hasChanges = true;
      }

      const originalTargetId = (this.originalData?.auto_transfer_to_payment_type_id ?? this.paymentType.auto_transfer_to_payment_type_id)
        ? Number(this.originalData?.auto_transfer_to_payment_type_id ?? this.paymentType.auto_transfer_to_payment_type_id)
        : null;
      if (autoTargetId !== originalTargetId) {
        payload.auto_transfer_to_payment_type_id = autoTargetId;
        hasChanges = true;
      }

      const originalInterval = (this.originalData?.auto_transfer_interval_hours ?? this.paymentType.auto_transfer_interval_hours)
        ? Number(this.originalData?.auto_transfer_interval_hours ?? this.paymentType.auto_transfer_interval_hours)
        : 1;
      if (autoInterval !== originalInterval) {
        payload.auto_transfer_interval_hours = autoInterval;
        hasChanges = true;
      }

      const originalStartDt = this.formatToBackendDateTime(this.formatForDateTimeLocal(this.originalData?.auto_transfer_start_datetime ?? this.paymentType.auto_transfer_start_datetime));
      if (autoStartDt !== originalStartDt) {
        payload.auto_transfer_start_datetime = autoStartDt;
        hasChanges = true;
      }

      if (!hasChanges) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.submitUpdate(payload);
      return;
    }

    this.submitCreate({
      name,
      type_id: typeId,
      account_id: accountId,
      use_for_daily_transaction_and_product_sale: useDaily,
      is_auto_transfer: isAuto,
      auto_transfer_to_payment_type_id: autoTargetId,
      auto_transfer_interval_hours: autoInterval,
      auto_transfer_start_datetime: autoStartDt,
    });
  }

  private submitCreate(payload: CreateFuelStationPaymentTypeRequest): void {
    this.isSubmitting.set(true);
    this.paymentTypeService.createFuelStationPaymentType(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to create payment method');
          return;
        }
        this.toastService.success(response.message?.trim() || 'Payment method created successfully');
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to create payment method');
      },
    });
  }

  private submitUpdate(payload: UpdateFuelStationPaymentTypeRequest): void {
    if (!this.isUpdateDirty()) return;

    this.isSubmitting.set(true);
    this.paymentTypeService.updateFuelStationPaymentType(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to update payment method');
          return;
        }
        this.toastService.success(response.message?.trim() || 'Payment method updated successfully');
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to update payment method');
      },
    });
  }

  private patchForm(paymentType: FuelStationPaymentTypeListItem): void {
    const accId = paymentType.account_id ? Number(paymentType.account_id) : null;
    const typeId = paymentType.type_id ? Number(paymentType.type_id) : null;
    const isAuto = Boolean(paymentType.is_auto_transfer);
    const targetId = paymentType.auto_transfer_to_payment_type_id ? Number(paymentType.auto_transfer_to_payment_type_id) : null;
    const intervalHours = paymentType.auto_transfer_interval_hours ? Number(paymentType.auto_transfer_interval_hours) : 1;
    const startDt = this.formatForDateTimeLocal(paymentType.auto_transfer_start_datetime);

    this.form.reset({
      name: String(paymentType.name ?? '').trim(),
      type_id: typeId,
      account_id: accId,
      use_for_daily_transaction_and_product_sale: paymentType.use_for_daily_transaction_and_product_sale !== false,
      is_auto_transfer: isAuto,
      auto_transfer_to_payment_type_id: targetId,
      auto_transfer_interval_hours: intervalHours,
      auto_transfer_start_datetime: startDt,
    });
    if (paymentType.type_name) {
      this.typeLabel.set(paymentType.type_name);
    }
    if (paymentType.account_name) {
      const label = paymentType.account_code
        ? `${paymentType.account_code} - ${paymentType.account_name}`
        : paymentType.account_name;
      this.accountLabel.set(label);
    }
    if (paymentType.auto_transfer_to_payment_type_name) {
      this.targetPaymentTypeLabel.set(paymentType.auto_transfer_to_payment_type_name);
    }
    this.resolveTypeLabel();
    this.resolveAccountLabel();
    this.resolveTargetPaymentTypeLabel();
    this.formRevision.update((revision) => revision + 1);
  }

  private resolveTypeLabel(): void {
    const currentId = this.form.controls.type_id.value;
    if (!currentId) return;
    const match = this.masterTypes().find((t) => Number(t.id) === Number(currentId));
    if (match) {
      this.typeLabel.set(match.name);
    }
  }

  private resolveAccountLabel(): void {
    const currentId = this.form.controls.account_id.value;
    if (!currentId) return;
    const match = this.accounts().find((a) => Number(a.id) === Number(currentId));
    if (match) {
      this.accountLabel.set(`${match.code} - ${match.name}`);
    }
  }

  private resolveTargetPaymentTypeLabel(): void {
    const currentId = this.form.controls.auto_transfer_to_payment_type_id.value;
    if (!currentId) return;
    const match = this.targetPaymentTypes().find((t) => Number(t.id) === Number(currentId));
    if (match) {
      this.targetPaymentTypeLabel.set(match.name);
    }
  }

  private formatForDateTimeLocal(dtStr?: string | null): string {
    if (!dtStr) return '';
    return toDateTimeLocalValue(dtStr);
  }

  private formatToBackendDateTime(localStr?: string | null): string | null {
    if (!localStr || !String(localStr).trim()) return null;
    const utcIso = convertLocalDateTimeToUtc(localStr);
    if (!utcIso) return null;
    return utcIso.replace('T', ' ').replace(/\.\d+Z$/, '').replace('Z', '');
  }
}
