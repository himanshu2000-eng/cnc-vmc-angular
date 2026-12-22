import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { VendorAccountPaymentListItem, VendorDropdownItem } from '../../vendor.model';
import { VendorService } from '../../vendor.service';
import { CustomerService } from '../../../customer/customer.service';
import { CreateAccountPaymentRequest, UpdateAccountPaymentRequest } from '../../../customer/customer.model';
import { AdminPaymentTypeListItem } from '../../../master-data/pages/payment-methods/payment-methods.model';
import { AdminPaymentMethodsService } from '../../../master-data/pages/payment-methods/payment-methods.service';
import { toApiDate } from '../../../../shared/utils/date.util';

@Component({
  selector: 'app-add-update-vendor-payment',
  templateUrl: './add-update-vendor-payment.component.html',
  styleUrl: './add-update-vendor-payment.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUpdateVendorPaymentComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly customerService = inject(CustomerService);
  private readonly paymentMethodsService = inject(AdminPaymentMethodsService);
  private readonly vendorService = inject(VendorService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() payment: VendorAccountPaymentListItem | null = null;
  @Input() preselectedVendorId: number | null = null;
  @Input() preselectedVendorName = '';
  @Input() lockVendor = false;
  @Input() createPosted = false;
  @Input() invoices: Array<{ move_id: number; amount: number }> = [];

  readonly isSubmitting = signal(false);
  readonly isVendorsLoading = signal(false);
  readonly isPaymentTypesLoading = signal(false);
  readonly paymentTypesLoadFailed = signal(false);
  readonly vendors = signal<VendorDropdownItem[]>([]);
  readonly vendorsLoadFailed = signal(false);
  readonly paymentTypes = signal<AdminPaymentTypeListItem[]>([]);

  readonly form = this.formBuilder.group({
    mobile_user_id: [null as number | null, [Validators.required, Validators.min(1)]],
    payment_type_id: [null as number | null, [Validators.required, Validators.min(1)]],
    payment_date: [this.getToday(), Validators.required],
    amount: [0, [Validators.required, Validators.min(0)]],
    is_out: [true, Validators.required],
  });

  private originalData: CreateAccountPaymentRequest | null = null;

  readonly vendorOptions = computed<CommonDropdownOption[]>(() =>
    this.vendors().filter((vendor) => Number(vendor.id) > 0 && Boolean(vendor.name?.trim()))
      .map((vendor) => ({ id: vendor.id, name: vendor.name!.trim() })),
  );

  readonly paymentTypeOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTypes().map((paymentType) => ({ id: paymentType.id, name: paymentType.name })),
  );

  get isEditMode(): boolean { return this.payment !== null; }

  get isDirectInvoiceOrBillPayment(): boolean {
    return this.createPosted || (Array.isArray(this.invoices) && this.invoices.length > 0);
  }

  get selectedVendorLabel(): string {
    const vendorId = Number(this.form.controls.mobile_user_id.value);
    return this.vendorOptions().find((vendor) => Number(vendor.id) === vendorId)?.name ??
      (this.preselectedVendorName.trim() || this.payment?.mobile_user_name || '');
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
        is_out: this.payment.is_out !== false,
      });
      this.originalData = this.createPayload();
    } else {
      const vendorId = this.commonHelper.toPositiveNumber(this.preselectedVendorId);
      if (vendorId !== null) {
        this.form.controls.mobile_user_id.setValue(vendorId);
      }
    }
    this.loadVendors();
    this.loadPaymentTypes();
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  retryLoadVendors(): void { this.loadVendors(); }
  retryLoadPaymentTypes(): void { this.loadPaymentTypes(); }

  submit(): void {
    if (this.isSubmitting()) return;
    this.form.markAllAsTouched();
    const payload = this.createPayload();
    if (!payload) return;

    const paymentId = Number(this.payment?.id);
    const paymentName = this.payment?.name?.trim();
    let request: Observable<{ status: boolean; message?: string }>;
    if (this.payment && Number.isFinite(paymentId) && paymentId > 0 && paymentName) {
      const original = this.originalData;
      const updatePayload: Partial<UpdateAccountPaymentRequest> = { id: paymentId };
      if (payload.mobile_user_id !== original?.mobile_user_id) updatePayload.mobile_user_id = payload.mobile_user_id;
      if (payload.payment_type_id !== original?.payment_type_id) updatePayload.payment_type_id = payload.payment_type_id;
      if (payload.payment_date !== original?.payment_date) updatePayload.payment_date = payload.payment_date;
      if (payload.amount !== original?.amount) updatePayload.amount = payload.amount;
      if (payload.is_out !== original?.is_out) updatePayload.is_out = payload.is_out;
      if (Object.keys(updatePayload).length === 1) {
        this.toastService.info('No changes detected');
        this.activeModal.dismiss();
        return;
      }
      request = this.customerService.updateAccountPayment(updatePayload as UpdateAccountPaymentRequest);
    } else if (this.isDirectInvoiceOrBillPayment) {
      request = this.customerService.createPostedAccountPayment(payload);
    } else {
      request = this.customerService.createAccountPayment(payload);
    }

    this.saveVendorPayment(request);
  }

  private saveVendorPayment(request: Observable<{ status: boolean; message?: string }>): void {
    this.isSubmitting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(response.message?.trim() || 'Failed to save vendor payment');
          return;
        }
        this.toastService.success(response.message?.trim() || `Vendor payment ${this.payment ? 'updated' : 'created'} successfully`);
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || 'Failed to save vendor payment');
      },
    });
  }

  private loadVendors(): void {
    this.isVendorsLoading.set(true);
    this.vendorsLoadFailed.set(false);
    this.vendorService.getVendorDropdownList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isVendorsLoading.set(false);
        if (response.status === false) {
          this.vendorsLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load vendors');
          return;
        }
        this.vendors.set(Array.isArray(response.data) ? response.data : []);
      },
      error: (error: Error) => {
        this.isVendorsLoading.set(false);
        this.vendorsLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load vendors');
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
    if (this.form.invalid || !Number.isFinite(mobileUserId) || mobileUserId <= 0 || !Number.isFinite(paymentTypeId) || paymentTypeId <= 0) return null;

    return {
      mobile_user_id: mobileUserId,
      payment_date: value.payment_date || this.getToday(),
      amount: this.commonHelper.toNumber(value.amount),
      payment_type_id: paymentTypeId,
      state: this.payment?.state?.trim() || 'posted',
      is_out: this.isDirectInvoiceOrBillPayment ? true : Boolean(value.is_out),
      invoices: (this.invoices && this.invoices.length > 0) ? this.invoices : [],
    };
  }

  private getToday(): string {
    return toApiDate(new Date());
  }
}
