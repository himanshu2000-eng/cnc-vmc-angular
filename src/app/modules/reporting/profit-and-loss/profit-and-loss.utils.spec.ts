import { ProfitAndLossRow } from './profit-and-loss.model';
import {
  buildKpiSummary,
  findKpiRow,
  missingKpiRowKeys,
  resolveKpiValue,
} from './profit-and-loss.utils';

/** Reference dataset returned by the P&L stored procedure for one period. */
const referenceRows: ProfitAndLossRow[] = [
  row('revenue', 'Revenue', 'account_group', [16172.57]),
  row('cost_of_sales', 'Cost of Sales', 'account_group', [11393.96]),
  row('gross_profit', 'Gross Profit', 'subtotal', [4778.61]),
  row('operating_expenses', 'Operating Expenses', 'account_group', [0]),
  row('ebitda', 'EBITDA', 'subtotal', [4778.61]),
  row('depreciation_amortization', 'Depreciation & Amortization', 'account_group', [500]),
  row('operating_profit', 'Operating Profit', 'subtotal', [4278.61]),
  row('other_income', 'Other Income', 'account_group', [0]),
  row('other_expense', 'Other Expenses', 'account_group', [0]),
  row('net_other_income', 'Net Other Income / (Expense)', 'subtotal', [0]),
  row('profit_before_tax', 'Profit Before Tax (PBT)', 'subtotal', [4278.61]),
  row('income_tax', 'Income Tax Expense', 'account_group', [1000]),
  row('profit_after_tax', 'Profit After Tax (PAT)', 'grand_total', [3278.61]),
];

function row(
  key: string,
  label: string,
  rowType: ProfitAndLossRow['row_type'],
  values: number[],
): ProfitAndLossRow {
  return { key, label, row_type: rowType, level: 0, values, accounts: [] };
}

function valueOf(rows: ProfitAndLossRow[], key: string): number | undefined {
  return rows.find((r) => r.key === key)?.values[0];
}

describe('profit-and-loss KPI summary', () => {
  it('returns the exact report subtotal for every KPI card', () => {
    const kpi = buildKpiSummary(referenceRows);

    expect(kpi.revenue).toBe(valueOf(referenceRows, 'revenue'));
    expect(kpi.grossProfit).toBe(valueOf(referenceRows, 'gross_profit'));
    expect(kpi.ebitda).toBe(valueOf(referenceRows, 'ebitda'));
    expect(kpi.operatingProfit).toBe(valueOf(referenceRows, 'operating_profit'));
    expect(kpi.profitBeforeTax).toBe(valueOf(referenceRows, 'profit_before_tax'));
    expect(kpi.profitAfterTax).toBe(valueOf(referenceRows, 'profit_after_tax'));
  });

  it('matches the reference dataset used by the statement', () => {
    const kpi = buildKpiSummary(referenceRows);
    expect(kpi.revenue).toBe(16172.57);
    expect(kpi.grossProfit).toBe(4778.61);
    expect(kpi.ebitda).toBe(4778.61);
    expect(kpi.operatingProfit).toBe(4278.61);
    expect(kpi.profitBeforeTax).toBe(4278.61);
    expect(kpi.profitAfterTax).toBe(3278.61);
  });

  it('reads the operating profit row instead of the deprecated operating income key', () => {
    const staleRows: ProfitAndLossRow[] = [
      row('operating_profit', 'Operating Profit', 'subtotal', [4278.61]),
      row('net_operating_income', 'Net Operating Income', 'subtotal', [9999.99]),
    ];
    expect(resolveKpiValue(staleRows, 'operatingProfit')).toBe(4278.61);
  });

  it('falls back to the legacy row keys returned by older API builds', () => {
    const legacyRows: ProfitAndLossRow[] = [
      row('expense', 'Expense', 'account_group', [1500]),
      row('net_operating_income', 'Net Operating Income', 'subtotal', [3278.61]),
      row('net_income', 'Net Income', 'subtotal', [3278.61]),
    ];
    expect(resolveKpiValue(legacyRows, 'operatingExpenses')).toBe(1500);
    expect(resolveKpiValue(legacyRows, 'operatingProfit')).toBe(3278.61);
    expect(resolveKpiValue(legacyRows, 'profitBeforeTax')).toBe(3278.61);
  });

  it('uses the requested period column for comparison periods', () => {
    const compared: ProfitAndLossRow[] = [
      row('revenue', 'Revenue', 'account_group', [16172.57, 10000]),
      row('gross_profit', 'Gross Profit', 'subtotal', [4778.61, 2000]),
      row('ebitda', 'EBITDA', 'subtotal', [4778.61, 1800]),
      row('operating_profit', 'Operating Profit', 'subtotal', [4278.61, 1500]),
      row('profit_before_tax', 'Profit Before Tax (PBT)', 'subtotal', [4278.61, 1500]),
      row('profit_after_tax', 'Profit After Tax (PAT)', 'grand_total', [3278.61, 1000]),
    ];
    expect(resolveKpiValue(compared, 'operatingProfit', 1)).toBe(1500);
    expect(resolveKpiValue(compared, 'revenue', 1)).toBe(10000);
  });

  it('returns zero (never NaN) when the payload has no matching row', () => {
    expect(resolveKpiValue([], 'operatingProfit')).toBe(0);
    expect(resolveKpiValue(null, 'ebitda')).toBe(0);
    expect(Number.isNaN(resolveKpiValue([], 'revenue'))).toBe(false);
  });

  it('reports the KPI rows missing from an incompatible payload', () => {
    expect(missingKpiRowKeys(referenceRows)).toEqual([]);
    expect(missingKpiRowKeys([row('revenue', 'Revenue', 'account_group', [1])])).toContain(
      'operatingProfit',
    );
    expect(findKpiRow(referenceRows, 'operatingProfit')?.label).toBe('Operating Profit');
  });
});
