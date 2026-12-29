import {
  addDays,
  compareGregorian,
  diffDays,
  isWithinSupportedRange,
  makeGregorianDate,
  MAX_GREGORIAN_ISO,
  MIN_GREGORIAN_ISO,
  parseIso,
} from '../../src/engine/gregorian';
import {
  bsToGregorian,
  getBsMonthDays,
  getBsMonthGrid,
  gregorianToBs,
  isProjectedBsYear,
  MAX_BS_YEAR,
  MIN_BS_YEAR,
} from '../../src/engine/nepaliBS';
import {
  getSakaMonthDays,
  getSakaMonthGrid,
  gregorianToSaka,
  isSakaLeapYear,
  sakaToGregorian,
} from '../../src/engine/sakaSamvat';
import {
  chineseLunarToGregorian,
  getChineseLeapMonth,
  getChineseMonthDays,
  getChineseMonthGrid,
  gregorianToChinese,
} from '../../src/engine/chineseLunar';

describe('Calendar Sweep & Bidirectional Conversions (1970-2100 BS / 1913-04-13..2044-04-12 CE)', () => {
  const startG = parseIso(MIN_GREGORIAN_ISO);
  const endG = parseIso(MAX_GREGORIAN_ISO);
  const totalSpanDays = diffDays(startG, endG) + 1;

  test('full 1970-01-01 BS..2100-12-30 BS (~47,482 days) bidirectional round-trips', () => {
    expect(MIN_GREGORIAN_ISO).toBe('1913-04-13');
    expect(MAX_GREGORIAN_ISO).toBe('2044-04-12');
    expect(totalSpanDays).toBe(47_848);

    let prevBsYear = 0;
    let prevBsMonth = 0;
    let prevBsDay = 0;

    let cursor = startG;
    for (let i = 0; i < totalSpanDays; i++) {
      // 1. Nepali BS round-trip & monotonicity
      const bs = gregorianToBs(cursor);
      const bsBack = bsToGregorian(bs.year, bs.month, bs.day);
      expect(bsBack.iso).toBe(cursor.iso);

      expect(bs.isProjected).toBe(bs.year >= 2084 && bs.year <= 2100);
      if (i > 0) {
        const progressed =
          bs.year > prevBsYear ||
          (bs.year === prevBsYear && bs.month > prevBsMonth) ||
          (bs.year === prevBsYear && bs.month === prevBsMonth && bs.day === prevBsDay + 1);
        expect(progressed).toBe(true);
      }
      prevBsYear = bs.year;
      prevBsMonth = bs.month;
      prevBsDay = bs.day;

      // 2. Saka Samvat round-trip
      const saka = gregorianToSaka(cursor);
      const sakaBack = sakaToGregorian(saka.year, saka.month, saka.day);
      expect(sakaBack.iso).toBe(cursor.iso);

      // 3. Chinese Lunisolar round-trip
      const cn = gregorianToChinese(cursor);
      const cnBack = chineseLunarToGregorian(
        cn.lunarYear,
        cn.lunarMonth,
        cn.lunarDay,
        cn.isLeapMonth,
      );
      expect(cnBack.iso).toBe(cursor.iso);

      if (i < totalSpanDays - 1) {
        cursor = addDays(cursor, 1);
      }
    }

    expect(cursor.iso).toBe(MAX_GREGORIAN_ISO);
    const firstBs = gregorianToBs(startG);
    expect(firstBs.bsString).toBe('1970-01-01');
    const lastBs = gregorianToBs(endG);
    expect(lastBs.bsString).toBe('2100-12-30');
  });

  test('range guards enforce 1913-04-13..2044-04-12 CE bounds', () => {
    expect(isWithinSupportedRange(1913, 4, 13)).toBe(true);
    expect(isWithinSupportedRange(2044, 4, 12)).toBe(true);
    expect(isWithinSupportedRange(1913, 4, 12)).toBe(false);
    expect(isWithinSupportedRange(2044, 4, 13)).toBe(false);

    expect(() => makeGregorianDate(1913, 4, 12)).toThrow(RangeError);
    expect(() => makeGregorianDate(2044, 4, 13)).toThrow(RangeError);
    expect(() => makeGregorianDate(2023, 2, 29)).toThrow(RangeError);
    expect(() => bsToGregorian(MIN_BS_YEAR - 1, 1, 1)).toThrow(RangeError);
    expect(() => bsToGregorian(MAX_BS_YEAR + 1, 1, 1)).toThrow(RangeError);
  });

  test('Nepali BS historical 1974->1975 boundary and official Panchanga anchors', () => {
    // 1970-1974 segment -> 1975-2100 segment boundary
    expect(bsToGregorian(1970, 1, 1).iso).toBe('1913-04-13');
    expect(bsToGregorian(1974, 12, 30).iso).toBe('1918-04-12');
    expect(bsToGregorian(1975, 1, 1).iso).toBe('1918-04-13');

    const b1974End = gregorianToBs(parseIso('1918-04-12'));
    expect(b1974End.bsString).toBe('1974-12-30');
    expect(b1974End.isProjected).toBe(false);

    const b1975Start = gregorianToBs(parseIso('1918-04-13'));
    expect(b1975Start.bsString).toBe('1975-01-01');
    expect(b1975Start.isProjected).toBe(false);

    // Official Nepal Panchanga Nirnayak Samiti anchors
    expect(bsToGregorian(2081, 1, 1).iso).toBe('2024-04-13');
    expect(bsToGregorian(2082, 1, 1).iso).toBe('2025-04-14');
    expect(bsToGregorian(2083, 1, 1).iso).toBe('2026-04-14');

    // Nepali 32-day months
    expect(getBsMonthDays(2081, 2)).toBe(32); // Jestha 2081
    expect(getBsMonthDays(2081, 4)).toBe(32); // Shrawan 2081
    expect(getBsMonthDays(2082, 3)).toBe(32); // Ashadh 2082
    expect(getBsMonthDays(2082, 6)).toBe(31); // Ashwin 2082
    expect(getBsMonthDays(2083, 3)).toBe(32); // Ashadh 2083

    expect(bsToGregorian(2081, 2, 32).iso).toBe('2024-06-14');
    expect(() => bsToGregorian(2081, 1, 32)).toThrow(RangeError);

    const grid2081Jestha = getBsMonthGrid(2081, 2);
    expect(grid2081Jestha).toHaveLength(32);
    expect(grid2081Jestha[31].nepali.day).toBe(32);
  });

  test('Nepali BS isProjected flag is false for <=2083 and true for 2084..2100 BS', () => {
    expect(isProjectedBsYear(1970)).toBe(false);
    expect(isProjectedBsYear(2083)).toBe(false);
    expect(isProjectedBsYear(2084)).toBe(true);
    expect(isProjectedBsYear(2100)).toBe(true);

    const end2083 = gregorianToBs(bsToGregorian(2083, 12, getBsMonthDays(2083, 12)));
    expect(end2083.year).toBe(2083);
    expect(end2083.isProjected).toBe(false);

    const start2084 = gregorianToBs(bsToGregorian(2084, 1, 1));
    expect(start2084.year).toBe(2084);
    expect(start2084.isProjected).toBe(true);

    const end2100 = gregorianToBs(parseIso(MAX_GREGORIAN_ISO));
    expect(end2100.year).toBe(2100);
    expect(end2100.isProjected).toBe(true);
  });

  test('Saka Samvat leap vs non-leap Chaitra 1 and month grid boundaries', () => {
    // 2024 is Gregorian leap year -> Chaitra 1, 1946 Saka = 2024-03-21 (Chaitra has 31 days)
    expect(isSakaLeapYear(1946)).toBe(true);
    expect(getSakaMonthDays(1946, 1)).toBe(31);
    expect(sakaToGregorian(1946, 1, 1).iso).toBe('2024-03-21');
    expect(sakaToGregorian(1946, 1, 31).iso).toBe('2024-04-20');

    const s2024 = gregorianToSaka(parseIso('2024-03-21'));
    expect(s2024.year).toBe(1946);
    expect(s2024.month).toBe(1);
    expect(s2024.day).toBe(1);
    expect(s2024.isLeapChaitra).toBe(true);

    // Day before Chaitra 1, 1946 is Phalguna 30, 1945
    const before2024 = gregorianToSaka(parseIso('2024-03-20'));
    expect(before2024.year).toBe(1945);
    expect(before2024.month).toBe(12);
    expect(before2024.day).toBe(30);

    // 2025 is non-leap -> Chaitra 1, 1947 Saka = 2025-03-22 (Chaitra has 30 days)
    expect(isSakaLeapYear(1947)).toBe(false);
    expect(getSakaMonthDays(1947, 1)).toBe(30);
    expect(sakaToGregorian(1947, 1, 1).iso).toBe('2025-03-22');
    expect(sakaToGregorian(1947, 1, 30).iso).toBe('2025-04-20');
    expect(() => sakaToGregorian(1947, 1, 31)).toThrow(RangeError);

    const grid1946 = getSakaMonthGrid(1946, 1);
    expect(grid1946).toHaveLength(31);
    expect(compareGregorian(grid1946[0].gregorian, grid1946[30].gregorian)).toBeLessThan(0);
  });

  test('Chinese lunar leap months and day-30-in-29-day-month clamp behavior', () => {
    // 2023 has leap month 2; 2025 has leap month 6; 2024 has no leap month
    expect(getChineseLeapMonth(2023)).toBe(2);
    expect(getChineseLeapMonth(2024)).toBe(0);
    expect(getChineseLeapMonth(2025)).toBe(6);

    const leap2023Day1 = chineseLunarToGregorian(2023, 2, 1, true);
    expect(leap2023Day1.iso).toBe('2023-03-22');
    const leap2023Parsed = gregorianToChinese(leap2023Day1);
    expect(leap2023Parsed.isLeapMonth).toBe(true);
    expect(leap2023Parsed.lunarMonth).toBe(2);
    expect(leap2023Parsed.lunarDay).toBe(1);

    const leap2025Day1 = chineseLunarToGregorian(2025, 6, 1, true);
    expect(leap2025Day1.iso).toBe('2025-07-25');
    const leap2025Grid = getChineseMonthGrid(2025, 6, true);
    expect(leap2025Grid.length).toBe(getChineseMonthDays(2025, 6, true));

    // Missing leap month throws RangeError
    expect(() => chineseLunarToGregorian(2024, 2, 1, true)).toThrow(RangeError);

    // Leap month 2 in 2023 has 29 days -> day 30 rejects without clamp, clamps to 29 with clamp
    expect(getChineseMonthDays(2023, 2, true)).toBe(29);
    expect(() => chineseLunarToGregorian(2023, 2, 30, true, false)).toThrow(RangeError);
    const clamped = chineseLunarToGregorian(2023, 2, 30, true, true);
    expect(clamped.iso).toBe(chineseLunarToGregorian(2023, 2, 29, true, false).iso);
  });
});
