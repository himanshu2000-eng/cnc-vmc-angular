import {
  centsToAmount,
  computePresetRange,
  computeRunningBalances,
  formatAmount,
  formatCurrencyAmount,
  formatDateRangeLabel,
  formatDisplayDate,
  isNegativeAmount,
  todayInTimeZone,
} from './general-ledger.utils';

describe('general-ledger utils', () => {
  describe('formatAmount', () => {
    it('formats positive amounts with thousands separators and two decimals', () => {
      expect(formatAmount('1250')).toBe('1,250.00');
      expect(formatAmount(1234567.5)).toBe('12,34,567.50');
    });

    it('keeps the negative sign instead of using the absolute value', () => {
      expect(formatAmount('-1250.00')).toBe('-1,250.00');
      expect(isNegativeAmount('-0.01')).toBeTrue();
      expect(isNegativeAmount('0.01')).toBeFalse();
    });

    it('normalises empty and invalid values to zero', () => {
      expect(formatAmount(null)).toBe('0.00');
      expect(formatAmount('not-a-number')).toBe('0.00');
    });
  });

  describe('formatCurrencyAmount', () => {
    it('uses the reporting currency symbol and keeps the negative sign', () => {
      const currency = { code: 'INR', symbol: '₹', precision: 2 };
      expect(formatCurrencyAmount('-1250', currency)).toBe('-₹1,250.00');
      expect(formatCurrencyAmount('1250', currency)).toBe('₹1,250.00');
    });

    it('falls back to the currency code when no symbol is provided', () => {
      expect(formatCurrencyAmount('10', { code: 'USD', symbol: '', precision: 2 })).toBe('USD10.00');
    });
  });

  describe('calendar presets', () => {
    it('resolves today in Asia/Calcutta rather than the browser timezone', () => {
      expect(todayInTimeZone('Asia/Calcutta', new Date('2026-12-10T18:40:00Z'))).toBe('2026-12-11');
      expect(todayInTimeZone('Asia/Calcutta', new Date('2026-12-10T18:20:00Z'))).toBe('2026-12-10');
    });

    it('computes this month and last month', () => {
      expect(computePresetRange('this_month', '2026-12-10', 4)).toEqual({
        from: '2026-12-01',
        to: '2026-12-10',
      });
      expect(computePresetRange('last_month', '2026-12-10', 4)).toEqual({
        from: '2026-11-01',
        to: '2026-11-30',
      });
      expect(computePresetRange('last_month', '2026-01-15', 4)).toEqual({
        from: '2025-12-01',
        to: '2025-12-31',
      });
    });

    it('computes this and last quarter', () => {
      expect(computePresetRange('this_quarter', '2026-12-10', 4)).toEqual({
        from: '2026-10-01',
        to: '2026-12-10',
      });
      expect(computePresetRange('last_quarter', '2026-12-10', 4)).toEqual({
        from: '2026-07-01',
        to: '2026-09-30',
      });
      expect(computePresetRange('last_quarter', '2026-02-05', 4)).toEqual({
        from: '2025-10-01',
        to: '2025-12-31',
      });
    });

    it('computes fiscal years from the configured start month', () => {
      expect(computePresetRange('this_fy', '2026-12-10', 4)).toEqual({
        from: '2026-04-01',
        to: '2026-12-10',
      });
      expect(computePresetRange('last_fy', '2026-12-10', 4)).toEqual({
        from: '2025-04-01',
        to: '2026-03-31',
      });
      expect(computePresetRange('this_fy', '2026-12-10', 1)).toEqual({
        from: '2026-01-01',
        to: '2026-12-10',
      });
      expect(computePresetRange('last_fy', '2026-02-10', 4)).toEqual({
        from: '2024-04-01',
        to: '2025-03-31',
      });
    });

    it('returns null for a custom range', () => {
      expect(computePresetRange('custom', '2026-12-10', 4)).toBeNull();
    });
  });

  describe('date labels', () => {
    it('formats display dates as dd/mm/yyyy', () => {
      expect(formatDisplayDate('2026-04-01')).toBe('01/04/2026');
      expect(formatDisplayDate('')).toBe('');
    });

    it('formats a readable range label', () => {
      expect(formatDateRangeLabel('2026-04-01', '2026-12-10')).toBe('01 Apr 2026 – 10 Dec 2026');
    });
  });

  describe('running balances', () => {
    it('accumulates debit and credit movements without floating point drift', () => {
      expect(
        computeRunningBalances('100.00', [
          { debit: '50.50', credit: '0' },
          { debit: '0', credit: '20.25' },
          { debit: '0.10', credit: '0' },
        ]),
      ).toEqual(['150.50', '130.25', '130.35']);
    });

    it('continues correctly across paginated movements and negative balances', () => {
      expect(
        computeRunningBalances('-100.00', [
          { debit: '40.10', credit: '0' },
          { debit: '0', credit: '10.05' },
        ]),
      ).toEqual(['-59.90', '-69.95']);
      expect(centsToAmount(-6995)).toBe('-69.95');
    });
  });
});
