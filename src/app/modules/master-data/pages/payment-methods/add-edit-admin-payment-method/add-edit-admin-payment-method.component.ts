import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../core/services/toast.service';
import {
  AdminPaymentTypeListItem,
  CreateAdminPaymentTypeRequest,
  PaymentTypeMasterOption,
  UpdateAdminPaymentTypeRequest,
} from '../payment-methods.model';
import { AdminPaymentMethodsService } from '../payment-methods.service';
import { CommonDropdownOption } from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../../shared/services/common-helper.service';
import { AdminAccountDropdownItem } from '../../../../settings/pages/account-settings/account-settings.model';

@Component({
  selector: 'app-add-edit-admin-payment-method',
  standalone: false,
  templateUrl: './add-edit-admin-payment-method.component.html',
  styleUrl: './add-edit-admin-payment-method.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditAdminPaymentMethodComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly paymentMethodsService = inject(AdminPaymentMethodsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() paymentMethod: AdminPaymentTypeListItem | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly accountLabel = signal<string | null>(null);
  private readonly accounts = signal<AdminAccountDropdownItem[]>([]);

  readonly isTypesLoading = signal(false);
  readonly typesLoadFailed = signal(false);
  readonly typeLabel = signal<string | null>(null);
  private readonly masterTypes = signal<PaymentTypeMasterOption[]>([]);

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

  readonly form = this.formBuilder.group({
    name: ['', [Validators.required, Validators.minLength(1)]],
    type_id: [null as number | null, [Validators.required]],
    account_id: [null as number | null],
  });

  readonly isUpdateDirty = computed(() => {
    this.formRevision();
    if (!this.paymentMethod) return false;
    const formValues = this.form.getRawValue();
    const currentAccountId = this.commonHelper.toPositiveNumber(formValues.account_id);
    const originalAccountId = this.commonHelper.toPositiveNumber(this.paymentMethod.account_id);
    const currentTypeId = this.commonHelper.toPositiveNumber(formValues.type_id);
    const originalTypeId = this.commonHelper.toPositiveNumber(this.paymentMethod.type_id);
    return (
      formValues.name.trim() !== String(this.paymentMethod.name ?? '').trim() ||
      currentTypeId !== originalTypeId ||
      currentAccountId !== originalAccountId
    );
  });

  get isEditMode(): boolean {
    return this.paymentMethod !== null;
  }

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((revision) => revision + 1);
    });
  }

  ngOnInit(): void {
    this.loadTypes();
    this.loadAccounts();
    if (!this.paymentMethod) return;
    this.originalData = JSON.parse(JSON.stringify(this.paymentMethod));
    this.patchForm(this.paymentMethod);
  }

  loadTypes(): void {
    this.isTypesLoading.set(true);
    this.typesLoadFailed.set(false);

    this.paymentMethodsService
      .getPaymentTypeMasterDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTypesLoading.set(false);
          if (response.status === false) {
            this.typesLoadFailed.set(true);
            return;
          }
          this.masterTypes.set(response.data ?? []);
          this.resolveTypeLabel();
        },
        error: () => {
          this.isTypesLoading.set(false);
          this.typesLoadFailed.set(true);
        },
      });
  }

  loadAccounts(): void {
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);

    this.paymentMethodsService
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

    const accountId = formValues.account_id ? Number(formValues.account_id) : null;

    if (this.paymentMethod) {
      const paymentMethodId = this.commonHelper.getRecordId(this.paymentMethod.id);
      if (paymentMethodId === null) {
        this.toastService.error('Payment method ID not found');
        return;
      }

      if (!this.isUpdateDirty()) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      const updatePayload: UpdateAdminPaymentTypeRequest = {
        res_id: paymentMethodId,
      };

      const origName = String(this.originalData?.name ?? this.paymentMethod.name ?? '').trim();
      if (name !== origName) {
        updatePayload.name = name;
      }

      const origTypeId = this.commonHelper.toPositiveNumber(this.originalData?.type_id ?? this.paymentMethod.type_id);
      const currentTypeId = this.commonHelper.toPositiveNumber(formValues.type_id);
      if (currentTypeId !== origTypeId && currentTypeId !== null) {
        updatePayload.type_id = currentTypeId;
      }

      const originalAccountId = this.commonHelper.toPositiveNumber(this.originalData?.account_id ?? this.paymentMethod.account_id);
      const currentAccountId = this.commonHelper.toPositiveNumber(formValues.account_id);
      if (currentAccountId !== originalAccountId) {
        updatePayload.account_id = currentAccountId || 0;
      }

      if (Object.keys(updatePayload).length <= 1) {
        this.toastService.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.submitUpdate(updatePayload);
      return;
    }

    this.submitCreate({
      name,
      type_id: Number(formValues.type_id),
      account_id: accountId,
    });
  }

  private submitCreate(payload: CreateAdminPaymentTypeRequest): void {
    this.isSubmitting.set(true);
    this.paymentMethodsService
      .createPaymentMethod(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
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

  private submitUpdate(payload: UpdateAdminPaymentTypeRequest): void {
    this.isSubmitting.set(true);
    this.paymentMethodsService
      .updatePaymentMethod(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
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

  private patchForm(paymentMethod: AdminPaymentTypeListItem): void {
    const accId = this.commonHelper.toPositiveNumber(paymentMethod.account_id);
    const typeId = this.commonHelper.toPositiveNumber(paymentMethod.type_id);
    this.form.reset({
      name: String(paymentMethod.name ?? '').trim(),
      type_id: typeId,
      account_id: accId,
    });
    if (paymentMethod.account_name) {
      const label = paymentMethod.account_code
        ? `${paymentMethod.account_code} - ${paymentMethod.account_name}`
        : paymentMethod.account_name;
      this.accountLabel.set(label);
    }
    if (paymentMethod.type_name) {
      this.typeLabel.set(paymentMethod.type_name);
    }
    this.resolveAccountLabel();
    this.resolveTypeLabel();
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
}
