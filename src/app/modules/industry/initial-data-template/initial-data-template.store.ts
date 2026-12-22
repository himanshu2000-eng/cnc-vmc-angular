import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { INITIAL_DATA_TEMPLATE_KEY_PREFIX } from '../../../core/utils/storage-keys';
import { ToastService } from '../../../core/services/toast.service';
import { ClientUserRoleModuleGroup } from '../../../modules/client-roles/client-roles.model';
import {
  InitialDataTemplateData,
  InitialFuelType,
  InitialPaymentTerm,
  InitialPaymentType,
  InitialProduct,
  InitialRole,
  InitialShiftType,
  InitialTax,
  InitialAccount,
  emptyInitialDataTemplate,
  nextRecordId,
  normalizeInitialDataTemplate,
} from './initial-data-template.model';
import { InitialDataTemplateService } from './initial-data-template.service';

@Injectable({
  providedIn: 'root',
})
export class InitialDataTemplateStore {
  private readonly templateService = inject(InitialDataTemplateService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isLoading = signal(false);
  readonly template = signal<InitialDataTemplateData>(emptyInitialDataTemplate());
  private industryId = 0;

  load(industryId: number): void {
    this.industryId = industryId;
    this.clearStoredTemplate();
    this.template.set(emptyInitialDataTemplate());

    this.isLoading.set(true);
    this.templateService
      .getInitialDataTemplate(industryId)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isLoading.set(false);
          if (response?.status === false) {
            this.toastService.error(response.message || 'Failed to load data template');
            return;
          }
          this.saveTemplate(normalizeInitialDataTemplate(response?.data));
        },
        error: (error) => {
          this.isLoading.set(false);
          this.toastService.error(error?.error?.message || 'Failed to load data template');
        },
      });
  }

  saveTax(tax: Omit<InitialTax, 'id'> & { id?: number | null }): void {
    const current = this.template();
    const taxes = [...current.taxes];
    const existingIndex = taxes.findIndex((item) => item.id === tax.id);
    const savedTax: InitialTax = {
      id: existingIndex >= 0 ? taxes[existingIndex].id : nextRecordId(taxes),
      name: tax.name.trim(),
      percentage: Number(tax.percentage) || 0,
      type_id: Number(tax.type_id),
      type_name: tax.type_name,
      is_active: tax.is_active !== false,
      is_vat: tax.is_vat === true,
      min_unit_tax: Number(tax.min_unit_tax || 0),
    };

    if (existingIndex >= 0) {
      taxes[existingIndex] = savedTax;
    } else {
      taxes.push(savedTax);
    }

    this.saveTemplate({ ...current, taxes });
  }

  deleteTax(taxId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      taxes: current.taxes.filter((tax) => tax.id !== taxId),
      fuel_types: current.fuel_types.map((fuel) => ({
        ...fuel,
        sales_tax_ids: fuel.sales_tax_ids.filter((id) => id !== taxId),
        purchase_tax_ids: fuel.purchase_tax_ids.filter((id) => id !== taxId),
      })),
      products: current.products.map((product) => ({
        ...product,
        sales_tax_ids: product.sales_tax_ids.filter((id) => id !== taxId),
        purchase_tax_ids: product.purchase_tax_ids.filter((id) => id !== taxId),
      })),
    });
  }

  saveFuel(fuel: Omit<InitialFuelType, 'id'> & { id?: number | null }): void {
    const current = this.template();
    const fuelTypes = [...current.fuel_types];
    const existingIndex = fuelTypes.findIndex((item) => item.id === fuel.id);
    const savedFuel: InitialFuelType = {
      id: existingIndex >= 0 ? fuelTypes[existingIndex].id : nextRecordId(fuelTypes),
      name: fuel.name.trim(),
      unit_id: fuel.unit_id,
      is_cng: Boolean(fuel.is_cng),
      color_code: fuel.color_code || null,
      sales_tax_ids: fuel.sales_tax_ids,
      purchase_tax_ids: fuel.purchase_tax_ids,
    };

    if (existingIndex >= 0) {
      fuelTypes[existingIndex] = savedFuel;
    } else {
      fuelTypes.push(savedFuel);
    }

    this.saveTemplate({ ...current, fuel_types: fuelTypes });
  }

  deleteFuel(fuelId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      fuel_types: current.fuel_types.filter((fuel) => fuel.id !== fuelId),
    });
  }

  saveProduct(product: Omit<InitialProduct, 'id'> & { id?: number | null }): void {
    const current = this.template();
    const products = [...current.products];
    const existingIndex = products.findIndex((item) => item.id === product.id);
    const savedProduct: InitialProduct = {
      id: existingIndex >= 0 ? products[existingIndex].id : nextRecordId(products),
      name: product.name.trim(),
      price: Number(product.price) || 0,
      color_code: product.color_code ?? null,
      sales_tax_ids: product.sales_tax_ids,
      purchase_tax_ids: product.purchase_tax_ids,
      available_quantity: Number(product.available_quantity) || 0,
    };

    if (existingIndex >= 0) {
      products[existingIndex] = savedProduct;
    } else {
      products.push(savedProduct);
    }

    this.saveTemplate({ ...current, products });
  }

  deleteProduct(productId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      products: current.products.filter((product) => product.id !== productId),
    });
  }

  saveShiftType(shiftType: Omit<InitialShiftType, 'id'> & { id?: number | null }): void {
    const current = this.template();
    const shiftTypes = [...current.shift_types];
    const existingIndex = shiftTypes.findIndex((item) => item.id === shiftType.id);
    const savedShift: InitialShiftType = {
      id: existingIndex >= 0 ? shiftTypes[existingIndex].id : nextRecordId(shiftTypes),
      name: shiftType.name.trim(),
      start_time: shiftType.start_time,
      end_time: shiftType.end_time,
    };

    if (existingIndex >= 0) {
      shiftTypes[existingIndex] = savedShift;
    } else {
      shiftTypes.push(savedShift);
    }

    this.saveTemplate({ ...current, shift_types: shiftTypes });
  }

  deleteShiftType(shiftTypeId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      shift_types: current.shift_types.filter((item) => item.id !== shiftTypeId),
    });
  }

  saveRole(roleId: number | null, name: string, groups: ClientUserRoleModuleGroup[]): void {
    const current = this.template();
    const roles = [...current.roles];
    const existingIndex = roles.findIndex((role) => role.id === roleId);
    const existingRole = existingIndex >= 0 ? roles[existingIndex] : null;
    const savedRole: InitialRole = {
      ...(existingRole ?? {}),
      id: existingRole ? existingRole.id : nextRecordId(roles),
      name: name.trim(),
      is_template: existingRole?.is_template ?? true,
    };

    for (const group of groups) {
      for (const permission of group.permissions) {
        const permissionKey = permission.key?.trim();
        if (!permissionKey) continue;
        savedRole[permissionKey] = permission.is_enabled === true;
      }
    }

    if (existingIndex >= 0) {
      roles[existingIndex] = savedRole;
    } else {
      roles.push(savedRole);
    }

    this.saveTemplate({ ...current, roles });
  }

  deleteRole(roleId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      roles: current.roles.filter((role) => role.id !== roleId),
    });
  }

  savePaymentType(paymentType: Omit<InitialPaymentType, 'id'> & { id?: number | null }): void {
    const current = this.template();
    const paymentTypes = [...current.payment_types];
    const existingIndex = paymentTypes.findIndex((item) => item.id === paymentType.id);
    const savedPayment: InitialPaymentType = {
      id: existingIndex >= 0 ? paymentTypes[existingIndex].id : nextRecordId(paymentTypes),
      name: paymentType.name.trim(),
      type_id: Number(paymentType.type_id) || 1,
      type_name: paymentType.type_name ?? null,
      type_code: paymentType.type_code ?? null,
    };

    if (existingIndex >= 0) {
      paymentTypes[existingIndex] = savedPayment;
    } else {
      paymentTypes.push(savedPayment);
    }

    this.saveTemplate({ ...current, payment_types: paymentTypes });
  }

  deletePaymentType(paymentTypeId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      payment_types: current.payment_types.filter((paymentType) => paymentType.id !== paymentTypeId),
    });
  }

  saveAccount(account: Omit<InitialAccount, 'id'> & { id?: number | null }): void {
    const current = this.template();
    const accounts = [...(current.chart_of_accounts || [])];
    const existingIndex = accounts.findIndex((item) => item.id === account.id);
    const existingAccount = existingIndex >= 0 ? accounts[existingIndex] : null;
    const savedAccount: InitialAccount = {
      ...(existingAccount ?? {}),
      id: existingAccount ? existingAccount.id : nextRecordId(accounts),
      code: account.code.trim(),
      name: account.name.trim(),
      account_type_id: Number(account.account_type_id),
      account_type_name: account.account_type_name || '',
      industry_id: account.industry_id ?? null,
    };

    if (existingIndex >= 0) {
      accounts[existingIndex] = savedAccount;
    } else {
      accounts.push(savedAccount);
    }

    this.saveTemplate({ ...current, chart_of_accounts: accounts });
  }

  deleteAccount(accountId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      chart_of_accounts: (current.chart_of_accounts || []).filter((account) => account.id !== accountId),
    });
  }

  savePaymentTerm(paymentTerm: Omit<InitialPaymentTerm, 'id'> & { id?: number | null }): void {
    const current = this.template();
    const paymentTerms = [...(current.payment_terms || [])];
    const existingIndex = paymentTerms.findIndex((item) => item.id === paymentTerm.id);
    const savedPaymentTerm: InitialPaymentTerm = {
      id: existingIndex >= 0 ? paymentTerms[existingIndex].id : nextRecordId(paymentTerms),
      name: paymentTerm.name.trim(),
      days: Number(paymentTerm.days) || 0,
    };

    if (existingIndex >= 0) {
      paymentTerms[existingIndex] = savedPaymentTerm;
    } else {
      paymentTerms.push(savedPaymentTerm);
    }

    this.saveTemplate({ ...current, payment_terms: paymentTerms });
  }

  deletePaymentTerm(paymentTermId: number): void {
    const current = this.template();
    this.saveTemplate({
      ...current,
      payment_terms: (current.payment_terms || []).filter((paymentTerm) => paymentTerm.id !== paymentTermId),
    });
  }

  getRole(roleId: number): InitialRole | null {
    return this.template().roles.find((role) => role.id === roleId) ?? null;
  }

  clearStoredTemplate(): void {
    if (!this.industryId) return;
    localStorage.removeItem(this.storageKey());
  }

  private saveTemplate(template: InitialDataTemplateData): void {
    if (!this.industryId) return;
    this.template.set(template);
    localStorage.setItem(this.storageKey(), JSON.stringify(template));
  }

  private storageKey(): string {
    return `${INITIAL_DATA_TEMPLATE_KEY_PREFIX}${this.industryId}`;
  }
}
