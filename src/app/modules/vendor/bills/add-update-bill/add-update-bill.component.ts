import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { SubscriptionService } from '../../../subscription/subscription.service';
import { VendorService } from '../../vendor.service';
import { CommonDropdownOption, CommonDropdownValue } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { ServiceProductDropdownItem, TaxDropdownItem } from '../../../subscription/subscription.model';
import { CustomerService } from '../../../customer/customer.service';
import {
  AccountMoveFormLine,
  CreateAccountMoveRequest,
  InvoiceLineItem,
  InvoiceListItem,
  UpdateAccountMoveRequest,
} from '../../../customer/customer.model';
import { toApiDate } from '../../../../shared/utils/date.util';
import { AdminPaymentTermDropdownItem } from '../../../master-data/pages/payment-terms/payment-terms.model';
import { AdminPaymentTermsService } from '../../../master-data/pages/payment-terms/payment-terms.service';

@Component({
  selector: 'app-add-update-bill',
  templateUrl: './add-update-bill.component.html',
  styleUrl: './add-update-bill.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUpdateBillComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly toastService = inject(ToastService);
  private readonly customerService = inject(CustomerService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly vendorService = inject(VendorService);
  private readonly paymentTermsService = inject(AdminPaymentTermsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);

  @Input() invoice: InvoiceListItem | null = null;

  readonly vendorOptions = signal<CommonDropdownOption[]>([]);
  readonly serviceProducts = signal<ServiceProductDropdownItem[]>([]);
  readonly taxes = signal<TaxDropdownItem[]>([]);
  readonly paymentTerms = signal<AdminPaymentTermDropdownItem[]>([]);
  readonly isVendorsLoading = signal(false);
  readonly isServiceProductsLoading = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly isPaymentTermsLoading = signal(false);
  readonly vendorsLoadFailed = signal(false);
  readonly serviceProductsLoadFailed = signal(false);
  readonly taxesLoadFailed = signal(false);
  readonly paymentTermsLoadFailed = signal(false);
  readonly isSubmitting = signal(false);
  readonly isFormLoading = signal(false);
  readonly taxIncluded = signal(true);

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
    mobile_user_id: [null as number | null, [Validators.required, Validators.min(1)]],
    move_date: [this.getToday()],
    payment_term_id: [null as number | null, [Validators.required, Validators.min(1)]],
    lines: this.formBuilder.array([]),
  });

  private originalData: CreateAccountMoveRequest | null = null;

  get lines(): FormArray {
    return this.form.controls.lines;
  }

  get isEditMode(): boolean {
    return this.invoice !== null;
  }

  get selectedVendorLabel(): string {
    const selectedId = Number(this.form.controls.mobile_user_id.value);
    return (
      this.vendorOptions().find((option) => Number(option.id) === selectedId)?.name ??
      this.invoice?.mobile_user_name ??
      ''
    );
  }

  get selectedPaymentTermLabel(): string {
    const selectedId = Number(this.form.controls.payment_term_id.value);
    return (
      this.paymentTerms().find((term) => Number(term.id) === selectedId)?.name ??
      this.invoice?.payment_term_name ??
      ''
    );
  }

  get documentLabel(): string {
    return 'Bill';
  }

  ngOnInit(): void {
    if (this.invoice) {
      this.loadBillForm(Number(this.invoice.id));
    } else {
      this.addLine();
    }

    this.loadVendors();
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
        this.toastService.error(`${this.documentLabel} details are incomplete`);
        return;
      }
      if (Object.keys(payload).length === 1) {
        this.toastService.info('No changes detected');
        this.activeModal.dismiss();
        return;
      }

      this.saveInvoice(this.customerService.updateAccountMove(payload as UpdateAccountMoveRequest), 'update');
      return;
    }

    const payload = this.createPayload();
    if (!payload) {
      this.toastService.error(`${this.documentLabel} details are incomplete`);
      return;
    }

    this.saveInvoice(this.customerService.createAccountMove(payload), 'create');
  }

  retryLoadVendors(): void {
    this.loadVendors();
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

  private saveInvoice(request: Observable<{ status: boolean; message?: string }>, action: 'create' | 'update'): void {
    this.isSubmitting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);

        if (response.status === false) {
          this.toastService.error(response.message?.trim() || `Failed to ${action} ${this.documentLabel.toLowerCase()}`);
          return;
        }

        this.toastService.success(response.message?.trim() || `${this.documentLabel} ${action}d successfully`);
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(error.message?.trim() || `Failed to ${action} ${this.documentLabel.toLowerCase()}`);
      },
    });
  }

  private loadBillForm(billId: number): void {
    this.isFormLoading.set(true);
    this.customerService.getClientAccountMoveForm(billId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        const data = response.data;
        if (data) {
          this.taxIncluded.set(Boolean(data.tax_included));
          this.form.patchValue({
            mobile_user_id: data.mobile_user_id ?? null,
            move_date: data.move_date ?? this.getToday(),
            payment_term_id: this.commonHelper.toPositiveNumber(data.payment_term_id),
          });
          this.populateLines(data.lines);
          this.originalData = this.createPayload();
        }
        if (this.lines.length === 0) {
          this.addLine();
        }
        this.isFormLoading.set(false);
      },
      error: () => this.isFormLoading.set(false),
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

        this.vendorOptions.set(
          (response.data ?? [])
            .filter((vendor) => Number(vendor.id) > 0 && Boolean(vendor.name?.trim()))
            .map((vendor) => ({ id: vendor.id, name: vendor.name!.trim() })),
        );
      },
      error: (error: Error) => {
        this.isVendorsLoading.set(false);
        this.vendorsLoadFailed.set(true);
        this.toastService.error(error.message?.trim() || 'Failed to load vendors');
      },
    });
  }

  private loadServiceProducts(): void {
    this.isServiceProductsLoading.set(true);
    this.serviceProductsLoadFailed.set(false);

    this.subscriptionService.getServiceProductDropdownList('bill').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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

    this.subscriptionService.getTaxDropdownList('bills').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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
      type: 'Bill',
    };

    if (!this.taxIncluded()) {
      payload.tax_included = false;
    }

    return payload;
  }

  private createUpdatePayload(): Partial<UpdateAccountMoveRequest> | null {
    const id = Number(this.invoice?.id);
    if (!Number.isFinite(id) || id <= 0 || !this.originalData) return null;

    const current = this.createPayload();
    if (!current) return null;

    const original = this.originalData;
    const payload: Partial<UpdateAccountMoveRequest> = { id };

    if (current.mobile_user_id !== original.mobile_user_id) {
      payload.mobile_user_id = current.mobile_user_id;
    }
    if (current.move_date !== original.move_date) {
      payload.move_date = current.move_date;
    }
    if (current.payment_term_id !== original.payment_term_id) {
      payload.payment_term_id = current.payment_term_id;
    }
    if (current.tax_included !== original.tax_included) {
      payload.tax_included = this.taxIncluded();
    }
    if (JSON.stringify(current.lines) !== JSON.stringify(original.lines)) {
      payload.lines = current.lines;
    }

    return payload;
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

  private getToday(): string {
    return toApiDate(new Date());
  }

}
