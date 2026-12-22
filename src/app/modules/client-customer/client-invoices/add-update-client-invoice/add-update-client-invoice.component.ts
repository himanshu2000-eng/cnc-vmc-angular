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
import { AbstractControl, FormArray, FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { Observable } from 'rxjs';
import { ToastService } from '../../../../core/services/toast.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CommonDropdownOption, CommonDropdownValue } from '../../../../shared/components/common-dropdown/common-dropdown.component';
import { CommonHelperService } from '../../../../shared/services/common-helper.service';
import { ClientCustomerService } from '../../client-customer.service';
import { ShiftDebitInvoicesTabService } from '../../../operation/components/operation-detail/tabs/shifts-list-tab/shift-view/tabs/shift-debit-invoices-tab/shift-debit-invoices-tab.service';
import { toApiDate } from '../../../../shared/utils/date.util';
import {
  ClientInvoiceLine,
  ClientInvoiceListItem,
  CreateClientInvoiceRequest,
  UpdateClientInvoiceRequest,
} from '../../client-customer.model';
import { ClientPaymentTermDropdownItem } from '../../../configuration/payment-term/payment-term.model';
import { PaymentTermService } from '../../../configuration/payment-term/payment-term.service';

@Component({
  selector: 'app-add-update-client-invoice',
  templateUrl: './add-update-client-invoice.component.html',
  styleUrl: './add-update-client-invoice.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUpdateClientInvoiceComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly toastService = inject(ToastService);
  private readonly clientCustomerService = inject(ClientCustomerService);
  private readonly debitInvoicesService = inject(ShiftDebitInvoicesTabService);
  private readonly paymentTermService = inject(PaymentTermService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commonHelper = inject(CommonHelperService);
  private readonly authService = inject(AuthService);

  @Input() invoice: ClientInvoiceListItem | null = null;

  readonly canManageInvoices = this.authService.canManageInvoices;

  readonly customerOptions = signal<CommonDropdownOption[]>([]);
  readonly userOptions = signal<CommonDropdownOption[]>([]);
  readonly isUsersLoading = signal(false);
  readonly usersLoadFailed = signal(false);
  readonly products = signal<any[]>([]);
  readonly taxes = signal<any[]>([]);
  readonly paymentTerms = signal<ClientPaymentTermDropdownItem[]>([]);
  readonly isCustomersLoading = signal(false);
  readonly isProductsLoading = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly isPaymentTermsLoading = signal(false);
  readonly customersLoadFailed = signal(false);
  readonly productsLoadFailed = signal(false);
  readonly taxesLoadFailed = signal(false);
  readonly paymentTermsLoadFailed = signal(false);
  readonly isSubmitting = signal(false);
  readonly isFormLoading = signal(false);
  readonly taxIncluded = signal(true);

  readonly productDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.products().map((product) => ({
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
    filler_id: [null as number | null, [Validators.required, Validators.min(1)]],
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

  get selectedCustomerLabel(): string {
    const selectedId = Number(this.form.controls.mobile_user_id.value);
    return (
      this.customerOptions().find((option) => Number(option.id) === selectedId)?.name ??
      this.invoice?.mobile_user_name ??
      ''
    );
  }

  get isUserReadOnly(): boolean {
    return (
      !this.isEditMode &&
      !this.canManageInvoices() &&
      this.authService.hasPermission('client_create_invoice')
    );
  }

  get selectedUserLabel(): string {
    const selectedId = Number(this.form.controls.filler_id.value);
    return (
      this.userOptions().find((option) => Number(option.id) === selectedId)?.name ??
      this.invoice?.filler_name ??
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
    return 'Invoice';
  }

  ngOnInit(): void {
    if (this.invoice) {
      this.loadInvoiceForm(Number(this.invoice.id));
    } else {
      this.addLine();
    }

    this.loadUsers();
    this.loadCustomers();
    this.loadProducts();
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
    const product = this.products().find((item) => item.id === Number(productId));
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

      this.saveInvoice(this.debitInvoicesService.updateClientAccountMove(payload as any), 'update');
      return;
    }

    const payload = this.createPayload();
    if (!payload) {
      this.toastService.error(`${this.documentLabel} details are incomplete`);
      return;
    }

    this.saveInvoice(this.debitInvoicesService.createClientAccountMove(payload as any), 'create');
  }

  retryLoadCustomers(): void {
    this.loadCustomers();
  }

  retryLoadUsers(): void {
    this.loadUsers();
  }

  retryLoadProducts(): void {
    this.loadProducts();
  }

  retryLoadTaxes(): void {
    this.loadTaxes();
  }

  retryLoadPaymentTerms(): void {
    this.loadPaymentTerms();
  }

  private saveInvoice(
    request: Observable<{ status: boolean; message?: string }>,
    action: 'create' | 'update',
  ): void {
    this.isSubmitting.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        if (response.status === false) {
          this.toastService.error(
            response.message?.trim() || `Failed to ${action} ${this.documentLabel.toLowerCase()}`,
          );
          return;
        }

        this.toastService.success(
          response.message?.trim() || `${this.documentLabel} ${action}d successfully`,
        );
        this.activeModal.close(true);
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.toastService.error(
          error.message?.trim() || `Failed to ${action} ${this.documentLabel.toLowerCase()}`,
        );
      },
    });
  }

  private loadInvoiceForm(invoiceId: number): void {
    this.isFormLoading.set(true);
    this.debitInvoicesService.getClientAccountMoveForm(invoiceId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        const data = response.data?.data ?? response.data;
        if (data) {
          this.taxIncluded.set(Boolean(data.tax_included));
          this.form.patchValue({
            mobile_user_id: data.mobile_user_id ?? null,
            filler_id: data.filler_id ?? null,
            move_date: data.move_date ?? this.getToday(),
            payment_term_id: this.commonHelper.toPositiveNumber(data.payment_term_id),
          });
          this.populateLines(data.lines ?? null);
        }
        if (this.lines.length === 0) {
          this.addLine();
        }
        this.isFormLoading.set(false);
      },
      error: () => this.isFormLoading.set(false),
    });
  }

  private loadUsers(): void {
    this.isUsersLoading.set(true);
    this.usersLoadFailed.set(false);

    this.debitInvoicesService
      .getFuelstationUsersDropdown()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isUsersLoading.set(false);
          if (response.status === false) {
            this.usersLoadFailed.set(true);
            return;
          }

          const options: CommonDropdownOption[] = [];
          for (const user of response.data ?? []) {
            const id = Number(user.id);
            const name = String(user.name || '').trim();
            if (!Number.isFinite(id) || id <= 0 || !name) continue;
            options.push({ id, name, subtitle: user.role_name ? String(user.role_name).trim() : undefined });
          }

          this.userOptions.set(options);
          this.ensureUserOptionPresent(
            this.commonHelper.toNullableNumber(this.invoice?.filler_id),
            String(this.invoice?.filler_name ?? '').trim(),
          );
          this.autoSelectCreateUser();
        },
        error: () => {
          this.isUsersLoading.set(false);
          this.usersLoadFailed.set(true);
        },
      });
  }

  private autoSelectCreateUser(): void {
    if (this.isEditMode || this.form.controls.filler_id.value) return;

    const user = this.authService.currentUser();
    const userId = Number(user?.id) || Number(user?.accessRights?.user_id);
    const options = this.userOptions();
    const match = options.find((u) => Number(u.id) === userId)
      || options.find((u) => u.name?.trim().toLowerCase() === user?.name?.trim().toLowerCase());

    if (match) {
      this.form.controls.filler_id.setValue(Number(match.id));
    }
  }

  private ensureUserOptionPresent(id: number | null, name: string): void {
    if (id === null || id <= 0 || !name) return;
    if (this.userOptions().some((item) => item.id === id)) return;

    this.userOptions.update((list) => [{ id, name }, ...list]);
  }

  private loadCustomers(): void {
    this.isCustomersLoading.set(true);
    this.customersLoadFailed.set(false);

    this.clientCustomerService
      .getCustomerDropdownList()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isCustomersLoading.set(false);
          if (response.status === false) {
            this.customersLoadFailed.set(true);
            return;
          }

          this.customerOptions.set(
            (response.data ?? [])
              .filter((customer) => Number(customer.id) > 0 && Boolean(customer.name?.trim()))
              .map((customer) => ({
                id: customer.id,
                name: customer.name.trim(),
                subtitle: customer.mobile_number?.trim() || undefined,
              })),
          );
        },
        error: () => {
          this.isCustomersLoading.set(false);
          this.customersLoadFailed.set(true);
        },
      });
  }

  private loadProducts(): void {
    this.isProductsLoading.set(true);
    this.productsLoadFailed.set(false);

    this.debitInvoicesService
      .getClientInvoiceProducts('sales')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isProductsLoading.set(false);
          if (response.status === false) {
            this.productsLoadFailed.set(true);
            return;
          }

          this.products.set(
            (response.data ?? []).filter(
              (product: any) => Number(product.id) > 0 && Boolean(product.name?.trim()),
            ),
          );
        },
        error: () => {
          this.isProductsLoading.set(false);
          this.productsLoadFailed.set(true);
        },
      });
  }

  private loadTaxes(): void {
    this.isTaxesLoading.set(true);
    this.taxesLoadFailed.set(false);

    this.debitInvoicesService
      .getClientTaxDropdownList('sales')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isTaxesLoading.set(false);
          if (response.status === false) {
            this.taxesLoadFailed.set(true);
            return;
          }

          this.taxes.set(
            (response.data ?? []).filter(
              (tax: any) => Number(tax.id) > 0 && Boolean(tax.name?.trim()),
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

    this.paymentTermService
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

  private createPayload(): CreateClientInvoiceRequest | null {
    const value = this.form.getRawValue();
    const invoiceLines = this.lines
      .getRawValue()
      .filter((line) => this.commonHelper.toPositiveNumber(line.product_id) !== null);
    const paymentTermId = this.commonHelper.toPositiveNumber(value.payment_term_id);

    const payload: CreateClientInvoiceRequest = {
      type: 'Invoice',
      mobile_user_id: Number(value.mobile_user_id),
      filler_id: Number(value.filler_id),
      move_date: value.move_date || this.getToday(),
      payment_term_id: paymentTermId,
      lines: invoiceLines.map((line) => {
        const taxIds = (line.tax_ids ?? []).map(Number).filter((id: number) => id > 0);
        return {
          product_id: Number(line.product_id),
          quantity: Number(line.quantity),
          price: Number(line.price),
          tax_ids: taxIds.length ? taxIds : null,
        };
      }),
      shift_id: null,
      state: 'draft',
    };

    if (!this.taxIncluded()) {
      payload.tax_included = false;
    }

    return payload;
  }

  private createUpdatePayload(): UpdateClientInvoiceRequest | null {
    const id = Number(this.invoice?.id);
    const name = this.invoice?.name?.trim() ?? '';
    if (!Number.isFinite(id) || id <= 0 || !name) return null;

    const basePayload = this.createPayload();
    if (!basePayload) return null;

    return {
      ...basePayload,
      id,
      name,
      state: this.invoice?.state?.trim() || 'draft',
    };
  }

  private createLine(line?: ClientInvoiceLine) {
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
      product_name: [line?.product_name ?? ''],
      quantity: [safeQuantity, [Validators.required, Validators.min(0.001)]],
      price: [safePrice, [Validators.required, Validators.min(0)]],
      tax_ids: [taxIds],
      amount_untaxed: [amounts.amount_untaxed],
      amount_tax: [amounts.amount_tax],
      amount_total: [amounts.amount_total],
    });
  }

  private populateLines(lines: ClientInvoiceLine[] | null): void {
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
      taxIds: (line.get('tax_ids')?.value ?? []).map(Number),
      taxes: this.taxes(),
      isTaxIncluded: this.taxIncluded(),
    });

    line.patchValue(amounts, { emitEvent: false });
  }

  private getToday(): string {
    return toApiDate(new Date());
  }
}
