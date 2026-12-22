import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder } from '@angular/forms';
import { take } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { CommonDropdownOption } from '../../../shared/components/common-dropdown/common-dropdown.component';
import {
  ClientAccountDropdownItem,
  ClientAccountSettingsData,
  EditClientAccountSettingsPayload,
} from './account-configuration.model';
import { AccountConfigurationService } from './account-configuration.service';

@Component({
  selector: 'app-account-configuration',
  standalone: false,
  templateUrl: './account-configuration.component.html',
  styleUrl: './account-configuration.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountConfigurationComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly toastService = inject(ToastService);
  private readonly accountConfigService = inject(AccountConfigurationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);

  readonly canEdit = this.authService.canManageClientChartOfAccounts;
  readonly isLoading = signal(false);
  readonly isEditing = signal(false);
  readonly isSaving = signal(false);
  readonly isAccountsLoading = signal(false);
  readonly accounts = signal<ClientAccountDropdownItem[]>([]);

  readonly salesAccountLabel = signal('');
  readonly purchaseAccountLabel = signal('');
  readonly receivableAccountLabel = signal('');
  readonly payableAccountLabel = signal('');
  readonly taxReceivedAccountLabel = signal('');
  readonly taxPaidAccountLabel = signal('');
  readonly paymentAccountLabel = signal('');
  readonly inventoryAccountLabel = signal('');
  readonly cogsAccountLabel = signal('');

  readonly accountOptions = computed<CommonDropdownOption[]>(() =>
    this.accounts().map((account) => ({
      id: account.id,
      name: account.code ? `${account.code} - ${account.name}` : account.name,
      value: account.id,
    })),
  );

  private initialConfigData: ClientAccountSettingsData = {
    default_sales_account_id: null,
    default_purchase_account_id: null,
    default_account_receivable_id: null,
    default_account_payable_id: null,
    default_account_tax_received_id: null,
    default_account_tax_paid_id: null,
    default_payment_account_id: null,
    default_inventory_account_id: null,
    default_cogs_account_id: null,
  };

  readonly accountConfigForm = this.formBuilder.group({
    default_sales_account_id: [null as number | null],
    default_purchase_account_id: [null as number | null],
    default_account_receivable_id: [null as number | null],
    default_account_payable_id: [null as number | null],
    default_account_tax_received_id: [null as number | null],
    default_account_tax_paid_id: [null as number | null],
    default_payment_account_id: [null as number | null],
    default_inventory_account_id: [null as number | null],
    default_cogs_account_id: [null as number | null],
  });

  ngOnInit(): void {
    this.accountConfigForm.disable();
    this.loadAccountsDropdown();
    this.loadConfiguration();
  }

  toggleEdit(): void {
    if (!this.canEdit()) return;
    if (!this.isEditing()) {
      this.isEditing.set(true);
      this.accountConfigForm.enable();
      this.accountConfigForm.markAsUntouched();
    }
  }

  cancelEdit(): void {
    this.isEditing.set(false);
    this.accountConfigForm.disable();
    this.populateForm(this.initialConfigData);
    this.accountConfigForm.markAsUntouched();
  }

  saveSettings(): void {
    const formValue = this.accountConfigForm.getRawValue();
    const payload: EditClientAccountSettingsPayload = {};

    const accountFieldKeys: (keyof EditClientAccountSettingsPayload)[] = [
      'default_sales_account_id',
      'default_purchase_account_id',
      'default_account_receivable_id',
      'default_account_payable_id',
      'default_account_tax_received_id',
      'default_account_tax_paid_id',
      'default_payment_account_id',
      'default_inventory_account_id',
      'default_cogs_account_id',
    ];

    for (const fieldKey of accountFieldKeys) {
      const currentAccountId = formValue[fieldKey] ? Number(formValue[fieldKey]) : 0;
      const initialAccountId = this.initialConfigData[fieldKey] ? Number(this.initialConfigData[fieldKey]) : 0;
      if (currentAccountId !== initialAccountId) {
        payload[fieldKey] = currentAccountId;
      }
    }

    if (Object.keys(payload).length === 0) {
      this.toastService.info('No changes detected');
      return;
    }

    this.isSaving.set(true);
    this.accountConfigService
      .updateAccountSettings(payload)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isSaving.set(false);
          if (response?.status) {
            this.initialConfigData = {
              ...this.initialConfigData,
              ...payload,
            };
            this.updateLabelsFromOptions(payload);
            this.isEditing.set(false);
            this.accountConfigForm.disable();
            this.toastService.success(
              response?.message || 'Account settings updated successfully',
            );
          } else {
            this.toastService.error(
              response?.message || 'Failed to update account settings',
            );
          }
        },
        error: (error: Error) => {
          this.isSaving.set(false);
          this.toastService.error(error.message || 'Failed to update account settings');
        },
      });
  }

  private loadAccountsDropdown(): void {
    this.isAccountsLoading.set(true);
    this.accountConfigService
      .getAccountDropdown()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isAccountsLoading.set(false);
          if (response?.status && Array.isArray(response?.data)) {
            this.accounts.set(response.data);
            this.updateLabelsFromOptions(this.initialConfigData);
          }
        },
        error: () => {
          this.isAccountsLoading.set(false);
        },
      });
  }

  private loadConfiguration(): void {
    this.isLoading.set(true);
    this.accountConfigService
      .getAccountSettings()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status && response?.data) {
            const data = (response.data as { record?: ClientAccountSettingsData }).record || response.data;
            this.initialConfigData = {
              industry_id: data.industry_id,
              default_sales_account_id:
                data.default_sales_account_id !== undefined && data.default_sales_account_id !== null
                  ? Number(data.default_sales_account_id)
                  : null,
              default_sales_account_name: data.default_sales_account_name,
              default_sales_account_code: data.default_sales_account_code,
              default_purchase_account_id:
                data.default_purchase_account_id !== undefined && data.default_purchase_account_id !== null
                  ? Number(data.default_purchase_account_id)
                  : null,
              default_purchase_account_name: data.default_purchase_account_name,
              default_purchase_account_code: data.default_purchase_account_code,
              default_account_receivable_id:
                data.default_account_receivable_id !== undefined && data.default_account_receivable_id !== null
                  ? Number(data.default_account_receivable_id)
                  : null,
              default_account_receivable_name: data.default_account_receivable_name,
              default_account_receivable_code: data.default_account_receivable_code,
              default_account_payable_id:
                data.default_account_payable_id !== undefined && data.default_account_payable_id !== null
                  ? Number(data.default_account_payable_id)
                  : null,
              default_account_payable_name: data.default_account_payable_name,
              default_account_payable_code: data.default_account_payable_code,
              default_account_tax_received_id:
                data.default_account_tax_received_id !== undefined && data.default_account_tax_received_id !== null
                  ? Number(data.default_account_tax_received_id)
                  : null,
              default_account_tax_received_name: data.default_account_tax_received_name,
              default_account_tax_received_code: data.default_account_tax_received_code,
              default_account_tax_paid_id:
                data.default_account_tax_paid_id !== undefined && data.default_account_tax_paid_id !== null
                  ? Number(data.default_account_tax_paid_id)
                  : null,
              default_account_tax_paid_name: data.default_account_tax_paid_name,
              default_account_tax_paid_code: data.default_account_tax_paid_code,
              default_payment_account_id:
                data.default_payment_account_id !== undefined && data.default_payment_account_id !== null
                  ? Number(data.default_payment_account_id)
                  : null,
              default_payment_account_name: data.default_payment_account_name,
              default_payment_account_code: data.default_payment_account_code,
              default_inventory_account_id:
                data.default_inventory_account_id !== undefined && data.default_inventory_account_id !== null
                  ? Number(data.default_inventory_account_id)
                  : null,
              default_inventory_account_name: data.default_inventory_account_name,
              default_inventory_account_code: data.default_inventory_account_code,
              default_cogs_account_id:
                data.default_cogs_account_id !== undefined && data.default_cogs_account_id !== null
                  ? Number(data.default_cogs_account_id)
                  : null,
              default_cogs_account_name: data.default_cogs_account_name,
              default_cogs_account_code: data.default_cogs_account_code,
            };

            this.updateLabelsFromData(this.initialConfigData);
            this.populateForm(this.initialConfigData);
          }
        },
        error: (error: Error) => {
          this.isLoading.set(false);
          this.toastService.error(error.message || 'Failed to load account settings');
        },
      });
  }

  private populateForm(data: ClientAccountSettingsData): void {
    this.accountConfigForm.patchValue({
      default_sales_account_id: data.default_sales_account_id,
      default_purchase_account_id: data.default_purchase_account_id,
      default_account_receivable_id: data.default_account_receivable_id,
      default_account_payable_id: data.default_account_payable_id,
      default_account_tax_received_id: data.default_account_tax_received_id,
      default_account_tax_paid_id: data.default_account_tax_paid_id,
      default_payment_account_id: data.default_payment_account_id,
      default_inventory_account_id: data.default_inventory_account_id,
      default_cogs_account_id: data.default_cogs_account_id,
    });
  }

  private updateLabelsFromData(data: ClientAccountSettingsData): void {
    this.salesAccountLabel.set(
      data.default_sales_account_code && data.default_sales_account_name
        ? `${data.default_sales_account_code} - ${data.default_sales_account_name}`
        : data.default_sales_account_name || '',
    );
    this.purchaseAccountLabel.set(
      data.default_purchase_account_code && data.default_purchase_account_name
        ? `${data.default_purchase_account_code} - ${data.default_purchase_account_name}`
        : data.default_purchase_account_name || '',
    );
    this.receivableAccountLabel.set(
      data.default_account_receivable_code && data.default_account_receivable_name
        ? `${data.default_account_receivable_code} - ${data.default_account_receivable_name}`
        : data.default_account_receivable_name || '',
    );
    this.payableAccountLabel.set(
      data.default_account_payable_code && data.default_account_payable_name
        ? `${data.default_account_payable_code} - ${data.default_account_payable_name}`
        : data.default_account_payable_name || '',
    );
    this.taxReceivedAccountLabel.set(
      data.default_account_tax_received_code && data.default_account_tax_received_name
        ? `${data.default_account_tax_received_code} - ${data.default_account_tax_received_name}`
        : data.default_account_tax_received_name || '',
    );
    this.taxPaidAccountLabel.set(
      data.default_account_tax_paid_code && data.default_account_tax_paid_name
        ? `${data.default_account_tax_paid_code} - ${data.default_account_tax_paid_name}`
        : data.default_account_tax_paid_name || '',
    );
    this.paymentAccountLabel.set(
      data.default_payment_account_code && data.default_payment_account_name
        ? `${data.default_payment_account_code} - ${data.default_payment_account_name}`
        : data.default_payment_account_name || '',
    );
    this.inventoryAccountLabel.set(
      data.default_inventory_account_code && data.default_inventory_account_name
        ? `${data.default_inventory_account_code} - ${data.default_inventory_account_name}`
        : data.default_inventory_account_name || '',
    );
    this.cogsAccountLabel.set(
      data.default_cogs_account_code && data.default_cogs_account_name
        ? `${data.default_cogs_account_code} - ${data.default_cogs_account_name}`
        : data.default_cogs_account_name || '',
    );
  }

  private updateLabelsFromOptions(data: Partial<ClientAccountSettingsData>): void {
    const list = this.accounts();
    if (!list.length) return;

    const findLabel = (id?: number | null): string => {
      if (!id) return '';
      const matched = list.find((acc) => acc.id === id);
      if (!matched) return '';
      return matched.code ? `${matched.code} - ${matched.name}` : matched.name;
    };

    if (data.default_sales_account_id) {
      const lbl = findLabel(data.default_sales_account_id);
      if (lbl) this.salesAccountLabel.set(lbl);
    }
    if (data.default_purchase_account_id) {
      const lbl = findLabel(data.default_purchase_account_id);
      if (lbl) this.purchaseAccountLabel.set(lbl);
    }
    if (data.default_account_receivable_id) {
      const lbl = findLabel(data.default_account_receivable_id);
      if (lbl) this.receivableAccountLabel.set(lbl);
    }
    if (data.default_account_payable_id) {
      const lbl = findLabel(data.default_account_payable_id);
      if (lbl) this.payableAccountLabel.set(lbl);
    }
    if (data.default_account_tax_received_id) {
      const lbl = findLabel(data.default_account_tax_received_id);
      if (lbl) this.taxReceivedAccountLabel.set(lbl);
    }
    if (data.default_account_tax_paid_id) {
      const lbl = findLabel(data.default_account_tax_paid_id);
      if (lbl) this.taxPaidAccountLabel.set(lbl);
    }
    if (data.default_payment_account_id) {
      const lbl = findLabel(data.default_payment_account_id);
      if (lbl) this.paymentAccountLabel.set(lbl);
    }
    if (data.default_inventory_account_id) {
      const lbl = findLabel(data.default_inventory_account_id);
      if (lbl) this.inventoryAccountLabel.set(lbl);
    }
    if (data.default_cogs_account_id) {
      const lbl = findLabel(data.default_cogs_account_id);
      if (lbl) this.cogsAccountLabel.set(lbl);
    }
  }
}
