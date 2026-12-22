import { GeneralLedgerCurrency, GeneralLedgerPreset } from './general-ledger.model';

export interface GeneralLedgerDateRange {
  from: string;
  to: string;
}

export interface GeneralLedgerPresetOption {
  value: GeneralLedgerPreset;
  label: string;
}

export const GENERAL_LEDGER_PRESETS: GeneralLedgerPresetOption[] = [
  { value: 'today', label: 'Today' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'last_quarter', label: 'Last Quarter' },
  { value: 'this_fy', label: 'This Fiscal Year' },
  { value: 'last_fy', label: 'Last Fiscal Year' },
  { value: 'custom', label: 'Custom Range' },
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function parseIsoParts(iso: string): [number, number, number] {
  const [year, month, day] = iso.split('-').map(Number);
  return [year, month, day];
}

function isoFromUtcDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function monthStartIso(year: number, month: number): string {
  return `${year}-${pad2(month)}-01`;
}

function addMonthsIso(iso: string, months: number): string {
  const [year, month] = parseIsoParts(iso);
  const date = new Date(Date.UTC(year, month - 1 + months, 1));
  return isoFromUtcDate(date);
}

function addDaysIso(iso: string, days: number): string {
  const [year, month, day] = parseIsoParts(iso);
  return isoFromUtcDate(new Date(Date.UTC(year, month - 1, day + days)));
}

function endOfMonthIso(year: number, month: number): string {
  return isoFromUtcDate(new Date(Date.UTC(year, month, 0)));
}

export function isValidIsoDate(value: string | null | undefined): boolean {
  const cleaned = (value ?? '').trim();
  if (!ISO_DATE_PATTERN.test(cleaned)) return false;
  const [year, month, day] = parseIsoParts(cleaned);
  const date = new Date(Date.UTC(year, month - 1, day));
  return isoFromUtcDate(date) === cleaned;
}

/**
 * Calendar "today" in the requested timezone (default Asia/Calcutta).
 * Reporting dates are calendar dates, so they must not be derived from the
 * browser timezone or from UTC instants directly.
 */
export function todayInTimeZone(timeZone = 'Asia/Calcutta', now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values: Record<string, string> = {};
  parts.forEach((part) => {
    if (part.type !== 'literal') {
      values[part.type] = part.value;
    }
  });
  const year = Number(values['year']);
  const month = Number(values['month']);
  const day = Number(values['day']);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return isoFromUtcDate(now);
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Compute a preset date range. `today` must be an ISO calendar date already
 * resolved in the reporting timezone. Returns null for the custom preset.
 */
export function computePresetRange(
  preset: GeneralLedgerPreset,
  today: string,
  fiscalYearStartMonth = 1,
): GeneralLedgerDateRange | null {
  if (!isValidIsoDate(today)) {
    return null;
  }
  const [year, month] = parseIsoParts(today);
  const fyStart = Math.min(12, Math.max(1, Math.trunc(fiscalYearStartMonth) || 1));

  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'this_month':
      return { from: monthStartIso(year, month), to: today };
    case 'last_month': {
      const start = monthStartIso(year, month) === monthStartIso(year, 1)
        ? `${year - 1}-12-01`
        : addMonthsIso(monthStartIso(year, month), -1);
      const [startYear, startMonth] = parseIsoParts(start);
      return { from: start, to: endOfMonthIso(startYear, startMonth) };
    }
    case 'this_quarter': {
      const quarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      return { from: monthStartIso(year, quarterStartMonth), to: today };
    }
    case 'last_quarter': {
      const currentQuarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      const lastQuarterStart = addMonthsIso(monthStartIso(year, currentQuarterStartMonth), -3);
      const [startYear, startMonth] = parseIsoParts(lastQuarterStart);
      return { from: lastQuarterStart, to: endOfMonthIso(startYear, startMonth + 2) };
    }
    case 'this_fy': {
      const fyStartYear = month >= fyStart ? year : year - 1;
      return { from: monthStartIso(fyStartYear, fyStart), to: today };
    }
    case 'last_fy': {
      const currentFyStartYear = month >= fyStart ? year : year - 1;
      const from = monthStartIso(currentFyStartYear - 1, fyStart);
      const to = addDaysIso(monthStartIso(currentFyStartYear, fyStart), -1);
      return { from, to };
    }
    case 'custom':
    default:
      return null;
  }
}

/** dd/mm/yyyy, matching the existing reporting pages. */
export function formatDisplayDate(iso: string | null | undefined): string {
  const cleaned = (iso ?? '').trim();
  if (!isValidIsoDate(cleaned)) return cleaned;
  const [year, month, day] = parseIsoParts(cleaned);
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/** e.g. "01 Apr 2026 – 10 Dec 2026". */
export function formatDateRangeLabel(from: string, to: string): string {
  if (!isValidIsoDate(from) || !isValidIsoDate(to)) return '';
  const [fromYear, fromMonth, fromDay] = parseIsoParts(from);
  const [toYear, toMonth, toDay] = parseIsoParts(to);
  return `${pad2(fromDay)} ${MONTH_SHORT[fromMonth - 1]} ${fromYear} – ${pad2(toDay)} ${MONTH_SHORT[toMonth - 1]} ${toYear}`;
}

export function toCents(value: string | number | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(String(value ?? '').replace(/,/g, '').trim());
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

export function centsToAmount(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function parseAmount(value: string | number | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(String(value ?? '').replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isNegativeAmount(value: string | number | null | undefined): boolean {
  return parseAmount(value) < 0;
}

/** Two-decimal, thousands-separated amount; the sign is never stripped. */
export function formatAmount(value: string | number | null | undefined, precision = 2): string {
  const parsed = parseAmount(value);
  const safePrecision = Math.min(6, Math.max(0, Math.trunc(precision)));
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: safePrecision,
    maximumFractionDigits: safePrecision,
  }).format(parsed);
}

/** Amount prefixed with the reporting currency symbol; negatives keep their sign. */
export function formatCurrencyAmount(
  value: string | number | null | undefined,
  currency: GeneralLedgerCurrency | null | undefined,
): string {
  const code = currency?.code?.trim() || 'INR';
  const symbol = currency?.symbol?.trim() || code;
  const precision = currency?.precision ?? 2;
  const amount = formatAmount(value, precision);
  return amount.startsWith('-') ? `-${symbol}${amount.slice(1)}` : `${symbol}${amount}`;
}

export interface RunningBalanceMovement {
  debit: string | number | null | undefined;
  credit: string | number | null | undefined;
}

/**
 * Running balance after each movement (debit increases, credit decreases).
 * Uses integer paise internally to avoid floating point drift.
 */
export function computeRunningBalances(
  openingBalance: string | number | null | undefined,
  movements: readonly RunningBalanceMovement[],
): string[] {
  let balanceCents = toCents(openingBalance);
  return movements.map((movement) => {
    balanceCents += toCents(movement.debit) - toCents(movement.credit);
    return centsToAmount(balanceCents);
  });
}
