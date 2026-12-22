import { ProfitAndLossRow } from './profit-and-loss.model';

/**
 * Report row keys consumed by the KPI strip, with their legacy API keys.
 *
 * The KPI strip must never recalculate accounting totals. Each KPI is the exact
 * value of the matching statement row, so a KPI can never drift from the table
 * subtotal it summarises. The legacy keys only exist because older API builds
 * returned different row keys; an unknown key therefore means an incompatible
 * API payload, not a zero balance.
 */
export const PNL_KPI_ROWS = {
  revenue: ['revenue'],
  costOfSales: ['cost_of_sales'],
  grossProfit: ['gross_profit'],
  operatingExpenses: ['operating_expenses', 'expense'],
  ebitda: ['ebitda'],
  depreciationAmortization: ['depreciation_amortization'],
  operatingProfit: ['operating_profit', 'net_operating_income'],
  financeCosts: ['finance_costs'],
  profitBeforeTax: ['profit_before_tax', 'net_income'],
  incomeTax: ['income_tax'],
  profitAfterTax: ['profit_after_tax', 'net_income'],
} as const;

export type PnlKpiKey = keyof typeof PNL_KPI_ROWS;

export interface PnlKpiSummary {
  revenue: number;
  costOfSales: number;
  grossProfit: number;
  operatingExpenses: number;
  ebitda: number;
  depreciationAmortization: number;
  operatingProfit: number;
  financeCosts: number;
  profitBeforeTax: number;
  incomeTax: number;
  profitAfterTax: number;
}

/** Finds the report row backing a KPI, preferring the current key over legacy keys. */
export function findKpiRow(
  rows: readonly ProfitAndLossRow[] | null | undefined,
  key: PnlKpiKey,
): ProfitAndLossRow | undefined {
  const candidates: readonly string[] = PNL_KPI_ROWS[key];
  for (const candidate of candidates) {
    const row = rows?.find((r) => r.key === candidate);
    if (row) return row;
  }
  return undefined;
}

/**
 * Reads a KPI value from the report rows for one period column.
 * `columnIndex` is 0 for the current period and 1..N for comparison periods.
 */
export function resolveKpiValue(
  rows: readonly ProfitAndLossRow[] | null | undefined,
  key: PnlKpiKey,
  columnIndex = 0,
): number {
  const row = findKpiRow(rows, key);
  const value = Number(row?.values?.[columnIndex] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

/** Builds the KPI strip values from the report rows of one period column. */
export function buildKpiSummary(
  rows: readonly ProfitAndLossRow[] | null | undefined,
  columnIndex = 0,
): PnlKpiSummary {
  return {
    revenue: resolveKpiValue(rows, 'revenue', columnIndex),
    costOfSales: resolveKpiValue(rows, 'costOfSales', columnIndex),
    grossProfit: resolveKpiValue(rows, 'grossProfit', columnIndex),
    operatingExpenses: resolveKpiValue(rows, 'operatingExpenses', columnIndex),
    ebitda: resolveKpiValue(rows, 'ebitda', columnIndex),
    depreciationAmortization: resolveKpiValue(rows, 'depreciationAmortization', columnIndex),
    operatingProfit: resolveKpiValue(rows, 'operatingProfit', columnIndex),
    financeCosts: resolveKpiValue(rows, 'financeCosts', columnIndex),
    profitBeforeTax: resolveKpiValue(rows, 'profitBeforeTax', columnIndex),
    incomeTax: resolveKpiValue(rows, 'incomeTax', columnIndex),
    profitAfterTax: resolveKpiValue(rows, 'profitAfterTax', columnIndex),
  };
}

/** Rows the API legitimately omits when the chart of accounts has none (e.g. no finance costs). */
export const PNL_OPTIONAL_KPI_ROWS: ReadonlySet<PnlKpiKey> = new Set<PnlKpiKey>(['financeCosts']);

/** True when the payload is missing any KPI row the strip depends on. */
export function missingKpiRowKeys(
  rows: readonly ProfitAndLossRow[] | null | undefined,
): PnlKpiKey[] {
  return (Object.keys(PNL_KPI_ROWS) as PnlKpiKey[]).filter(
    (key) => !PNL_OPTIONAL_KPI_ROWS.has(key) && !findKpiRow(rows, key),
  );
}
