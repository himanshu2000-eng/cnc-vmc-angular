/** Matches calendar date-only values (no time component). */
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Matches an explicit timezone designator (Z or ±HH:mm / ±HHmm). */
const HAS_TIMEZONE_PATTERN = /([zZ]|[+-]\d{2}:?\d{2})$/;

/**
 * True when the value is a calendar date (`YYYY-MM-DD`), not a moment in time.
 * Date-only values must not be timezone-shifted.
 */
function isDateOnlyValue(dateValue: string): boolean {
  return DATE_ONLY_PATTERN.test(dateValue.trim());
}

/**
 * Parse an API datetime as UTC.
 * Accepts:
 * - `2026-09-11T07:30:00Z`
 * - `2026-09-11T07:30:00.000Z`
 * - `2026-09-11 07:30:00` (treated as UTC when no timezone is present)
 * - `2026-09-11T07:30:00` (treated as UTC when no timezone is present)
 * - Date-only `2026-09-11` (local calendar date, no shift)
 */
export function parseUtcDateTime(dateValue: Date | string | null | undefined): Date | null {
  if (dateValue == null || dateValue === '') {
    return null;
  }

  if (dateValue instanceof Date) {
    return Number.isNaN(dateValue.getTime()) ? null : dateValue;
  }

  const trimmedValue = String(dateValue).trim();
  if (!trimmedValue) {
    return null;
  }

  if (isDateOnlyValue(trimmedValue)) {
    const [year, month, day] = trimmedValue.split('-').map(Number);
    const localCalendarDate = new Date(year, month - 1, day);
    return Number.isNaN(localCalendarDate.getTime()) ? null : localCalendarDate;
  }

  let normalizedUtcDateTime =
    trimmedValue.includes(' ') && !trimmedValue.includes('T')
      ? trimmedValue.replace(' ', 'T')
      : trimmedValue;

  if (!HAS_TIMEZONE_PATTERN.test(normalizedUtcDateTime)) {
    normalizedUtcDateTime = `${normalizedUtcDateTime}Z`;
  }

  const parsedUtcDate = new Date(normalizedUtcDateTime);
  return Number.isNaN(parsedUtcDate.getTime()) ? null : parsedUtcDate;
}

/**
 * Parse a datetime string or Date object in the local timezone without forcing UTC.
 */
export function parseLocalDateTime(dateValue: Date | string | null | undefined): Date | null {
  if (dateValue == null || dateValue === '') {
    return null;
  }

  if (dateValue instanceof Date) {
    return Number.isNaN(dateValue.getTime()) ? null : dateValue;
  }

  const trimmedValue = String(dateValue).trim();
  if (!trimmedValue) {
    return null;
  }

  if (isDateOnlyValue(trimmedValue)) {
    const [year, month, day] = trimmedValue.split('-').map(Number);
    const localCalendarDate = new Date(year, month - 1, day);
    return Number.isNaN(localCalendarDate.getTime()) ? null : localCalendarDate;
  }

  // Parse standard local date/time: YYYY-MM-DD[T or space]HH:mm(:ss(.sss)?) without timezone
  const localMatch = trimmedValue.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?$/,
  );
  if (localMatch) {
    const [, y, m, d, hh = '0', mm = '0', ss = '0', ms = '0'] = localMatch;
    const msVal = ms.slice(0, 3).padEnd(3, '0');
    const localDate = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss),
      Number(msVal),
    );
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }

  const parsedDate = new Date(trimmedValue);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

/**
 * Convert a UTC API datetime into a value suitable for `<input type="datetime-local">`
 * (`YYYY-MM-DDTHH:mm`) in the browser's local timezone.
 */
export function toDateTimeLocalValue(date: Date | string | null | undefined): string {
  const parsedDate = date instanceof Date ? (Number.isNaN(date.getTime()) ? null : date) : parseUtcDateTime(date);
  if (!parsedDate) {
    return '';
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
  const day = String(parsedDate.getDate()).padStart(2, '0');
  const hours = String(parsedDate.getHours()).padStart(2, '0');
  const minutes = String(parsedDate.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Convert a browser-local datetime (e.g. from `datetime-local`) to a UTC ISO string for API payloads.
 * Example: local `2026-09-11T12:00` in Asia/Kolkata → `2026-09-11T06:30:00.000Z`
 *
 * For date-only calendar fields (`YYYY-MM-DD`), returns date string unchanged without UTC shift.
 */
export function convertLocalDateTimeToUtc(localDateTime: Date | string | null | undefined): string {
  if (localDateTime == null || localDateTime === '') {
    return '';
  }

  let parsedLocalDate: Date;
  if (localDateTime instanceof Date) {
    parsedLocalDate = localDateTime;
  } else {
    const trimmedLocalValue = String(localDateTime).trim();
    if (!trimmedLocalValue) {
      return '';
    }

    // Date-only: keep as calendar date string (no UTC conversion / day shift).
    if (isDateOnlyValue(trimmedLocalValue)) {
      return trimmedLocalValue;
    }

    // datetime-local has no timezone — interpret as browser local, never append Z.
    const normalizedLocalDateTime =
      trimmedLocalValue.includes(' ') && !trimmedLocalValue.includes('T')
        ? trimmedLocalValue.replace(' ', 'T')
        : trimmedLocalValue;

    parsedLocalDate = new Date(normalizedLocalDateTime);
  }

  if (Number.isNaN(parsedLocalDate.getTime())) {
    return '';
  }

  return parsedLocalDate.toISOString();
}

/**
 * Format a local datetime (string or Date) as UTC `'YYYY-MM-DD HH:mm:ss'` for backend SP payloads.
 */
export function toUtcApiDateTime(localDateTimeValue: Date | string | null | undefined): string | null {
  const utcIso = convertLocalDateTimeToUtc(
    localDateTimeValue instanceof Date ? toDateTimeLocalValue(localDateTimeValue) : (localDateTimeValue || new Date()),
  );
  if (!utcIso) {
    return null;
  }

  const parsed = new Date(utcIso);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const hours = String(parsed.getUTCHours()).padStart(2, '0');
  const minutes = String(parsed.getUTCMinutes()).padStart(2, '0');
  const seconds = String(parsed.getUTCSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * Format a local calendar date as `YYYY-MM-DD` (no timezone conversion).
 */
export function toApiDate(date: Date | string | null | undefined): string {
  if (date == null || date === '') {
    return '';
  }

  if (typeof date === 'string') {
    const trimmed = date.trim();
    if (isDateOnlyValue(trimmed)) {
      return trimmed;
    }
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) {
      return match[1];
    }
  }

  const parsedDate = date instanceof Date ? (Number.isNaN(date.getTime()) ? null : date) : parseLocalDateTime(date);
  if (!parsedDate) {
    return '';
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
  const day = String(parsedDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Value for `<input type="date">`.
 * Returns `YYYY-MM-DD` in local time.
 */
export function toDateInputValue(dateValue: Date | string | null | undefined): string {
  return toApiDate(dateValue);
}

/**
 * Format a local datetime for UI display. Returns empty string for null/invalid.
 */
export function formatLocalDateTime(
  dateValue: Date | string | null | undefined,
  formatPattern = 'dd-MM-yyyy hh:mm a',
): string {
  const parsedDate = parseUtcDateTime(dateValue);
  if (!parsedDate) {
    return '';
  }

  const day = String(parsedDate.getDate()).padStart(2, '0');
  const monthNum = String(parsedDate.getMonth() + 1).padStart(2, '0');
  const year = parsedDate.getFullYear();
  const monthShort = parsedDate.toLocaleString('en-US', { month: 'short' });
  const hours24 = parsedDate.getHours();
  const minutes = String(parsedDate.getMinutes()).padStart(2, '0');
  const hours12Padded = String(hours24 % 12 || 12).padStart(2, '0');
  const amPm = hours24 >= 12 ? 'PM' : 'AM';

  switch (formatPattern) {
    case 'dd-MM':
    case 'dd/MM':
      return `${day}-${monthNum}`;
    case 'MM-dd':
    case 'MM/dd':
      return `${monthNum}-${day}`;
    case 'dd-MM-yyyy':
      return `${day}-${monthNum}-${year}`;
    case 'dd/MM/yyyy':
      return `${day}/${monthNum}/${year}`;
    case 'dd MMM yyyy':
      return `${day} ${monthShort} ${year}`;
    case 'd MMM, yyyy':
      return `${parsedDate.getDate()} ${monthShort}, ${year}`;
    case 'hh:mm a':
      return `${hours12Padded}:${minutes} ${amPm}`;
    case 'dd-MM-yyyy hh:mm a':
      return `${day}-${monthNum}-${year} ${hours12Padded}:${minutes} ${amPm}`;
    case 'dd/MM/yyyy hh:mm a':
      return `${day}/${monthNum}/${year} ${hours12Padded}:${minutes} ${amPm}`;
    default:
      return `${day}-${monthNum}-${year} ${hours12Padded}:${minutes} ${amPm}`;
  }
}

/**
 * Parse an API time-of-day in local time.
 * Accepts:
 * - Hour number `6` → 06:00
 * - `HH:mm` / `HH:mm:ss`
 * - full datetime strings
 */
export function toLocalTimeInputFromUtc(timeValue: Date | string | number | null | undefined): string {
  if (timeValue == null || timeValue === '') {
    return '';
  }

  const trimmed = String(timeValue).trim();
  if (!trimmed) {
    return '';
  }

  if (typeof timeValue === 'number' || /^\d+(\.\d+)?$/.test(trimmed)) {
    const hour = Math.trunc(Number(timeValue));
    if (hour >= 0 && hour <= 23) {
      return `${String(hour).padStart(2, '0')}:00`;
    }
    return '';
  }

  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (match) {
    const hh = String(Number(match[1])).padStart(2, '0');
    return `${hh}:${match[2]}`;
  }

  const parsed = parseUtcDateTime(trimmed);
  if (parsed) {
    const hh = String(parsed.getHours()).padStart(2, '0');
    const mm = String(parsed.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  return '';
}

/**
 * Local `HH:mm` or `HH:mm:ss` from time input → `HH:mm:ss` string for API payload (no UTC conversion).
 */
export function convertLocalTimeToUtc(localTimeValue: string | null | undefined): string {
  const trimmed = String(localTimeValue ?? '').trim();
  if (!trimmed) {
    return '';
  }

  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) {
    return '';
  }

  const hh = String(Number(match[1])).padStart(2, '0');
  const mm = match[2];
  const ss = match[3] ?? '00';
  return `${hh}:${mm}:${ss}`;
}

/**
 * Format local time-of-day for UI display (`hh:mm a`).
 */
export function formatLocalTimeFromUtc(timeValue: Date | string | number | null | undefined): string {
  const timeInput = toLocalTimeInputFromUtc(timeValue);
  if (!timeInput) {
    return '';
  }

  const [hStr, mStr] = timeInput.split(':');
  const hours24 = Number(hStr);
  const minutes = mStr;
  const amPm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = String(hours24 % 12 || 12).padStart(2, '0');
  return `${hours12}:${minutes} ${amPm}`;
}

export type DateFilterPreset = 'all' | 'today' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'custom';

export interface DateRangeUtcResult {
  preset: DateFilterPreset;
  /** Calendar date YYYY-MM-DD in local time */
  from_date: string | null;
  /** Calendar date YYYY-MM-DD in local time */
  to_date: string | null;
  /** Local calendar YYYY-MM-DD */
  localFrom: string | null;
  /** Local calendar YYYY-MM-DD */
  localTo: string | null;
  /** Human friendly label */
  label: string;
}

export function computeDateFilterRange(
  preset: DateFilterPreset,
  customFrom?: string | null,
  customTo?: string | null,
): DateRangeUtcResult {
  if (preset === 'all') {
    return {
      preset: 'all',
      from_date: null,
      to_date: null,
      localFrom: null,
      localTo: null,
      label: 'All Dates',
    };
  }

  const now = new Date();
  let startLocal: Date;
  let endLocal: Date;

  if (preset === 'today') {
    startLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    endLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  } else if (preset === 'this_week') {
    const day = (now.getDay() + 6) % 7; // Monday = 0, Sunday = 6
    startLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day, 0, 0, 0, 0);
    endLocal = new Date(startLocal.getFullYear(), startLocal.getMonth(), startLocal.getDate() + 6, 23, 59, 59, 999);
  } else if (preset === 'last_week') {
    const day = (now.getDay() + 6) % 7;
    startLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day - 7, 0, 0, 0, 0);
    endLocal = new Date(startLocal.getFullYear(), startLocal.getMonth(), startLocal.getDate() + 6, 23, 59, 59, 999);
  } else if (preset === 'this_month') {
    startLocal = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    endLocal = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  } else if (preset === 'last_month') {
    startLocal = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    endLocal = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
  } else if (preset === 'custom') {
    const validFrom = customFrom && DATE_ONLY_PATTERN.test(customFrom.trim()) ? customFrom.trim() : null;
    const validTo = customTo && DATE_ONLY_PATTERN.test(customTo.trim()) ? customTo.trim() : null;

    if (!validFrom && !validTo) {
      return {
        preset: 'custom',
        from_date: null,
        to_date: null,
        localFrom: null,
        localTo: null,
        label: 'Custom Range',
      };
    }

    const fromStr = validFrom || validTo!;
    const toStr = validTo || validFrom!;

    const [sY, sM, sD] = fromStr.split('-').map(Number);
    const [eY, eM, eD] = toStr.split('-').map(Number);

    let d1 = new Date(sY, sM - 1, sD, 0, 0, 0, 0);
    let d2 = new Date(eY, eM - 1, eD, 23, 59, 59, 999);

    if (d1.getTime() > d2.getTime()) {
      const temp = d1;
      d1 = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate(), 0, 0, 0, 0);
      d2 = new Date(temp.getFullYear(), temp.getMonth(), temp.getDate(), 23, 59, 59, 999);
    }

    startLocal = d1;
    endLocal = d2;
  } else {
    return {
      preset: 'all',
      from_date: null,
      to_date: null,
      localFrom: null,
      localTo: null,
      label: 'All Dates',
    };
  }

  const formatLocal = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const localFrom = formatLocal(startLocal);
  const localTo = formatLocal(endLocal);

  let label = '';
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const startDay = String(startLocal.getDate()).padStart(2, '0');
  const startMonth = monthNames[startLocal.getMonth()];
  const endDay = String(endLocal.getDate()).padStart(2, '0');
  const endMonth = monthNames[endLocal.getMonth()];

  if (preset === 'today') {
    label = `Today (${startDay} ${startMonth})`;
  } else if (preset === 'this_week') {
    label = `This Week (${startDay} ${startMonth} - ${endDay} ${endMonth})`;
  } else if (preset === 'last_week') {
    label = `Last Week (${startDay} ${startMonth} - ${endDay} ${endMonth})`;
  } else if (preset === 'this_month') {
    label = `This Month (${startDay} ${startMonth} - ${endDay} ${endMonth})`;
  } else if (preset === 'last_month') {
    label = `Last Month (${startDay} ${startMonth} - ${endDay} ${endMonth})`;
  } else {
    label = `${startDay} ${startMonth} - ${endDay} ${endMonth}`;
  }

  return {
    preset,
    from_date: localFrom,
    to_date: localTo,
    localFrom,
    localTo,
    label,
  };
}
