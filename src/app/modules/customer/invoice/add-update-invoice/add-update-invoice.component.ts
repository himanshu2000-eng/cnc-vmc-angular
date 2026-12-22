import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable, take } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { IdName } from '../../../../core/models/common.model';
import { CommonDropdownOption, CommonDropdownValue } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { ServiceProductDropdownItem, SubscriptionFormData, TaxDropdownItem } from '../../../subscription/subscription.model';
import { SubscriptionService } from '../../../subscription/subscription.service';
import {
  AccountMoveFormLine,
  CreateAccountMovePayment,
  CreateAccountMoveRequest,
  InvoiceLineItem,
  InvoiceListItem,
  UpdateAccountMoveRequest,
} from '../../customer.model';
import { CustomerService } from '../../customer.service';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { toApiDate } from '../../../../shared/utils/date.util';
import { AdminPaymentTermDropdownItem } from '../../../master-data/pages/payment-terms/payment-terms.model';
import { AdminPaymentTermsService } from '../../../master-data/pages/payment-terms/payment-terms.service';

@Component({
  selector: 'app-add-update-invoice',
  templateUrl: './add-update-invoice.component.html',
  styleUrl: './add-update-invoice.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUpdateInvoiceComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly customerService = inject(CustomerService);
  private readonly toastService = inject(ToastService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly paymentTermsService = inject(AdminPaymentTermsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() invoice: InvoiceListItem | null = null;
  @Input() subscriptionId: number | null = null;
  @Input() subscriptionName: string | null = null;

  readonly subscriptions = signal<IdName[]>([]);
  readonly selectedSubscriptionDealerName = signal('');
  readonly serviceProducts = signal<ServiceProductDropdownItem[]>([]);
  readonly taxes = signal<TaxDropdownItem[]>([]);
  readonly paymentTerms = signal<AdminPaymentTermDropdownItem[]>([]);
  readonly isSubscriptionsLoading = signal(false);
  readonly isSubscriptionDealerLoading = signal(false);
  readonly isServiceProductsLoading = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly isPaymentTermsLoading = signal(false);
  readonly subscriptionsLoadFailed = signal(false);
  readonly serviceProductsLoadFailed = signal(false);
  readonly taxesLoadFailed = signal(false);
  readonly paymentTermsLoadFailed = signal(false);
  readonly isSubmitting = signal(false);
  readonly isFormLoading = signal(false);
  readonly taxIncluded = signal(true);
  private subscriptionDealerRequestId = 0;

  readonly productDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.serviceProducts().map((product) => ({
      id: product.id,
      name: product.name,
      subtitle: this.commonHelper.formatAmount(product.price, { style: 'simple' }),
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

  readonly paymentTermDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.paymentTerms().map((term) => ({
      id: term.id,
      name: term.name,
      subtitle: `${this.commonHelper.toNumber(term.days)} days`,
    })),
  );

  readonly form = this.formBuilder.group({
    subscription_id: [null as number | null, [Validators.required, Validators.min(1)]],
    mobile_user_id: [null as number | null],
    move_date: [this.getToday()],
    payment_term_id: [null as number | null, [Validators.required, Validators.min(1)]],
    lines: this.formBuilder.array([]),
  });

  get lines(): FormArray {
    return this.form.controls.lines;
  }

  get isEditMode(): boolean {
    return this.invoice !== null;
  }

  get selectedSubscriptionLabel(): string {
    return (
      this.getSelectedOptionLabel(this.subscriptions(), this.form.controls.subscription_id.value) ??
      this.subscriptionName ??
      this.invoice?.subscription_name ??
      ''
    );
  }

  get selectedMobileUserLabel(): string {
    return this.selectedSubscriptionDealerName() || this.invoice?.mobile_user_name || '';
  }

  get selectedPaymentTermLabel(): string {
    const selectedId = Number(this.form.controls.payment_term_id.value);
    return (
      this.paymentTerms().find((term) => Number(term.id) === selectedId)?.name ??
      this.invoice?.payment_term_name ??
      ''
    );
  }

  ngOnInit(): void {
    if (this.invoice) {
      this.loadInvoiceForm(Number(this.invoice.id));
    } else if (Number.isFinite(this.subscriptionId) && Number(this.subscriptionId) > 0) {
      this.form.patchValue({
        subscription_id: this.subscriptionId,
      });
    }

    if (!this.invoice) {
      this.addLine();
    }

    this.loadSubscriptions();
    this.loadServiceProducts();
    this.loadTaxes();
    this.loadPaymentTerms();
  }

  close(): void {
    if (!this.isSubmitting()) {
      this.activeModal.dismiss();
    }
  }

  setTaxIncluded(included: boolean): void {
    if (this.isSubmitting() || this.taxIncluded() === included) {
      return;
    }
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

  onProductSelected(lineOrIndex: number | AbstractControl, productId: number | string | null): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;
    const product = this.serviceProducts().find((item) => item.id === Number(productId));
    if (!product) return;

    line.patchValue({
      product_name: product.name,
      price: product.price,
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

  onQuantityChanged(lineOrIndex: number | AbstractControl, value: string): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;

    line.get('quantity')?.setValue(value, { emitEvent: false });
    this.recalculateLine(line);
  }

  onPriceChanged(lineOrIndex: number | AbstractControl, value: string): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;

    line.get('price')?.setValue(value, { emitEvent: false });
    this.recalculateLine(line);
  }

  onSubscriptionSelected(value: number | string | null): void {
    const subscriptionId = Number(value);
    const requestId = ++this.subscriptionDealerRequestId;

    this.form.controls.mobile_user_id.setValue(null);
    this.selectedSubscriptionDealerName.set('');

    if (!Number.isFinite(subscriptionId) || subscriptionId <= 0) return;

    this.isSubscriptionDealerLoading.set(true);
    this.subscriptionService
      .getSubscriptionForm(subscriptionId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.subscriptionDealerRequestId) return;

          this.isSubscriptionDealerLoading.set(false);
          const subscription = response.data;
          const dealerId = Number(subscription?.mobile_user_id);
          if (response.status && subscription && Number.isFinite(dealerId) && dealerId > 0) {
            this.setSubscriptionDealer(subscription, dealerId);
          } else {
            this.toastService.error(response.message?.trim() || 'Failed to load the subscription customer');
          }
        },
        error: (error: Error) => {
          if (requestId !== this.subscriptionDealerRequestId) return;

          this.isSubscriptionDealerLoading.set(false);
          this.toastService.error(error.message?.trim() || 'Failed to load the subscription customer');
        },
      });
  }

  submit(): void {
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

    if (this.isEditMode) {
      const payload = this.createUpdatePayload();
      if (!payload) {
        this.toastService.error('Invoice details are incomplete');
        return;
      }

      this.saveInvoice(this.customerService.updateAccountMove(payload), 'update');
      return;
    }

    const payload = this.createPayload();
    if (!payload) {
      this.toastService.error('Invoice details are incomplete');
      return;
    }

    this.saveInvoice(this.customerService.createAccountMove(payload), 'create');
  }

  retryLoadSubscriptions(): void {
    this.loadSubscriptions();
  }

  retryLoadServiceProducts(): void {
    this.loadServiceProducts();
  }

  retryLoadTaxes(): void {
    this.loadTaxes();
  }

  retryLoadPaymentTerms(): void {
    this.loadPaymentTerms();
  }

  private loadInvoiceForm(invoiceId: number): void {
    this.isFormLoading.set(true);
    this.customerService.getClientAccountMoveForm(invoiceId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        const data = response.data;
        if (data) {
          this.taxIncluded.set(Boolean(data.tax_included));
          this.form.patchValue({
            subscription_id: data.subscription_id,
            mobile_user_id: data.mobile_user_id ?? null,
            move_date: data.move_date ?? this.getToday(),
            payment_term_id: this.commonHelper.toPositiveNumber(data.payment_term_id),
          });
          this.selectedSubscriptionDealerName.set(data.mobile_user_name ?? '');
          this.populateLines(data.lines);
        }
        if (this.lines.length === 0) {
          this.addLine();
        }
        this.isFormLoading.set(false);
      },
      error: () => this.isFormLoading.set(false),
    });
  }

  private loadSubscriptions(): void {
    this.isSubscriptionsLoading.set(true);
    this.subscriptionsLoadFailed.set(false);

    this.customerService.getSubscriptionDropdownList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubscriptionsLoading.set(false);
        if (response.status === false) {
          this.subscriptionsLoadFailed.set(true);
          this.toastService.error(response.message?.trim() || 'Failed to load subscriptions');
          return;
        }

        this.subscriptions.set(this.getValidOptions(response.data));
      },
      error: (error: Error) => {
        this.isSubscriptionsLoading.set(false);
        this.subscriptionsLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load subscriptions');
      },
    });
  }

  private loadServiceProducts(): void {
    this.isServiceProductsLoading.set(true);
    this.serviceProductsLoadFailed.set(false);

    this.subscriptionService.getServiceProductDropdownList('sales').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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

    this.subscriptionService.getTaxDropdownList('sales').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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

  private loadPaymentTerms(): void {
    this.isPaymentTermsLoading.set(true);
    this.paymentTermsLoadFailed.set(false);

    this.paymentTermsService
      .getPaymentTermDropdown()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isPaymentTermsLoading.set(false);
          if (response.status === false) {
            this.paymentTermsLoadFailed.set(true);
            return;
          }

          this.paymentTerms.set(
            (response.data ?? []).filter(
              (term) => Number(term.id) > 0 && Boolean(term.name?.trim()),
            ),
          );
        },
        error: () => {
          this.isPaymentTermsLoading.set(false);
          this.paymentTermsLoadFailed.set(true);
        },
      });
  }

  private createPayload(): CreateAccountMoveRequest | null {
    const value = this.form.getRawValue();
    const invoiceLines = this.lines.getRawValue().filter((line) => this.commonHelper.toPositiveNumber(line.product_id) !== null);
    const paymentTermId = this.commonHelper.toPositiveNumber(value.payment_term_id);

    const payload: CreateAccountMoveRequest = {
      subscription_id: Number(value.subscription_id),
      mobile_user_id: Number(value.mobile_user_id),
      move_date: value.move_date || this.getToday(),
      payment_term_id: paymentTermId,
      lines: invoiceLines.map((line) => ({
        product_id: Number(line.product_id),
        quantity: Number(line.quantity),
        price: Number(line.price),
        tax_ids: (line.tax_ids ?? []).map(Number).filter((id) => id > 0),
      })),
      payments: [],
      state: 'draft',
    };

    if (!this.taxIncluded()) {
      payload.tax_included = false;
    }

    return payload;
  }

  private createUpdatePayload(): UpdateAccountMoveRequest | null {
    const id = Number(this.invoice?.id);
    const name = this.invoice?.name?.trim() ?? '';
    if (!Number.isFinite(id) || id <= 0 || !name) return null;

    const basePayload = this.createPayload();
    if (!basePayload) return null;

    return {
      ...basePayload,
      id,
      name,
      payments: this.getInvoicePayments(),
      state: this.invoice?.state?.trim() || 'draft',
    };
  }

  private saveInvoice(request: Observable<{ status: boolean; message?: string }>, action: 'create' | 'update'): void {
    this.isSubmitting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} invoice`);
          return;
        }

        this.toastService.success(response.message?.trim() || `Invoice ${action}d successfully`);
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed to ${action} invoice`);
      },
    });
  }

  private createLine(line?: InvoiceLineItem | AccountMoveFormLine) {
    const quantity = Number(line?.quantity);
    const price = Number(line?.price);
    const safeQuantity = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
    const safePrice = Number.isFinite(price) ? price : 0;
    const taxIds = line?.tax_ids ?? (line?.tax_id ? [line.tax_id] : []);
    const amounts = this.commonHelper.calculateLineAmounts({
      quantity: safeQuantity,
      price: safePrice,
      taxIds: taxIds.map(Number),
      taxes: this.taxes(),
      isTaxIncluded: this.taxIncluded(),
    });

    return this.formBuilder.group({
      product_id: [line?.product_id ?? null, [Validators.required, Validators.min(1)]],
      product_name: [(line as AccountMoveFormLine)?.product_name ?? ''],
      quantity: [safeQuantity, [Validators.required, Validators.min(0.001)]],
      price: [safePrice, [Validators.required, Validators.min(0)]],
      tax_ids: [taxIds],
      amount_untaxed: [amounts.amount_untaxed],
      amount_tax: [amounts.amount_tax],
      amount_total: [amounts.amount_total],
    });
  }

  private populateLines(lines: InvoiceLineItem[] | AccountMoveFormLine[] | null): void {
    for (const line of lines ?? []) {
      this.lines.push(this.createLine(line));
    }
  }

  private recalculateLine(lineOrIndex: number | AbstractControl): void {
    const line = typeof lineOrIndex === 'number' ? this.lines.at(lineOrIndex) : lineOrIndex;
    if (!line) return;

    const amounts = this.commonHelper.calculateLineAmounts({
      quantity: this.commonHelper.toNumber(line.get('quantity')?.value),
      price: this.commonHelper.toNumber(line.get('price')?.value),
      taxIds: Array.isArray(line.get('tax_ids')?.value)
        ? (line.get('tax_ids')?.value as CommonDropdownValue[]).map(Number)
        : [],
      taxes: this.taxes(),
      isTaxIncluded: this.taxIncluded(),
    });

    line.patchValue(amounts, { emitEvent: false });
  }

  private getInvoicePayments(): CreateAccountMovePayment[] {
    return (this.invoice?.payments ?? []).map((payment) => ({
      payment_id: Number(payment.payment_id),
      amount: this.commonHelper.toNumber(payment.amount_allocated ?? payment.amount),
    })).filter((payment) => Number(payment.payment_id) > 0 && Number(payment.amount) >= 0);
  }

  private setSubscriptionDealer(subscription: SubscriptionFormData, dealerId: number): void {
    this.form.controls.mobile_user_id.setValue(dealerId);
    this.selectedSubscriptionDealerName.set(subscription.mobile_user_name?.trim() ?? '');
  }

  private getValidOptions<T extends IdName>(options: T[] | null | undefined): T[] {
    if (!Array.isArray(options)) return [];
    return options.filter((option) => Number(option.id) > 0 && Boolean(option.name?.trim()));
  }

  private getSelectedOptionLabel(options: readonly IdName[], selectedId: number | null): string | null {
    const id = Number(selectedId);
    if (!Number.isFinite(id) || id <= 0) return null;
    return options.find((option) => Number(option.id) === id)?.name ?? null;
  }

  private getToday(): string {
    return toApiDate(new Date());
  }
}
