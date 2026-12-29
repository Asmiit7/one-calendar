import { ad2bs, bs2ad } from 'ad-bs-converter';
import { daysInMonth as bsLegacyDaysInMonth, toBik, toGreg } from 'bikram-sambat';
import { NEPALI_MONTHS, WEEKDAYS } from '../data/labels';
import { compareGregorian, makeGregorianDate } from './gregorian';
import type { GregorianDate, NepaliBSDate } from './types';

export const MIN_BS_YEAR = 1970;
export const MAX_BS_YEAR = 2100;
export const PROJECTED_BS_START_YEAR = 2084;

const AD_BS_CONVERTER_START = { year: 1918, month: 4, day: 13 }; // 1975-01-01 BS

const monthDaysCache = new Map<string, number>();

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isProjectedBsYear(bsYear: number): boolean {
  return bsYear >= PROJECTED_BS_START_YEAR && bsYear <= MAX_BS_YEAR;
}

function assertValidBsYearMonth(year: number, month: number): void {
  if (!Number.isInteger(year) || !Number.isInteger(month)) {
    throw new RangeError(`BS year and month must be integers: ${year}-${month}`);
  }
  if (year < MIN_BS_YEAR || year > MAX_BS_YEAR) {
    throw new RangeError(`BS year out of supported range (${MIN_BS_YEAR}..${MAX_BS_YEAR}): ${year}`);
  }
  if (month < 1 || month > 12) {
    throw new RangeError(`BS month out of range (1..12): ${month}`);
  }
}

export function getBsMonthDays(year: number, month: number): number {
  assertValidBsYearMonth(year, month);
  const key = `${year}-${month}`;
  const cached = monthDaysCache.get(key);
  if (cached !== undefined) return cached;

  let days: number;
  if (year <= 1974) {
    days = bsLegacyDaysInMonth(year, month);
  } else {
    const firstAd = bs2ad(`${year}/${pad2(month)}/01`);
    const bsInfo = ad2bs(`${firstAd.year}/${pad2(firstAd.month)}/${pad2(firstAd.day)}`);
    const rawTotal = Number(bsInfo.en?.totalDaysInMonth);
    if (Number.isInteger(rawTotal) && rawTotal >= 29 && rawTotal <= 32) {
      days = rawTotal;
    } else {
      // Fallback probe from 32 down to 29 if totalDaysInMonth is unavailable
      days = 30;
      for (let probe = 32; probe >= 29; probe--) {
        try {
          const ad = bs2ad(`${year}/${pad2(month)}/${pad2(probe)}`);
          const roundTrip = ad2bs(`${ad.year}/${pad2(ad.month)}/${pad2(ad.day)}`);
          if (
            Number(roundTrip.en.year) === year &&
            Number(roundTrip.en.month) === month &&
            Number(roundTrip.en.day) === probe
          ) {
            days = probe;
            break;
          }
        } catch {
          // continue probing lower day
        }
      }
    }
  }

  monthDaysCache.set(key, days);
  return days;
}

export function gregorianToBs(g: GregorianDate): NepaliBSDate {
  let year: number;
  let month: number;
  let day: number;
  let monthDays: number;

  if (compareGregorian(g, AD_BS_CONVERTER_START) < 0) {
    const res = toBik(g.iso);
    year = Number(res.year);
    month = Number(res.month);
    day = Number(res.day);
    monthDays = getBsMonthDays(year, month);
  } else {
    const res = ad2bs(`${g.year}/${pad2(g.month)}/${pad2(g.day)}`);
    year = Number(res.en.year);
    month = Number(res.en.month);
    day = Number(res.en.day);
    const total = Number(res.en.totalDaysInMonth);
    monthDays =
      Number.isInteger(total) && total >= 29 && total <= 32
        ? total
        : getBsMonthDays(year, month);
    monthDaysCache.set(`${year}-${month}`, monthDays);
  }

  if (year < MIN_BS_YEAR || year > MAX_BS_YEAR) {
    throw new RangeError(`Converted BS year ${year} outside supported span ${MIN_BS_YEAR}..${MAX_BS_YEAR}`);
  }

  const monthLabel = NEPALI_MONTHS[month - 1];
  const weekdayLabel = WEEKDAYS[g.dayOfWeek];

  return {
    year,
    month,
    day,
    monthDays,
    monthNameEn: monthLabel.en,
    monthNameNe: monthLabel.ne,
    dayOfWeekEn: weekdayLabel.neEn,
    dayOfWeekNe: weekdayLabel.ne,
    bsString: `${year}-${pad2(month)}-${pad2(day)}`,
    isProjected: isProjectedBsYear(year),
  };
}

export function bsToGregorian(year: number, month: number, day: number): GregorianDate {
  assertValidBsYearMonth(year, month);
  if (!Number.isInteger(day)) {
    throw new RangeError(`BS day must be an integer: ${day}`);
  }
  const monthDays = getBsMonthDays(year, month);
  if (day < 1 || day > monthDays) {
    throw new RangeError(`BS day out of range (1..${monthDays}) for ${year}-${month}: ${day}`);
  }

  if (year <= 1974) {
    const g = toGreg(year, month, day);
    return makeGregorianDate(Number(g.year), Number(g.month), Number(g.day));
  }

  const g = bs2ad(`${year}/${pad2(month)}/${pad2(day)}`);
  return makeGregorianDate(Number(g.year), Number(g.month), Number(g.day));
}

export interface BsGridEntry {
  gregorian: GregorianDate;
  nepali: NepaliBSDate;
}

export function getBsMonthGrid(year: number, month: number): BsGridEntry[] {
  const monthDays = getBsMonthDays(year, month);
  const entries: BsGridEntry[] = [];
  for (let d = 1; d <= monthDays; d++) {
    const gregorian = bsToGregorian(year, month, d);
    const nepali = gregorianToBs(gregorian);
    entries.push({ gregorian, nepali });
  }
  return entries;
}
