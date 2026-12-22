import { Injectable } from '@angular/core';
import { TaxBreakdownItem } from '../../core/models/common.model';

interface FormatInrAmountOptions {
  fallback?: string;
  style?: 'currency' | 'simple';
}

export interface LineTaxItem {
  id: number;
  name?: string | null;
  percentage?: number | null;
  min_unit_tax?: number | null;
}

export interface CalculateLineAmountsParams {
  quantity: number;
  price: number;
  taxIds: number[];
  taxes: ReadonlyArray<LineTaxItem>;
  isTaxIncluded?: boolean;
}

export interface CalculatedLineAmounts {
  amount_untaxed: number;
  amount_tax: number;
  amount_total: number;
}

@Injectable({
  providedIn: 'root',
})
export class CommonHelperService {
  toNumber(value: unknown): number {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  roundAmount(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  formatAmount(amount: number | string | null | undefined, options: FormatInrAmountOptions = {}): string {
    const { fallback = '-', style = 'currency' } = options;
    const value = Number(amount);
    if (!Number.isFinite(value)) return fallback;

    if (style === 'simple') {
      return `₹${value.toFixed(2)}`;
    }

    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(value);
  }

  getStateLabel(state: string | null | undefined): string {
    if (!state) return '-';
    return state
      .trim()
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (character) => character.toUpperCase());
  }

  getStatusTone(state: string | null | undefined): string {
    const normalizedState = state?.trim().toLowerCase();
    if (normalizedState === 'posted') return 'posted';
    if (normalizedState === 'confirmed') return 'confirmed';
    if (normalizedState === 'draft') return 'draft';
    if (normalizedState === 'cancel' || normalizedState === 'cancelled') return 'cancel';
    return 'unknown';
  }

  getPaymentStatusTone(status: string | null | undefined): string {
    const normalized = status?.trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (normalized === 'paid' || normalized === 'fully_paid') return 'paid';
    if (normalized === 'partial' || normalized === 'partially_paid') return 'partial';
    if (normalized === 'not_paid' || normalized === 'unpaid') return 'unpaid';
    if (normalized === 'in_payment') return 'in-payment';
    if (normalized === 'reversed') return 'reversed';
    return 'unknown';
  }

  isPaidStatus(status: string | null | undefined, residualAmount?: number | null): boolean {
    const tone = this.getPaymentStatusTone(status);
    if (tone === 'paid' || tone === 'in-payment') return true;
    if (residualAmount !== null && residualAmount !== undefined) {
      const residual = Number(residualAmount);
      if (Number.isFinite(residual) && residual <= 0) {
        return true;
      }
    }
    return false;
  }

  getRecordId(id: unknown): number | null {
    const recordId = Number(id);
    return Number.isFinite(recordId) && recordId > 0 ? recordId : null;
  }

  getTotalRecords(value: number | undefined, fallback: number): number {
    const total = Number(value);
    return Number.isFinite(total) && total >= 0 ? total : fallback;
  }

  /** Finite number, or null (allows 0 / negatives). */
  toNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : null;
  }

  /** Finite number greater than 0, or null. */
  toPositiveNumber(value: unknown): number | null {
    const numberValue = this.toNullableNumber(value);
    return numberValue !== null && numberValue > 0 ? numberValue : null;
  }

  /** Trimmed non-empty string, or null. */
  toNullableText(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    const text = String(value).trim();
    return text.length > 0 ? text : null;
  }

  formatLitres(litres: number, decimals: number = 2): string {
    return litres.toFixed(decimals);
  }

  getServiceProductTaxIds(product: { tax_id?: unknown; tax_ids?: unknown; taxes?: unknown } | null | undefined): number[] {
    if (!product) return [];
    const taxIds = this.toTaxIds(product.tax_ids);
    if (taxIds.length) return taxIds;
    const taxListIds = this.toTaxIds(product.taxes);
    if (taxListIds.length) return taxListIds;
    return this.toTaxIds([product.tax_id]);
  }

  calculateLineAmounts(params: CalculateLineAmountsParams): CalculatedLineAmounts {
    const safeQuantity = this.toNumber(params.quantity);
    const safePrice = this.toNumber(params.price);
    const taxIds = params.taxIds ?? [];
    const selectedTaxes = (params.taxes ?? []).filter((tax) => taxIds.includes(Number(tax.id)));
    const taxPercentage = selectedTaxes
      .reduce((total, tax) => total + this.toNumber(tax.percentage), 0);
    const minUnitTax = selectedTaxes
      .reduce((total, tax) => total + this.toNumber(tax.min_unit_tax), 0);
    const lineBase = this.roundAmount(safeQuantity * safePrice);
    const floorTax = this.roundAmount(safeQuantity * minUnitTax);

    if (params.isTaxIncluded) {
      const amountTotal = lineBase;
      const rate = taxPercentage / 100;
      const baseUntaxed = rate > 0
        ? this.roundAmount(amountTotal / (1 + rate))
        : amountTotal;
      const percentageTax = this.roundAmount(amountTotal - baseUntaxed);
      const amountTax = Math.min(amountTotal, Math.max(percentageTax, floorTax));
      const amountUntaxed = this.roundAmount(amountTotal - amountTax);

      return {
        amount_untaxed: amountUntaxed,
        amount_tax: amountTax,
        amount_total: amountTotal,
      };
    }

    const amountUntaxed = lineBase;
    const percentageTax = this.roundAmount((amountUntaxed * taxPercentage) / 100);
    const amountTax = Math.max(percentageTax, floorTax);
    const amountTotal = this.roundAmount(amountUntaxed + amountTax);

    return {
      amount_untaxed: amountUntaxed,
      amount_tax: amountTax,
      amount_total: amountTotal,
    };
  }

  buildTaxBreakdown(
    lines: ReadonlyArray<{ tax_ids?: unknown; amount_untaxed?: unknown; quantity?: unknown }>,
    taxes: ReadonlyArray<LineTaxItem>,
  ): TaxBreakdownItem[] {
    const totals = new Map<number, TaxBreakdownItem>();

    for (const line of lines) {
      const untaxed = this.toNumber(line.amount_untaxed);
      const quantity = this.toNumber(line.quantity);
      for (const taxId of this.toTaxIds(line.tax_ids)) {
        const tax = taxes.find((item) => Number(item.id) === taxId);
        if (!tax) continue;

        const current = totals.get(taxId);
        const percentTax = (untaxed * this.toNumber(tax.percentage)) / 100;
        const floorTax = quantity * this.toNumber(tax.min_unit_tax);
        const amount = this.roundAmount(Math.max(percentTax, floorTax));
        totals.set(taxId, {
          id: taxId,
          name: String(tax.name ?? '').trim() || current?.name || `Tax #${taxId}`,
          amount: this.roundAmount((current?.amount ?? 0) + amount),
          percentage: tax.percentage ?? null,
        });
      }
    }

    return [...totals.values()];
  }

  private toTaxIds(value: unknown): number[] {
    if (!Array.isArray(value)) return [];
    const ids = value.map((item) => {
      if (item && typeof item === 'object') {
        const record = item as { id?: unknown; tax_id?: unknown };
        return Number(record.id ?? record.tax_id);
      }
      return Number(item);
    }).filter((id) => Number.isFinite(id) && id > 0);
    return [...new Set(ids)];
  }
}
