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
import { FormBuilder, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { take } from 'rxjs/operators';
import { ToastService } from '../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import { AdminAccountDropdownItem } from '../../settings/pages/account-settings/account-settings.model';
import {
  CustomerDefaultAccountsData,
  SaveCustomerChartOfAccountsPayload,
} from '../subscription.model';
import { SubscriptionService } from '../subscription.service';

const ACCOUNT_FIELDS = [
  'default_sales_account_id',
  'default_purchase_account_id',
  'default_account_receivable_id',
  'default_account_payable_id',
  'default_account_tax_received_id',
  'default_account_tax_paid_id',
  'default_payment_account_id',
  'default_inventory_account_id',
  'default_cogs_account_id',
] as const;

type AccountFieldKey = typeof ACCOUNT_FIELDS[number];

function toAccountId(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

@Component({
  selector: 'app-load-chart-of-accounts-modal',
  standalone: false,
  templateUrl: './load-chart-of-accounts-modal.component.html',
  styleUrl: './load-chart-of-accounts-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadChartOfAccountsModalComponent implements OnInit {
  readonly activeModal = inject(NgbActiveModal);
  private readonly formBuilder = inject(FormBuilder);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  @Input() customerId: number | null = null;

  readonly isLoading = signal(false);
  readonly isAccountsLoading = signal(false);
  readonly isSaving = signal(false);
  readonly hasChanges = signal(false);
  readonly isChartOfAccountsLoaded = signal(false);

  readonly templateAccounts = signal<AdminAccountDropdownItem[]>([]);

  readonly salesAccountLabel = signal('');
  readonly purchaseAccountLabel = signal('');
  readonly receivableAccountLabel = signal('');
  readonly payableAccountLabel = signal('');
  readonly taxReceivedAccountLabel = signal('');
  readonly taxPaidAccountLabel = signal('');
  readonly paymentAccountLabel = signal('');
  readonly inventoryAccountLabel = signal('');
  readonly cogsAccountLabel = signal('');

  private readonly initialAccountValues = new Map<AccountFieldKey, number | null>();

  readonly accountOptions = computed<CommonDropdownOption[]>(() => {
    return this.templateAccounts().map((acc) => ({
      id: acc.id,
      name: acc.code ? `${acc.code} - ${acc.name}` : acc.name,
      value: acc.id,
    }));
  });

  readonly form = this.formBuilder.group({
    default_sales_account_id: [null as number | null, [Validators.required]],
    default_purchase_account_id: [null as number | null, [Validators.required]],
    default_account_receivable_id: [null as number | null, [Validators.required]],
    default_account_payable_id: [null as number | null, [Validators.required]],
    default_account_tax_received_id: [null as number | null, [Validators.required]],
    default_account_tax_paid_id: [null as number | null, [Validators.required]],
    default_payment_account_id: [null as number | null, [Validators.required]],
    default_inventory_account_id: [null as number | null, [Validators.required]],
    default_cogs_account_id: [null as number | null, [Validators.required]],
  });

  ngOnInit(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.checkChanges();
      this.updateLabelsFromOptions();
    });

    this.loadTemplateAccounts();

    if (this.customerId) {
      this.loadCustomerDefaultAccounts();
    }
  }

  isFieldInvalid(key: AccountFieldKey): boolean {
    const control = this.form.get(key);
    return !!(control && control.invalid && (control.touched || control.dirty));
  }

  close(): void {
    this.activeModal.dismiss();
  }

  save(): void {
    if (this.isChartOfAccountsLoaded()) {
      return;
    }

    if (!this.customerId) {
      this.toastService.error('Customer ID is required');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toastService.error('Please select all required accounts');
      return;
    }

    if (!this.hasChanges() || this.isSaving()) {
      return;
    }

    const chartOfAccounts = this.getChartOfAccountsPayload();
    if (chartOfAccounts.length === 0) {
      this.toastService.error('Chart of accounts template is not loaded yet');
      return;
    }

    const formValue = this.form.getRawValue();

    const payload: SaveCustomerChartOfAccountsPayload = {
      customer_id: this.customerId,
      chart_of_accounts: chartOfAccounts,
      default_sales_account_id: toAccountId(formValue.default_sales_account_id)!,
      default_purchase_account_id: toAccountId(formValue.default_purchase_account_id)!,
      default_account_receivable_id: toAccountId(formValue.default_account_receivable_id)!,
      default_account_payable_id: toAccountId(formValue.default_account_payable_id)!,
      default_account_tax_received_id: toAccountId(formValue.default_account_tax_received_id)!,
      default_account_tax_paid_id: toAccountId(formValue.default_account_tax_paid_id)!,
      default_payment_account_id: toAccountId(formValue.default_payment_account_id)!,
      default_inventory_account_id: toAccountId(formValue.default_inventory_account_id)!,
      default_cogs_account_id: toAccountId(formValue.default_cogs_account_id)!,
    };

    this.isSaving.set(true);
    this.subscriptionService
      .saveCustomerChartOfAccounts(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (response?.status) {
            this.toastService.success(
              response?.message || 'Chart of accounts saved successfully',
            );
            this.activeModal.close(true);
          } else {
            this.toastService.error(
              response?.message || 'Failed to save chart of accounts',
            );
          }
        },
        error: (error: Error) => {
          this.isSaving.set(false);
          this.toastService.error(error.message || 'Failed to save chart of accounts');
        },
      });
  }

  private loadTemplateAccounts(): void {
    if (!this.customerId) return;

    this.isAccountsLoading.set(true);
    this.subscriptionService
      .getAccountTemplateDropdown(this.customerId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountsLoading.set(false);
          if (response?.status && Array.isArray(response.data)) {
            this.templateAccounts.set(response.data);
            this.updateLabelsFromOptions();
          }
        },
        error: () => {
          this.isAccountsLoading.set(false);
        },
      });
  }

  private loadCustomerDefaultAccounts(): void {
    if (!this.customerId) return;

    this.isLoading.set(true);
    this.subscriptionService
      .getCustomerDefaultAccounts(this.customerId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status && response?.data) {
            const data = response.data;

            const isLoaded = Boolean(data.is_chart_of_accounts_loaded);
            this.isChartOfAccountsLoaded.set(isLoaded);

            const patchValues: Partial<Record<AccountFieldKey, number | null>> = {};
            for (const key of ACCOUNT_FIELDS) {
              const val = toAccountId(data[key]);
              this.initialAccountValues.set(key, val);
              patchValues[key] = val;
            }

            this.form.patchValue(patchValues, { emitEvent: false });

            if (isLoaded) {
              this.form.disable();
            } else {
              this.form.enable();
            }

            this.updateLabelsFromData(data);
            this.checkChanges();
          } else {
            this.toastService.error(
              response?.message || 'Failed to load customer default accounts',
            );
          }
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.toastService.error(error.message || 'Failed to load customer default accounts');
        },
      });
  }

  private checkChanges(): void {
    if (!this.isChartOfAccountsLoaded()) {
      this.hasChanges.set(true);
      return;
    }

    const changed = ACCOUNT_FIELDS.some((key) => {
      const current = toAccountId(this.form.get(key)?.value);
      const initial = this.initialAccountValues.get(key) ?? null;
      return current !== null && current !== initial;
    });

    this.hasChanges.set(changed);
  }

  private getChartOfAccountsPayload(): AdminAccountDropdownItem[] {
    return this.templateAccounts();
  }

  private updateLabelsFromData(data: CustomerDefaultAccountsData): void {
    const format = (name?: string | null, code?: string | null): string => {
      if (!name) return '';
      return code ? `${code} - ${name}` : name;
    };

    this.salesAccountLabel.set(format(data.default_sales_account_name, data.default_sales_account_code));
    this.purchaseAccountLabel.set(format(data.default_purchase_account_name, data.default_purchase_account_code));
    this.receivableAccountLabel.set(format(data.default_account_receivable_name, data.default_account_receivable_code));
    this.payableAccountLabel.set(format(data.default_account_payable_name, data.default_account_payable_code));
    this.taxReceivedAccountLabel.set(format(data.default_account_tax_received_name, data.default_account_tax_received_code));
    this.taxPaidAccountLabel.set(format(data.default_account_tax_paid_name, data.default_account_tax_paid_code));
    this.paymentAccountLabel.set(format(data.default_payment_account_name, data.default_payment_account_code));
    this.inventoryAccountLabel.set(format(data.default_inventory_account_name, data.default_inventory_account_code));
    this.cogsAccountLabel.set(format(data.default_cogs_account_name, data.default_cogs_account_code));
  }

  private updateLabelsFromOptions(): void {
    const options = this.accountOptions();
    if (options.length === 0) return;

    const findName = (id: number | null): string => {
      if (!id) return '';
      return options.find((opt) => opt.id === id)?.name ?? '';
    };

    const salesId = this.form.controls.default_sales_account_id.value;
    this.salesAccountLabel.set(salesId ? findName(Number(salesId)) : '');

    const purchaseId = this.form.controls.default_purchase_account_id.value;
    this.purchaseAccountLabel.set(purchaseId ? findName(Number(purchaseId)) : '');

    const recId = this.form.controls.default_account_receivable_id.value;
    this.receivableAccountLabel.set(recId ? findName(Number(recId)) : '');

    const payId = this.form.controls.default_account_payable_id.value;
    this.payableAccountLabel.set(payId ? findName(Number(payId)) : '');

    const taxRecId = this.form.controls.default_account_tax_received_id.value;
    this.taxReceivedAccountLabel.set(taxRecId ? findName(Number(taxRecId)) : '');

    const taxPaidId = this.form.controls.default_account_tax_paid_id.value;
    this.taxPaidAccountLabel.set(taxPaidId ? findName(Number(taxPaidId)) : '');

    const paymentId = this.form.controls.default_payment_account_id.value;
    this.paymentAccountLabel.set(paymentId ? findName(Number(paymentId)) : '');

    const invId = this.form.controls.default_inventory_account_id.value;
    this.inventoryAccountLabel.set(invId ? findName(Number(invId)) : '');

    const cogsId = this.form.controls.default_cogs_account_id.value;
    this.cogsAccountLabel.set(cogsId ? findName(Number(cogsId)) : '');
  }
}
