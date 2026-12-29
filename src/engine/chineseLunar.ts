import { Lunar, LunarMonth, Solar } from 'lunar-typescript';
import {
  CHINESE_DAYS,
  CHINESE_LEAP_PREFIX,
  CHINESE_MONTHS,
  ganZhiToPinyin,
  lookupSolarTerm,
  lookupZodiacByHanzi,
} from '../data/labels';
import { isWithinSupportedRange, makeGregorianDate } from './gregorian';
import type { ChineseLunarDate, GregorianDate } from './types';

function solarToChineseLunar(year: number, month: number, day: number): ChineseLunarDate {
  const solar = Solar.fromYmd(year, month, day);
  const lunar = solar.getLunar();

  const lunarYear = lunar.getYear();
  const rawMonth = lunar.getMonth();
  const isLeapMonth = rawMonth < 0;
  const lunarMonth = Math.abs(rawMonth);
  const lunarDay = lunar.getDay();

  const lm = LunarMonth.fromYm(lunarYear, rawMonth);
  const dayCount = lm ? lm.getDayCount() : 30;
  const monthDays: 29 | 30 = dayCount === 29 ? 29 : 30;

  const monthInfo = CHINESE_MONTHS[lunarMonth - 1];
  const monthEn = isLeapMonth ? `${CHINESE_LEAP_PREFIX.en}${monthInfo.en}` : monthInfo.en;
  const monthPinyin = isLeapMonth
    ? `${CHINESE_LEAP_PREFIX.pinyin}${monthInfo.pinyin}`
    : monthInfo.pinyin;
  const monthHanzi = isLeapMonth
    ? `${CHINESE_LEAP_PREFIX.hanzi}${monthInfo.hanzi}`
    : monthInfo.hanzi;

  const dayInfo = CHINESE_DAYS[lunarDay - 1] ?? {
    day: lunarDay,
    en: `Day ${lunarDay}`,
    pinyin: String(lunarDay),
    hanzi: String(lunarDay),
  };

  const yearGanZhiHanzi = lunar.getYearInGanZhi();
  const yearGanZhiPinyin = ganZhiToPinyin(yearGanZhiHanzi);
  const monthGanZhiHanzi = lunar.getMonthInGanZhi();
  const dayGanZhiHanzi = lunar.getDayInGanZhi();

  const zodiac = lookupZodiacByHanzi(lunar.getYearShengXiao());

  const jieQiRaw = lunar.getJieQi();
  const term = jieQiRaw ? lookupSolarTerm(jieQiRaw) : undefined;

  return {
    lunarYear,
    lunarMonth,
    lunarDay,
    isLeapMonth,
    monthDays,
    monthEn,
    monthPinyin,
    monthHanzi,
    dayEn: dayInfo.en,
    dayPinyin: dayInfo.pinyin,
    dayHanzi: dayInfo.hanzi,
    yearGanZhiHanzi,
    yearGanZhiPinyin,
    monthGanZhiHanzi,
    dayGanZhiHanzi,
    zodiacEn: zodiac.en,
    zodiacPinyin: zodiac.pinyin,
    zodiacHanzi: zodiac.hanzi,
    solarTerm: term
      ? {
          index: term.index,
          nameEn: term.en,
          namePinyin: term.pinyin,
          nameHanzi: term.hanzi,
        }
      : undefined,
  };
}

export function gregorianToChinese(g: GregorianDate): ChineseLunarDate {
  return solarToChineseLunar(g.year, g.month, g.day);
}

/**
 * Unchecked conversion used internally for boundary checks (e.g. CNY Eve on 2044-04-12).
 */
export function gregorianToChineseUnchecked(
  year: number,
  month: number,
  day: number,
): ChineseLunarDate {
  return solarToChineseLunar(year, month, day);
}

export function getChineseLeapMonth(lunarYear: number): number {
  for (let m = 1; m <= 12; m++) {
    if (LunarMonth.fromYm(lunarYear, -m)) {
      return m;
    }
  }
  return 0;
}

export function getChineseMonthDays(
  lunarYear: number,
  lunarMonth: number,
  isLeapMonth = false,
): 29 | 30 {
  if (!Number.isInteger(lunarYear) || !Number.isInteger(lunarMonth) || lunarMonth < 1 || lunarMonth > 12) {
    throw new RangeError(`Invalid Chinese lunar year/month: ${lunarYear}-${lunarMonth}`);
  }
  const monthArg = isLeapMonth ? -lunarMonth : lunarMonth;
  const lm = LunarMonth.fromYm(lunarYear, monthArg);
  if (!lm) {
    throw new RangeError(
      `Chinese lunar year ${lunarYear} does not have ${isLeapMonth ? 'leap ' : ''}month ${lunarMonth}`,
    );
  }
  return lm.getDayCount() === 29 ? 29 : 30;
}

export function chineseLunarToGregorian(
  lunarYear: number,
  lunarMonth: number,
  lunarDay: number,
  isLeapMonth = false,
  clampDay30 = false,
): GregorianDate {
  if (!Number.isInteger(lunarYear) || !Number.isInteger(lunarMonth) || !Number.isInteger(lunarDay)) {
    throw new RangeError(
      `Chinese lunar date components must be integers: ${lunarYear}-${lunarMonth}-${lunarDay}`,
    );
  }
  if (lunarMonth < 1 || lunarMonth > 12) {
    throw new RangeError(`Chinese lunar month out of range (1..12): ${lunarMonth}`);
  }
  if (lunarDay < 1 || lunarDay > 30) {
    throw new RangeError(`Chinese lunar day out of range (1..30): ${lunarDay}`);
  }

  const monthArg = isLeapMonth ? -lunarMonth : lunarMonth;
  const lm = LunarMonth.fromYm(lunarYear, monthArg);
  if (!lm) {
    throw new RangeError(
      `Chinese lunar year ${lunarYear} does not have ${isLeapMonth ? 'leap ' : ''}month ${lunarMonth}`,
    );
  }

  const dayCount = lm.getDayCount();
  let effectiveDay = lunarDay;
  if (lunarDay > dayCount) {
    if (!clampDay30) {
      throw new RangeError(
        `Chinese lunar day ${lunarDay} exceeds ${dayCount}-day month (${lunarYear}, ${
          isLeapMonth ? 'leap ' : ''
        }month ${lunarMonth})`,
      );
    }
    effectiveDay = dayCount;
  }

  const lunar = Lunar.fromYmd(lunarYear, monthArg, effectiveDay);
  const solar = lunar.getSolar();
  return makeGregorianDate(solar.getYear(), solar.getMonth(), solar.getDay());
}

export interface ChineseGridEntry {
  gregorian: GregorianDate;
  chinese: ChineseLunarDate;
}

export function getChineseMonthGrid(
  lunarYear: number,
  lunarMonth: number,
  isLeapMonth = false,
): ChineseGridEntry[] {
  const dayCount = getChineseMonthDays(lunarYear, lunarMonth, isLeapMonth);
  const monthArg = isLeapMonth ? -lunarMonth : lunarMonth;
  const entries: ChineseGridEntry[] = [];

  for (let d = 1; d <= dayCount; d++) {
    const lunar = Lunar.fromYmd(lunarYear, monthArg, d);
    const solar = lunar.getSolar();
    const y = solar.getYear();
    const m = solar.getMonth();
    const day = solar.getDay();
    if (!isWithinSupportedRange(y, m, day)) {
      continue;
    }
    const gregorian = makeGregorianDate(y, m, day);
    entries.push({
      gregorian,
      chinese: gregorianToChinese(gregorian),
    });
  }

  return entries;
}
