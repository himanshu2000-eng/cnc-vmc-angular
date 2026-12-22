import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { CustomerService } from '../../customer.service';
import { SubscriptionService } from '../../../subscription/subscription.service';
import { ToastService } from '../../../../core/services/toast.service';
import { AccountPaymentListItem, CreateAccountPaymentRequest, UpdateAccountPaymentRequest } from '../../customer.model';
import { IdName } from '../../../../core/models/common.model';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { AdminPaymentTypeListItem } from '../../../master-data/pages/payment-methods/payment-methods.model';
import { AdminPaymentMethodsService } from '../../../master-data/pages/payment-methods/payment-methods.service';
import { toApiDate } from '../../../../shared/utils/date.util';

@Component({
  selector: 'app-add-update-payment',
  templateUrl: './add-update-payment.component.html',
  styleUrl: './add-update-payment.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUpdatePaymentComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly customerService = inject(CustomerService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly paymentMethodsService = inject(AdminPaymentMethodsService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() payment: AccountPaymentListItem | null = null;
  @Input() preselectedDealerId: number | null = null;
  @Input() preselectedDealerName = '';
  @Input() lockDealer = false;
  @Input() createPosted = false;
  @Input() invoices: Array<{ move_id: number; amount: number }> = [];

  readonly isSubmitting = signal(false);
  readonly isDealersLoading = signal(false);
  readonly isPaymentTypesLoading = signal(false);
  readonly paymentTypesLoadFailed = signal(false);
  readonly dealers = signal<IdName[]>([]);
  readonly paymentTypes = signal<AdminPaymentTypeListItem[]>([]);

  readonly form = this.formBuilder.group({
    mobile_user_id: [null as number | null, [Validators.required, Validators.min(1)]],
    payment_type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    payment_date: [this.getToday(), Validators.required],
    amount: [0, [Validators.required, Validators.min(0)]],
    is_out: [false, Validators.required],
  });

  private originalData = this.form.getRawValue();

  readonly dealerOptions = computed<CommonDropdownOption[]>(() =>
    this.dealers().map((dealer) => ({ id: dealer.id, name: dealer.name })),
  );

  readonly paymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTypes().map((paymentType) => ({ id: paymentType.id, name: paymentType.name })),
  );

  get isEditMode(): boolean {
    return this.payment !== null;
  }

  get isDirectInvoiceOrBillPayment(): boolean {
    return this.createPosted || (Array.isArray(this.invoices) && this.invoices.length > 0);
  }

  get selectedDealerLabel(): string {
    return (
      this.dealers().find((dealer) => dealer.id === Number(this.form.controls.mobile_user_id.value))?.name ??
      (this.preselectedDealerName.trim() || this.payment?.mobile_user_name || '')
    );
  }

  get selectedPaymentTypeLabel(): string {
    const selectedId = Number(this.form.controls.payment_type_id.value);
    return this.paymentTypes().find((paymentType) => paymentType.id === selectedId)?.name ??
      (this.payment?.payment_type_name || '');
  }

  ngOnInit(): void {
    if (this.payment) {
      this.form.patchValue({
        mobile_user_id: this.payment.mobile_user_id ?? null,
        payment_type_id: this.payment.payment_type_id ?? null,
        payment_date: this.payment.payment_date ?? this.getToday(),
        amount: this.commonHelper.toNumber(this.payment.amount),
        is_out: this.payment.is_out === true,
      });
      this.originalData = this.form.getRawValue();
    } else {
      const dealerId = this.commonHelper.toPositiveNumber(this.preselectedDealerId);
      if (dealerId !== null) {
        this.form.controls.mobile_user_id.setValue(dealerId);
      }
    }

    this.loadDealers();
    this.loadPaymentTypes();
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  retryLoadPaymentTypes(): void {
    this.loadPaymentTypes();
  }

  submit(): void {
    if (this.isSubmitting()) return;
    this.form.markAllAsTouched();

    if (this.payment) {
      const value = this.form.getRawValue();
      const original = this.originalData;
      const updatePayload: Partial<UpdateAccountPaymentRequest> = { id: this.payment.id };
      let hasChanges = false;

      if (value.mobile_user_id !== original.mobile_user_id) {
        updatePayload.mobile_user_id = Number(value.mobile_user_id);
        hasChanges = true;
      }
      if (value.payment_type_id !== original.payment_type_id) {
        updatePayload.payment_type_id = Number(value.payment_type_id);
        hasChanges = true;
      }
      if (value.payment_date !== original.payment_date) {
        updatePayload.payment_date = value.payment_date || this.getToday();
        hasChanges = true;
      }
      if (this.commonHelper.toNumber(value.amount) !== this.commonHelper.toNumber(original.amount)) {
        updatePayload.amount = this.commonHelper.toNumber(value.amount);
        hasChanges = true;
      }
      if (value.is_out !== original.is_out) {
        updatePayload.is_out = Boolean(value.is_out);
        hasChanges = true;
      }

      if (!hasChanges) {
        this.toastService.info('No changes detected');
        this.activeModal.dismiss();
        return;
      }

      this.savePayment(this.customerService.updateAccountPayment(updatePayload as UpdateAccountPaymentRequest));
      return;
    }

    const payload = this.createPayload();
    if (!payload) return;

    let request: Observable<{ status: boolean; message?: string }>;
    if (this.isDirectInvoiceOrBillPayment) {
      request = this.customerService.createPostedAccountPayment(payload);
    } else {
      request = this.customerService.createAccountPayment(payload);
    }

    this.savePayment(request);
  }

  private savePayment(request: Observable<{ status: boolean; message?: string }>): void {
    this.isSubmitting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to save payment');
          return;
        }

        this.toastService.success(
          response.message?.trim() || `Payment ${this.payment ? 'updated' : 'created'} successfully`,
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to save payment');
      },
    });
  }

  private loadDealers(): void {
    this.isDealersLoading.set(true);
    this.subscriptionService.getMobileUserDropdown({}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isDealersLoading.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to load customers');
          return;
        }

        this.dealers.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        this.isDealersLoading.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to load customers');
      },
    });
  }

  private loadPaymentTypes(): void {
    this.isPaymentTypesLoading.set(true);
    this.paymentTypesLoadFailed.set(false);
    this.paymentMethodsService.getAdminPaymentTypeDropdown().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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
        if (!this.form.controls.payment_type_id.value) {
          const defaultPaymentType = paymentTypes.find(
            (paymentType) => paymentType.type_code?.toLowerCase() === 'cash' || paymentType.name?.toLowerCase() === 'cash',
          );
          if (defaultPaymentType) this.form.controls.payment_type_id.setValue(defaultPaymentType.id);
        }
      },
      error: (error: Error) => {
        this.isPaymentTypesLoading.set(false);
        this.paymentTypesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load payment types');
      },
    });
  }

  private createPayload(): CreateAccountPaymentRequest | null {
    const value = this.form.getRawValue();
    const mobileUserId = Number(value.mobile_user_id);
    const paymentTypeId = Number(value.payment_type_id);
    if (!Number.isFinite(mobileUserId) || mobileUserId <= 0 || !Number.isFinite(paymentTypeId) || paymentTypeId <= 0) return null;

    return {
      mobile_user_id: mobileUserId,
      payment_date: value.payment_date || this.getToday(),
      amount: this.commonHelper.toNumber(value.amount),
      payment_type_id: paymentTypeId,
      state: this.payment?.state?.trim() || 'posted',
      is_out: this.isDirectInvoiceOrBillPayment ? false : Boolean(value.is_out),
      invoices: (this.invoices && this.invoices.length > 0) ? this.invoices : [],
    };
  }

  private getValidOptions<T extends { id: number; name: string }>(
    options: T[] | null | undefined,
  ): T[] {
    if (!Array.isArray(options)) return [];
    return options.filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()));
  }

  private getToday(): string {
    return toApiDate(new Date());
  }
}
