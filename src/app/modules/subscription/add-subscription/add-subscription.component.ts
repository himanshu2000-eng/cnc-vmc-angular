import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { IndustryService } from '../../../core/services/industry.service';
import { ToastService } from '../../../core/services/toast.service';
import { IdName } from '../../../core/models/common.model';
import { toDateInputValue } from '../../../shared/utils/date.util';
import { CommonDropdownOption, CommonDropdownValue } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../shared/services/common-helper.service';
import {
  CreateSubscriptionRequest, ServiceProductDropdownItem, SubscriptionFormData, SubscriptionLine,
  SubscriptionListItem, SubscriptionMutationResponse, TaxDropdownItem, UpdateSubscriptionRequest
} from '../subscription.model';
import { SubscriptionService } from '../subscription.service';

interface SubscriptionLineFormValue {
  id: number | string | null;
  product_id: number | string | null;
  product_name?: string | null;
  quantity: number | string | null;
  price: number | string | null;
  tax_ids: CommonDropdownValue[] | null;
  amount_untaxed: number | string | null;
  amount_tax: number | string | null;
  amount_total: number | string | null;
}

@Component({
  selector: 'app-add-subscription',
  standalone: false,
  templateUrl: './add-subscription.component.html',
  styleUrl: './add-subscription.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddSubscriptionComponent implements OnInit {
  // 1. Injected Dependencies
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly industryService = inject(IndustryService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  // 2. Inputs / Outputs
  @Input() subscription: SubscriptionListItem | null = null;

  // 3. Signals & State Variables
  private customerIdForStations: number | null = null;
  private industryRequestId = 0;

  readonly isSubmitting = signal(false);
  readonly isIndustriesLoading = signal(false);
  readonly isMobileUsersLoading = signal(false);
  readonly industriesLoadFailed = signal(false);
  readonly mobileUsersLoadFailed = signal(false);
  readonly industries = signal<IdName[]>([]);
  readonly mobileUsers = signal<IdName[]>([]);
  readonly serviceProducts = signal<ServiceProductDropdownItem[]>([]);
  readonly taxes = signal<TaxDropdownItem[]>([]);
  readonly taxIncluded = signal(true);
  readonly isServiceProductsLoading = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly serviceProductsLoadFailed = signal(false);
  readonly taxesLoadFailed = signal(false);

  readonly productDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.serviceProducts().map((product) => ({
      id: product.id,
      name: product.name,
      subtitle: this.formatAmount(product.price),
    })),
  );

  readonly taxDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.taxes().map((tax) => ({
      suffix: tax.is_vat === true ? '(VAT)' : undefined,
      id: tax.id,
      name: tax.name,
      subtitle: `${this.commonHelper.toNumber(tax.percentage)}%`,
    })),
  );

  readonly form = this.formBuilder.group({
    industry_id: [null as number | null, Validators.required],
    mobile_user_id: [null as number | null, Validators.required],
    start_date: [''],
    end_date: [''],
    is_invoice_cancelled: [false],
    lines: this.formBuilder.array([]),
  });

  readonly selectedIndustryId = toSignal(this.form.controls.industry_id.valueChanges, {
    initialValue: this.form.controls.industry_id.value,
  });

  readonly selectedMobileUserId = toSignal(this.form.controls.mobile_user_id.valueChanges, {
    initialValue: this.form.controls.mobile_user_id.value,
  });

  readonly selectedIndustryLabel = computed(() =>
    this.getSelectedOptionLabel(this.industries(), this.selectedIndustryId()),
  );

  readonly selectedMobileUserLabel = computed(() =>
    this.getSelectedOptionLabel(this.mobileUsers(), this.selectedMobileUserId()),
  );

  get lines(): FormArray {
    return this.form.controls.lines;
  }

  get isUpdateMode(): boolean {
    return this.subscription !== null;
  }

  ngOnInit(): void {
    if (this.isUpdateMode) {
      this.loadSubscriptionForm();
    } else {
      this.addLine();
    }
    this.loadMobileUsers();
    this.loadServiceProducts();
    this.loadTaxes();
    this.form.controls.mobile_user_id.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.onCustomerSelected(this.commonHelper.toNullableNumber(value));
    });
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  setTaxIncluded(included: boolean): void {
    if (this.taxIncluded() === included) return;
    this.taxIncluded.set(included);
    for (let index = 0; index < this.lines.length; index += 1) {
      this.recalculateLine(index);
    }
  }

  addLine(): void {
    const newLine = this.createLine();
    this.lines.push(newLine);
    this.recalculateLine(newLine);
  }

  removeLine(lineOrIndex: number | AbstractControl): void {
    const index = typeof lineOrIndex === 'number'
      ? lineOrIndex
      : this.lines.controls.indexOf(lineOrIndex);
    if (index >= 0 && index < this.lines.length) {
      this.lines.removeAt(index);
      this.lines.markAsTouched();
    }
  }

  onProductSelected(lineOrIndex: number | AbstractControl, value: CommonDropdownValue | null): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;
    const product = this.serviceProducts().find((item) => item.id === Number(value));
    if (!product) return;

    line.patchValue({
      product_name: product.name,
      price: product.price,
      amount_untaxed: product.price,
      tax_ids: this.commonHelper.getServiceProductTaxIds(product),
    });
    this.recalculateLine(line);
  }

  onTaxesSelected(lineOrIndex: number | AbstractControl, values: CommonDropdownValue[]): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;

    line.get('tax_ids')?.setValue(values.map(Number).filter((id) => id > 0));
    this.recalculateLine(line);
  }

  onPriceChanged(lineOrIndex: number | AbstractControl, value: string): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;

    line.get('price')?.setValue(value, { emitEvent: false });
    this.recalculateLine(line);
  }

  retryLoadServiceProducts(): void {
    this.loadServiceProducts();
  }

  retryLoadTaxes(): void {
    this.loadTaxes();
  }

  formatAmount(value: number | string | null | undefined): string {
    return this.commonHelper.formatAmount(value, { style: 'simple', fallback: '₹0.00' });
  }

  retryLoadIndustries(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    const customerId = this.commonHelper.toNullableNumber(this.form.controls.mobile_user_id.value);
    if (customerId) this.loadIndustries(customerId);
  }

  retryLoadMobileUsers(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.loadMobileUsers();
  }

  submit(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.isSubmitting()) return;



    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const hasMissingProduct = this.lines.controls.some(
        (ctrl) => !this.commonHelper.toPositiveNumber(ctrl.get('product_id')?.value),
      );
      if (hasMissingProduct) {
        this.toastService.error('Please select a product for each line');
      } else {
        this.toastService.error('Please fill in all required fields');
      }
      return;
    }

    if (this.isUpdateMode) {
      const subscriptionId = this.getSubscriptionId();
      if (subscriptionId === null) {
        this.toastService.error('Subscription ID Not Found');
        return;
      }

      this.saveSubscription(
        this.subscriptionService.updateSubscription(this.createUpdatePayload(subscriptionId)),
        'update',
      );
      return;
    }

    this.saveSubscription(
      this.subscriptionService.createSubscription(this.createPayload()),
      'create',
    );
  }

  private saveSubscription(
    request: Observable<SubscriptionMutationResponse>,
    action: 'create' | 'update',
  ): void {
    const actionLabel = action === 'create' ? 'Create' : 'Update';
    const successLabel = action === 'create' ? 'Created' : 'Updated';
    this.isSubmitting.set(true);
    request.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || `Failed To ${actionLabel} Subscription`);
          return;
        }

        this.toastService.success(
          response.message?.trim() || `Subscription ${successLabel} Successfully`,
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed To ${actionLabel} Subscription`);
      },
    });
  }

  private onCustomerSelected(customerId: number | null): void {
    if (customerId === this.customerIdForStations) return;

    const previousCustomerId = this.customerIdForStations;
    this.customerIdForStations = customerId;
    this.industries.set([]);
    if (previousCustomerId !== null) {
      this.form.controls.industry_id.setValue(null);
    }
    if (customerId) this.loadIndustries(customerId);
  }

  private loadIndustries(customerId: number): void {
    const requestId = ++this.industryRequestId;
    this.isIndustriesLoading.set(true);
    this.industriesLoadFailed.set(false);
    this.industryService.getCustomerIndustryList(customerId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.industryRequestId) return;
        this.isIndustriesLoading.set(false);

        if (response.status === false) {
          this.industriesLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed To Load Industries');
          return;
        }

        this.industries.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        if (requestId !== this.industryRequestId) return;
        this.isIndustriesLoading.set(false);
        this.industriesLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed To Load Industries');
      },
    });
  }

  private createLine(line: SubscriptionLine | null = null) {
    const price = this.commonHelper.toNumber(line?.price);
    const amountUntaxed = this.commonHelper.toNumber(line?.amount_untaxed ?? price);
    const amountTax = this.commonHelper.toNumber(line?.amount_tax);
    const taxIds = line?.tax_ids ?? (line?.tax_id ? [line.tax_id] : []);

    return this.formBuilder.group({
      id: [line?.id ?? null],
      product_id: [line?.product_id ?? null, [Validators.required, Validators.min(1)]],
      product_name: [line?.product_name ?? ''],
      quantity: [line?.quantity ?? 1],
      price: [price, [Validators.required, Validators.min(0)]],
      tax_ids: [taxIds],
      amount_untaxed: [amountUntaxed],
      amount_tax: [amountTax],
      amount_total: [this.commonHelper.toNumber(line?.amount_total ?? amountUntaxed + amountTax)],
    });
  }

  private loadSubscriptionForm(): void {
    const subscriptionId = this.getSubscriptionId();
    if (subscriptionId === null) {
      this.toastService.error('Subscription ID Not Found');
      this.addLine();
      return;
    }

    this.subscriptionService.getSubscriptionForm(subscriptionId).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (response.status === false || !response.data) {
          this.toastService.error(response.message?.trim() || 'Failed To Load Subscription');
          this.addLine();
          return;
        }

        this.populateForm(response.data);
      },
      error: (error: Error) => {
        this.toastService.error(error.message?.trim() || 'Failed To Load Subscription');
        this.addLine();
      },
    });
  }

  private populateForm(data: SubscriptionFormData): void {
    this.taxIncluded.set(Boolean(data.tax_included));
    this.form.patchValue({
      industry_id: data.industry_id ?? null,
      mobile_user_id: data.mobile_user_id ?? null,
      start_date: toDateInputValue(data.start_date),
      end_date: toDateInputValue(data.end_date),
      is_invoice_cancelled: Boolean(data.is_invoice_cancelled),
    });

    this.lines.clear();
    for (const line of data.lines ?? []) {
      this.lines.push(this.createLine(line));
    }
    if (this.lines.length === 0) this.addLine();
    this.onCustomerSelected(this.commonHelper.toNullableNumber(data.mobile_user_id));
  }

  private loadMobileUsers(): void {
    this.isMobileUsersLoading.set(true);
    this.mobileUsersLoadFailed.set(false);
    this.subscriptionService.getMobileUserDropdown({}).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isMobileUsersLoading.set(false);

        if (response.status === false) {
          this.mobileUsersLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed To Load Customers');
          return;
        }

        this.mobileUsers.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        this.isMobileUsersLoading.set(false);
        this.mobileUsersLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed To Load Customers');
      },
    });
  }

  private loadServiceProducts(): void {
    this.isServiceProductsLoading.set(true);
    this.serviceProductsLoadFailed.set(false);
    this.subscriptionService.getServiceProductDropdownList('sales').pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isServiceProductsLoading.set(false);
        if (response.status === false) {
          this.serviceProductsLoadFailed.set(true);
          return;
        }

        this.serviceProducts.set(
          (response.data ?? []).filter(
            (product) => Number(product.id) > 0 && Boolean(product.name?.trim()),
          ),
        );
      },
      error: () => {
        this.isServiceProductsLoading.set(false);
        this.serviceProductsLoadFailed.set(true);
      },
    });
  }

  private loadTaxes(): void {
    this.isTaxesLoading.set(true);
    this.taxesLoadFailed.set(false);
    this.subscriptionService.getTaxDropdownList('sales').pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isTaxesLoading.set(false);
        if (response.status === false) {
          this.taxesLoadFailed.set(true);
          return;
        }

        this.taxes.set(
          (response.data ?? []).filter(
            (tax) => Number(tax.id) > 0 && Boolean(tax.name?.trim()),
          ),
        );
        for (let index = 0; index < this.lines.length; index += 1) {
          this.recalculateLine(index);
        }
      },
      error: () => {
        this.isTaxesLoading.set(false);
        this.taxesLoadFailed.set(true);
      },
    });
  }

  private recalculateLine(lineOrIndex: number | AbstractControl): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;

    const amounts = this.commonHelper.calculateLineAmounts({
      quantity: this.commonHelper.toNumber(line.get('quantity')?.value) || 1,
      price: this.commonHelper.toNumber(line.get('price')?.value),
      taxIds: Array.isArray(line.get('tax_ids')?.value)
        ? (line.get('tax_ids')?.value as CommonDropdownValue[]).map(Number)
        : [],
      taxes: this.taxes(),
      isTaxIncluded: this.taxIncluded(),
    });

    line.patchValue(amounts, { emitEvent: false });
  }

  private getValidOptions(
    options: IdName[] | null | undefined,
  ): IdName[] {
    if (!Array.isArray(options)) return [];

    return options.filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()));
  }

  private getSelectedOptionLabel(
    options: IdName[],
    selectedId: number | null,
  ): string {
    const id = Number(selectedId);
    if (!Number.isFinite(id) || id <= 0) return '';

    return options.find((option) => Number(option.id) === id)?.name ?? '';
  }

  private createPayload(): CreateSubscriptionRequest {
    const value = this.form.getRawValue();
    const lines = this.lines.getRawValue() as SubscriptionLineFormValue[];

    const payload: CreateSubscriptionRequest = {
      industry_id: this.commonHelper.toNullableNumber(value.industry_id),
      mobile_user_id: this.commonHelper.toNullableNumber(value.mobile_user_id),
      start_date: this.commonHelper.toNullableText(value.start_date),
      end_date: this.commonHelper.toNullableText(value.end_date),
      is_invoice_cancelled: Boolean(value.is_invoice_cancelled),
      lines: lines.map((line) => ({
        id: this.commonHelper.toNullableNumber(line.id),
        product_id: this.commonHelper.toNullableNumber(line.product_id),
        quantity: this.commonHelper.toNullableNumber(line.quantity) ?? 1,
        price: this.commonHelper.toNullableNumber(line.price),
        tax_ids: (line.tax_ids ?? []).map(Number).filter((id) => id > 0),
      })),
    };

    if (!this.taxIncluded()) {
      payload.tax_included = false;
    }

    return payload;
  }

  private createUpdatePayload(subscriptionId: number): UpdateSubscriptionRequest {
    return {
      ...this.createPayload(),
      id: subscriptionId,
    };
  }

  private getSubscriptionId(): number | null {
    return this.commonHelper.toNullableNumber(this.subscription?.id);
  }
}
