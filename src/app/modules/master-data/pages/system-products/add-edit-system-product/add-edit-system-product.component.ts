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
import { AbstractControl, FormBuilder, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../core/services/toast.service';
import {
  CommonDropdownOption,
  CommonDropdownValue,
} from '../../../../../shared/components/common-dropdown/common-dropdown.component';
import { SystemProduct, SystemProductPayload } from '../system-products.model';
import { SystemProductsService } from '../system-products.service';
import { TaxDropdownItem } from '../../tax/tax.model';
import { TaxService } from '../../tax/tax.service';
import { AdminAccountDropdownItem } from '../../../../settings/pages/account-settings/account-settings.model';

@Component({
  selector: 'app-add-edit-system-product',
  templateUrl: './add-edit-system-product.component.html',
  styleUrl: './add-edit-system-product.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddEditSystemProductComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SystemProductsService);
  private readonly taxService = inject(TaxService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() product: SystemProduct | null = null;

  originalData: any = {};
  readonly isSubmitting = signal(false);
  readonly isTaxesLoading = signal(false);
  readonly taxesLoadFailed = signal(false);
  readonly isAccountsLoading = signal(false);
  readonly accountsLoadFailed = signal(false);
  readonly incomeAccountLabel = signal<string | null>(null);
  readonly expenseAccountLabel = signal<string | null>(null);

  private readonly purchaseTaxes = signal<TaxDropdownItem[]>([]);
  private readonly salesTaxes = signal<TaxDropdownItem[]>([]);
  private readonly accounts = signal<AdminAccountDropdownItem[]>([]);

  readonly purchaseTaxDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.purchaseTaxes().map((tax) => ({
      suffix: tax.is_vat === true ? '(VAT)' : undefined,
      id: tax.id,
      name: tax.name,
      subtitle: `${Number(tax.percentage ?? 0)}%`,
    })),
  );

  readonly salesTaxDropdownOptions = computed<CommonDropdownOption[]>(() =>
    this.salesTaxes().map((tax) => ({
      suffix: tax.is_vat === true ? '(VAT)' : undefined,
      id: tax.id,
      name: tax.name,
      subtitle: `${Number(tax.percentage ?? 0)}%`,
    })),
  );

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((acc) => ({
      id: acc.id,
      name: `${acc.code} - ${acc.name}`,
    })),
  );

  readonly form = this.fb.group({
    name: ['', Validators.required],
    price: [null as number | null],
    purchase_tax_ids: [
      [] as CommonDropdownValue[],
      [
        Validators.required,
        (control: AbstractControl) =>
          !control.value || (Array.isArray(control.value) && control.value.length === 0)
            ? { required: true }
            : null,
      ],
    ],
    sales_tax_ids: [
      [] as CommonDropdownValue[],
      [
        Validators.required,
        (control: AbstractControl) =>
          !control.value || (Array.isArray(control.value) && control.value.length === 0)
            ? { required: true }
            : null,
      ],
    ],
    income_account_id: [null as number | null],
    expense_account_id: [null as number | null],
  });

  get isEditMode(): boolean {
    return this.product !== null;
  }

  ngOnInit(): void {
    this.loadTaxes();
    this.loadAccounts();

    if (this.product) {
      this.originalData = JSON.parse(JSON.stringify(this.product));
      this.form.patchValue({
        name: this.product.name,
        price: this.product.price,
        purchase_tax_ids: this.extractTaxIds(this.product.purchase_tax_ids),
        sales_tax_ids: this.extractTaxIds(this.product.sales_tax_ids),
        income_account_id: this.product.income_account_id ?? null,
        expense_account_id: this.product.expense_account_id ?? null,
      });

      if (this.product.income_account_name) {
        this.incomeAccountLabel.set(this.product.income_account_name);
      }
      if (this.product.expense_account_name) {
        this.expenseAccountLabel.set(this.product.expense_account_name);
      }

      this.service
        .getForm(this.product.id)
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => {
            if (!response.data) return;
            this.product = { ...this.product, ...response.data };
            this.originalData = JSON.parse(JSON.stringify(this.product));
            this.form.patchValue({
              name: response.data.name,
              price: response.data.price,
              purchase_tax_ids: this.extractTaxIds(response.data.purchase_tax_ids),
              sales_tax_ids: this.extractTaxIds(response.data.sales_tax_ids),
              income_account_id: response.data.income_account_id ?? null,
              expense_account_id: response.data.expense_account_id ?? null,
            });

            if (response.data.income_account_name) {
              this.incomeAccountLabel.set(response.data.income_account_name);
            }
            if (response.data.expense_account_name) {
              this.expenseAccountLabel.set(response.data.expense_account_name);
            }
          },
          error: () => {},
        });
    }
  }

  loadTaxes(): void {
    this.isTaxesLoading.set(true);
    this.taxesLoadFailed.set(false);

    this.taxService.getTaxDropdownList('bills').pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isTaxesLoading.set(false);
        if (response.status === false) {
          this.taxesLoadFailed.set(true);
          return;
        }
        this.purchaseTaxes.set((response.data ?? []).filter((tax) => Number(tax.id) > 0 && Boolean(tax.name?.trim())));
      },
      error: () => {
        this.isTaxesLoading.set(false);
        this.taxesLoadFailed.set(true);
      },
    });

    this.taxService.getTaxDropdownList('sales').pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isTaxesLoading.set(false);
        if (response.status === false) {
          this.taxesLoadFailed.set(true);
          return;
        }
        this.salesTaxes.set((response.data ?? []).filter((tax) => Number(tax.id) > 0 && Boolean(tax.name?.trim())));
      },
      error: () => {
        this.isTaxesLoading.set(false);
        this.taxesLoadFailed.set(true);
      },
    });
  }

  loadAccounts(): void {
    this.isAccountsLoading.set(true);
    this.accountsLoadFailed.set(false);

    this.service.getAccountDropdown().pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.isAccountsLoading.set(false);
        if (response.status === false) {
          this.accountsLoadFailed.set(true);
          return;
        }
        this.accounts.set(response.data ?? []);
      },
      error: () => {
        this.isAccountsLoading.set(false);
        this.accountsLoadFailed.set(true);
      },
    });
  }

  onPurchaseTaxesSelected(selectedTaxValues: CommonDropdownValue[]): void {
    const ids = selectedTaxValues.map(Number).filter((taxId) => taxId > 0);
    this.form.controls.purchase_tax_ids.setValue(ids);
    this.form.controls.purchase_tax_ids.markAsDirty();
    this.form.controls.purchase_tax_ids.markAsTouched();
  }

  onSalesTaxesSelected(selectedTaxValues: CommonDropdownValue[]): void {
    const ids = selectedTaxValues.map(Number).filter((taxId) => taxId > 0);
    this.form.controls.sales_tax_ids.setValue(ids);
    this.form.controls.sales_tax_ids.markAsDirty();
    this.form.controls.sales_tax_ids.markAsTouched();
  }

  close(): void {
    if (!this.isSubmitting()) this.activeModal.dismiss();
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();

    if (this.product) {
      const trimmedName = value.name?.trim() || '';
      if (!trimmedName) {
        this.toast.error('System product name is required');
        return;
      }

      const newPurchaseTaxIds = this.normalizeTaxIds(value.purchase_tax_ids);
      if (!newPurchaseTaxIds.length) {
        this.toast.error('Purchase tax is required');
        return;
      }

      const newSalesTaxIds = this.normalizeTaxIds(value.sales_tax_ids);
      if (!newSalesTaxIds.length) {
        this.toast.error('Sales tax is required');
        return;
      }

      const payload: SystemProductPayload = {};

      const initialName = String(this.originalData?.name ?? this.product.name ?? '').trim();
      if (trimmedName !== initialName) {
        payload.name = trimmedName;
      }

      const initialPrice = this.originalData?.price !== undefined ? this.originalData.price : (this.product.price ?? null);
      if (value.price !== initialPrice) {
        payload.price = value.price;
      }

      const initialPurchaseTaxIds = this.extractTaxIds(this.originalData?.purchase_tax_ids ?? this.product.purchase_tax_ids);
      const isPurchaseTaxesChanged =
        newPurchaseTaxIds.length !== initialPurchaseTaxIds.length ||
        newPurchaseTaxIds.some((id, idx) => id !== initialPurchaseTaxIds[idx]);
      if (isPurchaseTaxesChanged) {
        payload.purchase_tax_ids = newPurchaseTaxIds;
      }

      const initialSalesTaxIds = this.extractTaxIds(this.originalData?.sales_tax_ids ?? this.product.sales_tax_ids);
      const isSalesTaxesChanged =
        newSalesTaxIds.length !== initialSalesTaxIds.length ||
        newSalesTaxIds.some((id, idx) => id !== initialSalesTaxIds[idx]);
      if (isSalesTaxesChanged) {
        payload.sales_tax_ids = newSalesTaxIds;
      }

      const initialIncomeAcc = Number(this.originalData?.income_account_id ?? this.product.income_account_id ?? 0);
      const newIncomeAcc = value.income_account_id ? Number(value.income_account_id) : 0;
      if (newIncomeAcc !== initialIncomeAcc) {
        payload.income_account_id = newIncomeAcc;
      }

      const initialExpenseAcc = Number(this.originalData?.expense_account_id ?? this.product.expense_account_id ?? 0);
      const newExpenseAcc = value.expense_account_id ? Number(value.expense_account_id) : 0;
      if (newExpenseAcc !== initialExpenseAcc) {
        payload.expense_account_id = newExpenseAcc;
      }

      if (Object.keys(payload).length === 0) {
        this.toast.info('No changes detected');
        this.activeModal.close(false);
        return;
      }

      this.isSubmitting.set(true);
      this.service.update(this.product.id, payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (r) => {
          this.isSubmitting.set(false);
          if (!r.status) {
            this.toast.error(r.message?.trim() || 'Failed to save system product');
            return;
          }
          this.toast.success(r.message?.trim() || 'System product updated successfully');
          this.activeModal.close(true);
        },
        error: (e: Error) => {
          this.isSubmitting.set(false);
          this.toast.error(e.message?.trim() || 'Failed to save system product');
        },
      });
      return;
    }

    const payload: SystemProductPayload = {
      name: value.name?.trim() || '',
      price: value.price,
      purchase_tax_ids: this.normalizeTaxIds(value.purchase_tax_ids),
      sales_tax_ids: this.normalizeTaxIds(value.sales_tax_ids),
      income_account_id: value.income_account_id ? Number(value.income_account_id) : null,
      expense_account_id: value.expense_account_id ? Number(value.expense_account_id) : null,
    };

    if (!payload.name) {
      this.toast.error('System product name is required');
      return;
    }

    if (!payload.purchase_tax_ids?.length) {
      this.toast.error('Purchase tax is required');
      return;
    }

    if (!payload.sales_tax_ids?.length) {
      this.toast.error('Sales tax is required');
      return;
    }

    this.isSubmitting.set(true);
    this.service.create(payload).pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.isSubmitting.set(false);
        if (!r.status) {
          this.toast.error(r.message?.trim() || 'Failed to save system product');
          return;
        }
        this.toast.success(r.message?.trim() || 'System product created successfully');
        this.activeModal.close(true);
      },
      error: (e: Error) => {
        this.isSubmitting.set(false);
        this.toast.error(e.message?.trim() || 'Failed to save system product');
      },
    });
  }

  private extractTaxIds(values: unknown): number[] {
    const ids: number[] = [];

    if (Array.isArray(values)) {
      for (const item of values) {
        if (item && typeof item === 'object') {
          const record = item as { id?: unknown; tax_id?: unknown };
          ids.push(Number(record.id ?? record.tax_id));
        } else {
          ids.push(Number(item));
        }
      }
    }

    return this.normalizeTaxIds(ids);
  }

  private normalizeTaxIds(values: unknown): number[] {
    if (!Array.isArray(values)) return [];
    return values
      .map(Number)
      .filter((taxId) => Number.isFinite(taxId) && taxId > 0)
      .sort((a, b) => a - b);
  }
}
