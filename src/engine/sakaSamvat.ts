import { SAKA_MONTHS } from '../data/labels';
import {
  addDaysUnchecked,
  diffDays,
  isGregorianLeapYear,
  isWithinSupportedRange,
  makeGregorianDate,
} from './gregorian';
import type { GregorianDate, SakaSamvatDate } from './types';

export const MIN_SAKA_YEAR = 1835; // 1913-04-13 is 1835 Chaitra 23
export const MAX_SAKA_YEAR = 1966; // 2044-04-12 is 1966 Chaitra 23

function chaitra1Gregorian(gregYear: number): { year: number; month: number; day: number } {
  return {
    year: gregYear,
    month: 3,
    day: isGregorianLeapYear(gregYear) ? 21 : 22,
  };
}

export function isSakaLeapYear(sakaYear: number): boolean {
  return isGregorianLeapYear(sakaYear + 78);
}

export function getSakaMonthDays(sakaYear: number, month: number): number {
  if (!Number.isInteger(sakaYear) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid Saka year/month: ${sakaYear}-${month}`);
  }
  if (month === 1) {
    return isSakaLeapYear(sakaYear) ? 31 : 30;
  }
  return month <= 6 ? 31 : 30;
}

export function gregorianToSaka(g: GregorianDate): SakaSamvatDate {
  const thisChaitra1 = chaitra1Gregorian(g.year);
  const daysFromThisChaitra1 = diffDays(thisChaitra1, g);

  let sakaYear: number;
  let offset: number;
  if (daysFromThisChaitra1 >= 0) {
    sakaYear = g.year - 78;
    offset = daysFromThisChaitra1;
  } else {
    sakaYear = g.year - 79;
    offset = diffDays(chaitra1Gregorian(g.year - 1), g);
  }

  let remaining = offset;
  let month = 1;
  for (let m = 1; m <= 12; m++) {
    const len = getSakaMonthDays(sakaYear, m);
    if (remaining < len) {
      month = m;
      break;
    }
    remaining -= len;
  }

  const monthDays = getSakaMonthDays(sakaYear, month);
  const label = SAKA_MONTHS[month - 1];
  return {
    year: sakaYear,
    month,
    day: remaining + 1,
    monthDays,
    monthNameEn: label.en,
    monthNameHi: label.hi,
    isLeapChaitra: isSakaLeapYear(sakaYear),
  };
}

export function sakaToGregorian(sakaYear: number, month: number, day: number): GregorianDate {
  if (!Number.isInteger(sakaYear) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new RangeError(`Saka date components must be integers: ${sakaYear}-${month}-${day}`);
  }
  const monthDays = getSakaMonthDays(sakaYear, month);
  if (day < 1 || day > monthDays) {
    throw new RangeError(`Saka day out of range (1..${monthDays}) for ${sakaYear}-${month}: ${day}`);
  }

  const gregStartYear = sakaYear + 78;
  const start = chaitra1Gregorian(gregStartYear);
  let offset = 0;
  for (let m = 1; m < month; m++) {
    offset += getSakaMonthDays(sakaYear, m);
  }
  offset += day - 1;

  const raw = addDaysUnchecked(start, offset);
  return makeGregorianDate(raw.year, raw.month, raw.day);
}

export interface SakaGridEntry {
  gregorian: GregorianDate;
  saka: SakaSamvatDate;
}

export function getSakaMonthGrid(sakaYear: number, month: number): SakaGridEntry[] {
  const monthDays = getSakaMonthDays(sakaYear, month);
  const gregStartYear = sakaYear + 78;
  const start = chaitra1Gregorian(gregStartYear);
  let offset = 0;
  for (let m = 1; m < month; m++) {
    offset += getSakaMonthDays(sakaYear, m);
  }

  const entries: SakaGridEntry[] = [];
  for (let d = 1; d <= monthDays; d++) {
    const raw = addDaysUnchecked(start, offset + (d - 1));
    if (!isWithinSupportedRange(raw.year, raw.month, raw.day)) {
      continue;
    }
    const gregorian = makeGregorianDate(raw.year, raw.month, raw.day);
    entries.push({
      gregorian,
      saka: gregorianToSaka(gregorian),
    });
  }
  return entries;
}
