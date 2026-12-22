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
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../../../../../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../../../../../../../shared/components/common-dropdown/common-dropdown.component';
import { ClientVendorPaymentListItem, UpdateClientAccountPaymentRequest } from '../../../../../../../../../../modules/client-vendor/client-vendor.model';
import { ClientVendorService } from '../../../../../../../../../../modules/client-vendor/client-vendor.service';
import { ClientCustomerService } from '../../../../../../../../../../modules/client-customer/client-customer.service';
import { ShiftDebitInvoicesTabService } from '../shift-debit-invoices-tab.service';
import { CreateClientAccountPaymentRequest } from '../shift-debit-invoices-tab.model';
import { FuelStationPaymentTypeListItem } from '../../../../../../../../../../modules/configuration/payment-type.component/payment-type.model';
import { PaymentTypeService } from '../../../../../../../../../../modules/configuration/payment-type.component/payment-type.service';
import { toApiDate } from '../../../../../../../../../../shared/utils/date.util';
import { SharedModule } from '../../../../../../../../../../shared/shared.module';

@Component({
  selector: 'app-add-update-client-payment',
  templateUrl: './add-update-client-payment.component.html',
  styleUrl: './add-update-client-payment.component.scss',
  standalone: true,
  imports: [CommonModule, SharedModule],
  providers: [PaymentTypeService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUpdateClientPaymentComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly debitInvoicesService = inject(ShiftDebitInvoicesTabService);
  private readonly clientVendorService = inject(ClientVendorService);
  private readonly clientCustomerService = inject(ClientCustomerService);
  private readonly paymentTypeService = inject(PaymentTypeService);

  @Input() title = 'Create Payment';
  @Input() userLabel = 'Customer';
  @Input() isVendor = false;
  @Input() payment: ClientVendorPaymentListItem | null = null;
  @Input() customOptions: CommonDropdownOption[] | null = null;
  @Input() preselectedCustomerId: number | null = null;
  @Input() preselectedCustomerName = '';
  @Input() lockCustomer = false;
  @Input() shiftId: number | null = null;
  @Input() createPosted = false;
  @Input() invoices: Array<{ move_id: number; amount: number }> = [];

  readonly isSubmitting = signal(false);
  readonly isCustomersLoading = signal(false);
  readonly isPaymentTypesLoading = signal(false);
  readonly paymentTypesLoadFailed = signal(false);
  readonly customers = signal<CommonDropdownOption[]>([]);
  readonly paymentTypes = signal<FuelStationPaymentTypeListItem[]>([]);

  readonly form = this.formBuilder.group({
    mobile_user_id: [null as number | null, [Validators.required, Validators.min(1)]],
    payment_type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    payment_date: [this.getToday(), Validators.required],
    amount: [0, [Validators.required, Validators.min(0)]],
    is_out: [false, Validators.required],
  });

  private originalData = this.form.getRawValue();

  readonly customerOptions = computed<CommonDropdownOption[]>(() => this.customers());
  readonly paymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTypes().map((paymentType) => ({ id: paymentType.id, name: paymentType.name })),
  );

  get isEditMode(): boolean {
    return this.payment !== null;
  }

  get isDirectInvoiceOrBillPayment(): boolean {
    return this.createPosted || (Array.isArray(this.invoices) && this.invoices.length > 0);
  }

  get selectedCustomerLabel(): string {
    return (
      this.customers().find((customer) => customer.id === Number(this.form.controls.mobile_user_id.value))
        ?.name ??
      (this.preselectedCustomerName.trim() || this.payment?.mobile_user_name?.trim() || '')
    );
  }

  get selectedPaymentTypeLabel(): string {
    const selectedId = Number(this.form.controls.payment_type_id.value);
    return this.paymentTypes().find((paymentType) => paymentType.id === selectedId)?.name ?? '';
  }

  get submitLabel(): string {
    if (this.isSubmitting()) {
      return this.isEditMode ? 'Updating...' : 'Creating...';
    }
    return this.title;
  }

  ngOnInit(): void {
    const defaultIsOut = this.isVendor ? true : false;
    if (this.payment) {
      this.form.patchValue({
        mobile_user_id: this.toPositiveNumber(this.payment.mobile_user_id),
        payment_type_id: this.toPositiveNumber(this.payment.payment_type_id),
        payment_date: this.payment.payment_date || this.getToday(),
        amount: this.toNumber(this.payment.amount),
        is_out: this.payment.is_out != null ? Boolean(this.payment.is_out) : defaultIsOut,
      });
      this.originalData = this.form.getRawValue();
    } else {
      this.form.controls.is_out.setValue(defaultIsOut);
      const customerId = this.toPositiveNumber(this.preselectedCustomerId);
      if (customerId !== null) {
        this.form.controls.mobile_user_id.setValue(customerId);
      }
    }

    if (this.customOptions && this.customOptions.length > 0) {
      this.customers.set(this.customOptions);
    } else if (this.isVendor) {
      this.loadVendors();
    } else {
      this.loadCustomers();
    }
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

    if (this.payment) {
      const value = this.form.getRawValue();
      const original = this.originalData;
      const updatePayload: UpdateClientAccountPaymentRequest = { id: Number(this.payment.id) };
      let hasChanges = false;

      if (value.mobile_user_id !== original.mobile_user_id) {
        updatePayload.mobile_user_id = value.mobile_user_id;
        hasChanges = true;
      }
      if (value.payment_type_id !== original.payment_type_id) {
        updatePayload.payment_type_id = value.payment_type_id;
        hasChanges = true;
      }
      if (value.payment_date !== original.payment_date) {
        updatePayload.payment_date = value.payment_date || this.getToday();
        hasChanges = true;
      }
      if (this.toNumber(value.amount) !== this.toNumber(original.amount)) {
        updatePayload.amount = this.toNumber(value.amount);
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

      this.savePayment(this.isVendor
        ? this.clientVendorService.updateClientAccountPayment(updatePayload)
        : this.clientCustomerService.updateClientAccountPayment(updatePayload));
      return;
    }

    const payload = this.createPayload();
    if (!payload) {
      this.form.markAllAsTouched();
      return;
    }

    let request: Observable<{ status: boolean; message?: string }>;

    if (this.isDirectInvoiceOrBillPayment) {
      request = this.clientCustomerService.createClientPostedAccountPayment(payload);
    } else if (this.isVendor) {
      request = this.debitInvoicesService.createClientAccountPayment(payload);
    } else {
      request = this.clientCustomerService.createClientAccountPayment(payload);
    }

    this.savePayment(request);
  }

  private savePayment(request: Observable<{ status: boolean; message?: string }>): void {
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to save payment');
          return;
        }
        this.toastService.success(
          response.message?.trim() || `Payment ${this.isEditMode ? 'updated' : 'created'} successfully`,
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to save payment');
      },
    });
  }

  private loadCustomers(): void {
    this.isCustomersLoading.set(true);
    this.debitInvoicesService
      .getFuelStationCustomers()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isCustomersLoading.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to load customers');
            return;
          }
          this.customers.set(this.getValidOptions(response.data));
        },
        error: (error: Error) => {
          this.isCustomersLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load customers');
        },
      });
  }

  private loadVendors(): void {
    this.isCustomersLoading.set(true);
    this.clientVendorService
      .getVendorDropdownList()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isCustomersLoading.set(false);
          if (response.status === false) {
            this.toastService.error(response.message?.trim() || 'Failed to load vendors');
            return;
          }
          this.customers.set(this.getValidOptions(response.data));
        },
        error: (error: Error) => {
          this.isCustomersLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load vendors');
        },
      });
  }

  private loadPaymentTypes(): void {
    this.isPaymentTypesLoading.set(true);
    this.paymentTypesLoadFailed.set(false);
    this.paymentTypeService
      .getPaymentTypesList({ page: 1, limit: 80 })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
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

  private createPayload(): CreateClientAccountPaymentRequest | null {
    const value = this.form.getRawValue();
    const mobileUserId = Number(value.mobile_user_id);
    const paymentTypeId = Number(value.payment_type_id);
    if (
      !Number.isFinite(mobileUserId) || mobileUserId <= 0 ||
      !Number.isFinite(paymentTypeId) || paymentTypeId <= 0
    ) return null;

    const isOutValue = this.isDirectInvoiceOrBillPayment
      ? Boolean(this.isVendor)
      : Boolean(value.is_out);

    return {
      mobile_user_id: mobileUserId,
      payment_date: value.payment_date || this.getToday(),
      amount: this.toNumber(value.amount),
      payment_type_id: paymentTypeId,
      state: this.payment?.state || 'posted',
      is_out: isOutValue,
      invoices: (this.invoices && this.invoices.length > 0)
        ? this.invoices
        : (this.payment?.invoices ?? []).map((invoice) => ({
            move_id: invoice.move_id,
            amount: this.toNumber(invoice.amount ?? invoice.allocated_amount),
          })),
      shift_id: this.toPositiveNumber(this.shiftId),
    };
  }

  private getValidOptions(
    options: Array<{ id: number; name: string; mobile_number?: string | null }> | null | undefined,
  ): CommonDropdownOption[] {
    if (!Array.isArray(options)) return [];
    return options
      .filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()))
      .map((option) => ({
        id: option.id,
        name: option.name.trim(),
        subtitle: option.mobile_number?.trim() || undefined,
      }));
  }

  private getToday(): string {
    return toApiDate(new Date());
  }

  private toPositiveNumber(value: number | null | undefined): number | null {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : null;
  }

  private toNumber(value: number | string | null | undefined): number {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }
}
