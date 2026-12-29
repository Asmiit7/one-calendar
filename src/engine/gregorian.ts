import type { GregorianDate } from './types';

export const MIN_GREGORIAN_ISO = '1913-04-13'; // 1970-01-01 BS
export const MAX_GREGORIAN_ISO = '2044-04-12'; // 2100-12-30 BS

const MS_PER_DAY = 86_400_000;
const MIN_EPOCH_DAY = toEpochDay(1913, 4, 13);
const MAX_EPOCH_DAY = toEpochDay(2044, 4, 12);

const GREGORIAN_MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInGregorianMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid Gregorian year/month: ${year}-${month}`);
  }
  if (month === 2 && isGregorianLeapYear(year)) {
    return 29;
  }
  return GREGORIAN_MONTH_DAYS[month - 1];
}

function toEpochDay(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

export function assertValidGregorianDate(year: number, month: number, day: number): void {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new RangeError(`Gregorian date components must be integers: ${year}-${month}-${day}`);
  }
  if (month < 1 || month > 12) {
    throw new RangeError(`Gregorian month out of range (1..12): ${month}`);
  }
  const maxDay = daysInGregorianMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new RangeError(`Gregorian day out of range (1..${maxDay}) for ${year}-${month}: ${day}`);
  }
  const epochDay = toEpochDay(year, month, day);
  if (epochDay < MIN_EPOCH_DAY || epochDay > MAX_EPOCH_DAY) {
    throw new RangeError(
      `Gregorian date ${formatIso(year, month, day)} outside supported span ${MIN_GREGORIAN_ISO}..${MAX_GREGORIAN_ISO}`,
    );
  }
}

export function isWithinSupportedRange(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12) return false;
  const maxDay = daysInGregorianMonth(year, month);
  if (day < 1 || day > maxDay) return false;
  const epochDay = toEpochDay(year, month, day);
  return epochDay >= MIN_EPOCH_DAY && epochDay <= MAX_EPOCH_DAY;
}

export function formatIso(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function makeGregorianDate(year: number, month: number, day: number): GregorianDate {
  assertValidGregorianDate(year, month, day);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  return {
    year,
    month,
    day,
    iso: formatIso(year, month, day),
    dayOfWeek: dow,
    isLeapYear: isGregorianLeapYear(year),
  };
}

export function parseIso(iso: string): GregorianDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) {
    throw new RangeError(`Invalid ISO date format (expected YYYY-MM-DD): "${iso}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return makeGregorianDate(year, month, day);
}

export function addDays(g: GregorianDate, deltaDays: number): GregorianDate {
  if (!Number.isInteger(deltaDays)) {
    throw new RangeError(`deltaDays must be an integer: ${deltaDays}`);
  }
  const utc = Date.UTC(g.year, g.month - 1, g.day) + deltaDays * MS_PER_DAY;
  const dt = new Date(utc);
  return makeGregorianDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Adds deltaDays without enforcing the 1913-04-13..2044-04-12 app range check.
 * Useful internally when computing boundary checks (e.g. CNY Eve on 2044-04-12).
 */
export function addDaysUnchecked(
  g: Pick<GregorianDate, 'year' | 'month' | 'day'>,
  deltaDays: number,
): GregorianDate {
  const utc = Date.UTC(g.year, g.month - 1, g.day) + deltaDays * MS_PER_DAY;
  const dt = new Date(utc);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1;
  const day = dt.getUTCDate();
  const dow = dt.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  return {
    year,
    month,
    day,
    iso: formatIso(year, month, day),
    dayOfWeek: dow,
    isLeapYear: isGregorianLeapYear(year),
  };
}

/**
 * Returns (b - a) in integer days using UTC midnight arithmetic.
 */
export function diffDays(
  a: Pick<GregorianDate, 'year' | 'month' | 'day'>,
  b: Pick<GregorianDate, 'year' | 'month' | 'day'>,
): number {
  return toEpochDay(b.year, b.month, b.day) - toEpochDay(a.year, a.month, a.day);
}

export function compareGregorian(
  a: Pick<GregorianDate, 'year' | 'month' | 'day'>,
  b: Pick<GregorianDate, 'year' | 'month' | 'day'>,
): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function getGregorianMonthGrid(year: number, month: number): GregorianDate[] {
  const totalDays = daysInGregorianMonth(year, month);
  const days: GregorianDate[] = [];
  for (let d = 1; d <= totalDays; d++) {
    days.push(makeGregorianDate(year, month, d));
  }
  return days;
}
