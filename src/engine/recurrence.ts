import * as Astronomy from 'astronomy-engine';
import { Lunar } from 'lunar-typescript';
import type { CalendarEvent } from '../storage/types';
import {
  getChineseLeapMonth,
  getChineseMonthDays,
  gregorianToChinese,
} from './chineseLunar';
import {
  addDaysUnchecked,
  compareGregorian,
  daysInGregorianMonth,
  isWithinSupportedRange,
  makeGregorianDate,
  parseIso,
} from './gregorian';
import { bsToGregorian, getBsMonthDays, gregorianToBs, MAX_BS_YEAR, MIN_BS_YEAR } from './nepaliBS';
import { getElementAtInstant, getPanchangSummary, getSunriseSunset } from './panchang';
import type { GregorianDate, LocationConfig } from './types';

function pushIfInRange(
  out: GregorianDate[],
  seenIso: Set<string>,
  cand: GregorianDate,
  start: GregorianDate,
  end: GregorianDate,
): void {
  if (
    compareGregorian(cand, start) >= 0 &&
    compareGregorian(cand, end) <= 0 &&
    !seenIso.has(cand.iso)
  ) {
    seenIso.add(cand.iso);
    out.push(cand);
  }
}

function expandGregorian(
  event: CalendarEvent,
  anchorG: GregorianDate,
  start: GregorianDate,
  end: GregorianDate,
): GregorianDate[] {
  const { recurrence } = event;
  const targetMonth = recurrence.gregorianMonth ?? anchorG.month;
  const targetDay = recurrence.gregorianDay ?? anchorG.day;
  const results: GregorianDate[] = [];
  const seen = new Set<string>();

  if (recurrence.frequency === 'yearly') {
    for (let y = start.year; y <= end.year; y++) {
      const dim = daysInGregorianMonth(y, targetMonth);
      if (targetDay > dim && !recurrence.clampMissingDay) continue;
      const day = Math.min(targetDay, dim);
      if (!isWithinSupportedRange(y, targetMonth, day)) continue;
      pushIfInRange(results, seen, makeGregorianDate(y, targetMonth, day), start, end);
    }
    return results;
  }

  // Monthly
  let y = start.year;
  let m = start.month;
  while (y < end.year || (y === end.year && m <= end.month)) {
    const dim = daysInGregorianMonth(y, m);
    if (targetDay <= dim || recurrence.clampMissingDay) {
      const day = Math.min(targetDay, dim);
      if (isWithinSupportedRange(y, m, day)) {
        pushIfInRange(results, seen, makeGregorianDate(y, m, day), start, end);
      }
    }
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return results;
}

function expandBikramSambat(
  event: CalendarEvent,
  anchorG: GregorianDate,
  start: GregorianDate,
  end: GregorianDate,
): GregorianDate[] {
  const { recurrence } = event;
  const anchorBs = gregorianToBs(anchorG);
  const targetMonth = recurrence.bsMonth ?? anchorBs.month;
  const targetDay = recurrence.bsDay ?? anchorBs.day;

  const startBs = gregorianToBs(start);
  const endBs = gregorianToBs(end);
  const results: GregorianDate[] = [];
  const seen = new Set<string>();

  if (recurrence.frequency === 'yearly') {
    const yStart = Math.max(MIN_BS_YEAR, startBs.year);
    const yEnd = Math.min(MAX_BS_YEAR, endBs.year);
    for (let y = yStart; y <= yEnd; y++) {
      const dim = getBsMonthDays(y, targetMonth);
      if (targetDay > dim && !recurrence.clampMissingDay) continue;
      const day = Math.min(targetDay, dim);
      pushIfInRange(results, seen, bsToGregorian(y, targetMonth, day), start, end);
    }
    return results;
  }

  // Monthly
  let y = Math.max(MIN_BS_YEAR, startBs.year);
  let m = startBs.month;
  while (y < endBs.year || (y === endBs.year && m <= endBs.month)) {
    if (y <= MAX_BS_YEAR) {
      const dim = getBsMonthDays(y, m);
      if (targetDay <= dim || recurrence.clampMissingDay) {
        const day = Math.min(targetDay, dim);
        pushIfInRange(results, seen, bsToGregorian(y, m, day), start, end);
      }
    }
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return results;
}

function expandChineseLunar(
  event: CalendarEvent,
  anchorG: GregorianDate,
  start: GregorianDate,
  end: GregorianDate,
): GregorianDate[] {
  const { recurrence } = event;
  const anchorCn = gregorianToChinese(anchorG);
  const targetMonth = recurrence.chineseMonth ?? anchorCn.lunarMonth;
  const targetDay = recurrence.chineseDay ?? anchorCn.lunarDay;
  const anchorIsLeap = recurrence.chineseIsLeapMonth ?? anchorCn.isLeapMonth;

  const startCn = gregorianToChinese(start);
  const endCn = gregorianToChinese(end);
  const results: GregorianDate[] = [];
  const seen = new Set<string>();

  const tryEmitMonth = (cnY: number, m: number, isLeap: boolean) => {
    let dayCount: 29 | 30;
    try {
      dayCount = getChineseMonthDays(cnY, m, isLeap);
    } catch {
      return;
    }
    if (targetDay > dayCount && !recurrence.clampMissingDay) return;
    const effectiveDay = Math.min(targetDay, dayCount);

    try {
      const lunar = Lunar.fromYmd(cnY, isLeap ? -m : m, effectiveDay);
      const solar = lunar.getSolar();
      const sy = solar.getYear();
      const sm = solar.getMonth();
      const sd = solar.getDay();
      if (!isWithinSupportedRange(sy, sm, sd)) return;
      pushIfInRange(results, seen, makeGregorianDate(sy, sm, sd), start, end);
    } catch {
      // Skip out-of-range or invalid lunar date
    }
  };

  for (let cnY = startCn.lunarYear; cnY <= endCn.lunarYear; cnY++) {
    const leapM = getChineseLeapMonth(cnY);

    if (recurrence.frequency === 'yearly') {
      if (recurrence.leapMonthPolicy === 'leap_only') {
        if (leapM === targetMonth) {
          tryEmitMonth(cnY, targetMonth, true);
        }
      } else if (recurrence.leapMonthPolicy === 'regular_month') {
        if (anchorIsLeap && leapM === targetMonth) {
          tryEmitMonth(cnY, targetMonth, true);
        } else {
          tryEmitMonth(cnY, targetMonth, false);
        }
      } else {
        // 'skip': skips leap months
        if (!anchorIsLeap) {
          tryEmitMonth(cnY, targetMonth, false);
        }
      }
    } else {
      // Monthly
      if (recurrence.leapMonthPolicy === 'leap_only') {
        if (leapM > 0) {
          tryEmitMonth(cnY, leapM, true);
        }
      } else {
        for (let m = 1; m <= 12; m++) {
          tryEmitMonth(cnY, m, false);
        }
      }
    }
  }

  results.sort(compareGregorian);
  return results;
}

function isKshayaTithiOnDay(
  todayTithi: number,
  g: GregorianDate,
  loc: LocationConfig,
  targetTithiIndex: number,
): boolean {
  const nextSunrise = getSunriseSunset(addDaysUnchecked(g, 1), loc).sunrise;
  const tomorrowTithi = getElementAtInstant(nextSunrise).tithiIndex;
  if (todayTithi < tomorrowTithi) {
    return targetTithiIndex > todayTithi && targetTithiIndex < tomorrowTithi;
  }
  if (todayTithi > tomorrowTithi) {
    return targetTithiIndex > todayTithi || targetTithiIndex < tomorrowTithi;
  }
  return false;
}

function expandHinduTithi(
  event: CalendarEvent,
  anchorG: GregorianDate,
  start: GregorianDate,
  end: GregorianDate,
  location: LocationConfig,
): GregorianDate[] {
  const { recurrence } = event;
  const lunarSystem = recurrence.hinduLunarSystem ?? 'purnimanta';
  const anchorSummary = getPanchangSummary(anchorG, location, lunarSystem);

  const targetMonth = recurrence.hinduLunarMonth ?? anchorSummary.lunarMonthIndex;
  const targetPaksha = recurrence.hinduPaksha ?? anchorSummary.paksha;
  const targetTithiNum =
    recurrence.hinduTithiNumber ?? (((anchorSummary.tithi.index - 1) % 15) + 1);
  const targetTithiIndex = targetPaksha === 'Shukla' ? targetTithiNum : 15 + targetTithiNum;

  // Midpoint angle of the target tithi (0..360)
  const targetPhaseMidDeg = (targetTithiIndex - 1) * 12 + 6;

  const scanStartRaw = addDaysUnchecked(start, -3);
  const scanEndRaw = addDaysUnchecked(end, 3);
  const scanStartAstro = Astronomy.MakeTime(
    new Date(Date.UTC(scanStartRaw.year, scanStartRaw.month - 1, scanStartRaw.day)),
  );
  const scanEndAstro = Astronomy.MakeTime(
    new Date(Date.UTC(scanEndRaw.year, scanEndRaw.month - 1, scanEndRaw.day)),
  );

  const results: GregorianDate[] = [];
  const seen = new Set<string>();

  let cursor = scanStartAstro;
  while (cursor.ut <= scanEndAstro.ut) {
    const phaseTime = Astronomy.SearchMoonPhase(targetPhaseMidDeg, cursor, +35);
    if (!phaseTime || phaseTime.ut > scanEndAstro.ut) {
      break;
    }

    const phaseUtc = phaseTime.date;
    const baseRaw = {
      year: phaseUtc.getUTCFullYear(),
      month: phaseUtc.getUTCMonth() + 1,
      day: phaseUtc.getUTCDate(),
    };

    const udayaHits: GregorianDate[] = [];
    const candidates: GregorianDate[] = [];

    for (let offset = -1; offset <= 2; offset++) {
      const raw = addDaysUnchecked(baseRaw, offset);
      if (!isWithinSupportedRange(raw.year, raw.month, raw.day)) continue;
      const cand = makeGregorianDate(raw.year, raw.month, raw.day);

      const summary = getPanchangSummary(cand, location, lunarSystem);
      if (summary.isAdhikMaas && recurrence.adhikMaasPolicy !== 'include_adhik') {
        continue;
      }
      if (recurrence.frequency === 'yearly' && summary.lunarMonthIndex !== targetMonth) {
        continue;
      }

      candidates.push(cand);
      if (summary.tithi.index === targetTithiIndex) {
        udayaHits.push(cand);
      }
    }

    if (udayaHits.length > 0) {
      pushIfInRange(results, seen, udayaHits[0], start, end);
    } else {
      // Kshaya Tithi fallback: find the day in which the tithi occurred between sunrises
      for (const cand of candidates) {
        const summary = getPanchangSummary(cand, location, lunarSystem);
        if (isKshayaTithiOnDay(summary.tithi.index, cand, location, targetTithiIndex)) {
          pushIfInRange(results, seen, cand, start, end);
          break;
        }
      }
    }

    cursor = phaseTime.AddDays(20);
  }

  results.sort(compareGregorian);
  return results;
}

export function expandEventOccurrences(
  event: CalendarEvent,
  startG: GregorianDate,
  endG: GregorianDate,
  location: LocationConfig,
): GregorianDate[] {
  if (compareGregorian(startG, endG) > 0) {
    return [];
  }

  const anchorG = parseIso(event.anchorGregorianIso);
  if (event.recurrence.frequency === 'none') {
    if (compareGregorian(anchorG, startG) >= 0 && compareGregorian(anchorG, endG) <= 0) {
      return [anchorG];
    }
    return [];
  }

  const effectiveStart = compareGregorian(startG, anchorG) > 0 ? startG : anchorG;
  if (compareGregorian(effectiveStart, endG) > 0) {
    return [];
  }

  switch (event.recurrence.anchor) {
    case 'gregorian':
      return expandGregorian(event, anchorG, effectiveStart, endG);
    case 'bikram_sambat':
      return expandBikramSambat(event, anchorG, effectiveStart, endG);
    case 'chinese_lunar':
      return expandChineseLunar(event, anchorG, effectiveStart, endG);
    case 'hindu_tithi':
      return expandHinduTithi(event, anchorG, effectiveStart, endG, location);
  }
}
