import { getPresetById } from '../../src/data/presets';
import {
  chineseLunarToGregorian,
  getChineseLeapMonth,
  getChineseMonthDays,
  getChineseMonthGrid,
  gregorianToChinese,
} from '../../src/engine/chineseLunar';
import { getDayBundle } from '../../src/engine/dayBundle';
import { computeFestivalsForDate } from '../../src/engine/festivals';
import {
  addDays,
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
  clearPanchangCache,
  getPanchangDetail,
  getPanchangSummary,
  getSunriseSunset,
  hinduTithiToGregorian,
} from '../../src/engine/panchang';
import { expandEventOccurrences } from '../../src/engine/recurrence';
import {
  getSakaMonthGrid,
  gregorianToSaka,
  sakaToGregorian,
} from '../../src/engine/sakaSamvat';
import type { LocationConfig } from '../../src/engine/types';
import { createBackupPayload, parseBackupJson } from '../../src/storage/backup';
import { storage as nativeStorage } from '../../src/storage/db';
import { storage as webStorage } from '../../src/storage/db.web';
import {
  DEFAULT_SETTINGS,
  type CalendarEvent,
  type RecurrenceRule,
} from '../../src/storage/types';

const NEW_DELHI = getPresetById('new_delhi')!;
const KATHMANDU = getPresetById('kathmandu')!;

const NEW_YORK: LocationConfig = {
  id: 'custom',
  name: 'New York, USA (EST -05:00)',
  latitude: 40.7128,
  longitude: -74.006,
  elevationMeters: 10,
  utcOffsetMinutes: -300,
};

const SVALBARD_POLAR: LocationConfig = {
  id: 'custom',
  name: 'Longyearbyen, Svalbard (78.22N)',
  latitude: 78.2232,
  longitude: 15.6267,
  elevationMeters: 28,
  utcOffsetMinutes: 60,
};

const MCMURDO_POLAR: LocationConfig = {
  id: 'custom',
  name: 'McMurdo Station (-77.84S)',
  latitude: -77.8419,
  longitude: 166.6863,
  elevationMeters: 10,
  utcOffsetMinutes: 720,
};

const KIRITIMATI: LocationConfig = {
  id: 'custom',
  name: 'Kiritimati (+14:00)',
  latitude: 1.8721,
  longitude: -157.4278,
  elevationMeters: 2,
  utcOffsetMinutes: 840,
};

const BAKER_ISLAND: LocationConfig = {
  id: 'custom',
  name: 'Baker Island (-12:00)',
  latitude: 0.1936,
  longitude: -176.4769,
  elevationMeters: 2,
  utcOffsetMinutes: -720,
};

function makeEvent(
  id: string,
  anchorGregorianIso: string,
  recurrence: Partial<RecurrenceRule>,
  overrides: Partial<CalendarEvent> = {},
): CalendarEvent {
  return {
    id,
    title: `Event ${id}`,
    anchorGregorianIso,
    reminderMinutesBefore: 15,
    recurrence: {
      anchor: 'gregorian',
      frequency: 'yearly',
      adhikMaasPolicy: 'skip',
      leapMonthPolicy: 'skip',
      clampMissingDay: true,
      ...recurrence,
    },
    createdAtIso: '2024-01-01T00:00:00.000Z',
    updatedAtIso: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Edge-Case Regression Probes', () => {
  beforeEach(() => {
    clearPanchangCache();
  });

  test('exact range endpoints (1913-04-13 / 1970-01-01 BS .. 2044-04-12 / 2100-12-30 BS), 1974/1975 seam, and out-of-range throws', () => {
    const minG = parseIso(MIN_GREGORIAN_ISO);
    const maxG = parseIso(MAX_GREGORIAN_ISO);

    for (const g of [minG, maxG]) {
      const bundle = getDayBundle(g, { lunarSystem: 'purnimanta', location: NEW_DELHI });
      expect(bundle.gregorian.iso).toBe(g.iso);
      const detail = getPanchangDetail(g, NEW_DELHI, 'purnimanta');
      expect(detail.tithiTransitions.length).toBeGreaterThanOrEqual(1);
    }

    // Month grids clamp cleanly at endpoints
    expect(getBsMonthGrid(1970, 1)[0].gregorian.iso).toBe('1913-04-13');
    const lastBsGrid = getBsMonthGrid(2100, 12);
    expect(lastBsGrid[lastBsGrid.length - 1].gregorian.iso).toBe('2044-04-12');
    expect(getSakaMonthGrid(1835, 1)[0].gregorian.iso).toBe('1913-04-13');
    const lastSakaGrid = getSakaMonthGrid(1966, 1);
    expect(lastSakaGrid[lastSakaGrid.length - 1].gregorian.iso).toBe('2044-04-12');
    expect(getChineseMonthGrid(1913, 3, false)[0].gregorian.iso).toBe('1913-04-13');
    const lastCnGrid = getChineseMonthGrid(2044, 3, false);
    expect(lastCnGrid[lastCnGrid.length - 1].gregorian.iso).toBe('2044-04-12');

    // 1974-12-30 BS <-> 1975-01-01 BS seam
    expect(getBsMonthDays(1974, 12)).toBe(30);
    const g1974End = bsToGregorian(1974, 12, 30);
    const g1975Start = bsToGregorian(1975, 1, 1);
    expect(diffDays(g1974End, g1975Start)).toBe(1);
    expect(gregorianToBs(g1974End).bsString).toBe('1974-12-30');
    expect(gregorianToBs(g1975Start).bsString).toBe('1975-01-01');

    // 2083 -> 2084 isProjected seam
    const g2083End = bsToGregorian(2083, 12, getBsMonthDays(2083, 12));
    const g2084Start = bsToGregorian(2084, 1, 1);
    expect(diffDays(g2083End, g2084Start)).toBe(1);
    expect(isProjectedBsYear(2083)).toBe(false);
    expect(isProjectedBsYear(2084)).toBe(true);
    expect(gregorianToBs(g2083End).isProjected).toBe(false);
    expect(gregorianToBs(g2084Start).isProjected).toBe(true);

    // Out-of-range throws across all calendars
    expect(() => addDays(minG, -1)).toThrow(RangeError);
    expect(() => addDays(maxG, 1)).toThrow(RangeError);
    expect(() => parseIso('1913-04-12')).toThrow(RangeError);
    expect(() => parseIso('2044-04-13')).toThrow(RangeError);
    expect(isWithinSupportedRange(1913, 4, 12)).toBe(false);
    expect(isWithinSupportedRange(2044, 4, 13)).toBe(false);
    expect(() => makeGregorianDate(2044, 4, 13)).toThrow(RangeError);
    expect(() => bsToGregorian(MIN_BS_YEAR - 1, 12, 30)).toThrow(RangeError);
    expect(() => bsToGregorian(MAX_BS_YEAR + 1, 1, 1)).toThrow(RangeError);

    const minSaka = gregorianToSaka(minG);
    expect(() => sakaToGregorian(minSaka.year, minSaka.month, minSaka.day - 1)).toThrow(RangeError);
    const maxSaka = gregorianToSaka(maxG);
    expect(() => sakaToGregorian(maxSaka.year, maxSaka.month, maxSaka.day + 1)).toThrow(RangeError);

    const minCn = gregorianToChinese(minG);
    expect(() =>
      chineseLunarToGregorian(minCn.lunarYear, minCn.lunarMonth, minCn.lunarDay - 1, minCn.isLeapMonth),
    ).toThrow(RangeError);
    const maxCn = gregorianToChinese(maxG);
    expect(() =>
      chineseLunarToGregorian(maxCn.lunarYear, maxCn.lunarMonth, maxCn.lunarDay + 1, maxCn.isLeapMonth),
    ).toThrow(RangeError);
  });

  test('Panchang handles negative longitudes, extreme UTC offsets (+14/-12), Kathmandu (+05:45), and polar latitude fallback (|lat| > 66)', () => {
    for (const iso of ['2024-06-21', '2024-12-21']) {
      const g = parseIso(iso);
      const nyc = getPanchangSummary(g, NEW_YORK, 'purnimanta');
      const ktm = getPanchangSummary(g, KATHMANDU, 'purnimanta');
      expect(nyc.sunriseLocalStr).toMatch(/^\d{2}:\d{2}$/);
      expect(ktm.sunriseLocalStr).toMatch(/^\d{2}:\d{2}$/);
      expect(Date.parse(nyc.sunriseUtcIso)).toBeGreaterThan(Date.parse(ktm.sunriseUtcIso));

      const nycDetail = getPanchangDetail(g, NEW_YORK, 'purnimanta');
      expect(nycDetail.tithiTransitions.length).toBeGreaterThanOrEqual(1);

      expect(getSunriseSunset(g, KIRITIMATI).polarFallback).toBe(false);
      expect(getSunriseSunset(g, BAKER_ISLAND).polarFallback).toBe(false);
    }

    // Polar day/night fallback at |lat| > 66 deg
    for (const [loc, iso, expectFallback] of [
      [SVALBARD_POLAR, '2024-06-21', true],
      [SVALBARD_POLAR, '2024-12-21', true],
      [MCMURDO_POLAR, '2024-06-21', true],
      [MCMURDO_POLAR, '2024-12-21', true],
      [SVALBARD_POLAR, '2024-03-20', false],
    ] as const) {
      const g = parseIso(iso);
      const rs = getSunriseSunset(g, loc);
      expect(rs.polarFallback).toBe(expectFallback);
      if (expectFallback) {
        expect(rs.sunriseLocalStr).toBe('06:00');
        expect(rs.sunsetLocalStr).toBe('18:00');
      }
      const summary = getPanchangSummary(g, loc, 'purnimanta');
      expect(summary.tithi.index).toBeGreaterThanOrEqual(1);
      const detail = getPanchangDetail(g, loc, 'purnimanta');
      expect(detail.tithiTransitions.length).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(computeFestivalsForDate(g, loc))).toBe(true);
    }
  });

  test('2026 Jyeshtha Adhik Maas keeps month index 3 across Amanta & Purnimanta (Shukla & Krishna)', () => {
    const adhikDays: { iso: string; amIdx: number; puIdx: number }[] = [];
    let cursor = parseIso('2026-05-15');
    for (let i = 0; i < 36; i++) {
      const am = getPanchangSummary(cursor, NEW_DELHI, 'amanta');
      const pu = getPanchangSummary(cursor, NEW_DELHI, 'purnimanta');
      if (am.isAdhikMaas || pu.isAdhikMaas) {
        adhikDays.push({
          iso: cursor.iso,
          amIdx: am.lunarMonthIndex,
          puIdx: pu.lunarMonthIndex,
        });
      }
      cursor = addDays(cursor, 1);
    }

    expect(adhikDays[0].iso).toBe('2026-05-17');
    expect(adhikDays[adhikDays.length - 1].iso).toBe('2026-06-15');
    for (const d of adhikDays) {
      expect(d.amIdx).toBe(3); // Jyeshtha
      expect(d.puIdx).toBe(3);
    }

    const adhikKrishna8 = hinduTithiToGregorian(
      {
        gregorianYear: 2026,
        lunarMonthIndex: 3,
        paksha: 'Krishna',
        tithiNumber: 8,
        lunarSystem: 'purnimanta',
        preferAdhik: true,
      },
      NEW_DELHI,
    );
    const summary = getPanchangSummary(adhikKrishna8, NEW_DELHI, 'purnimanta');
    expect(summary.isAdhikMaas).toBe(true);
    expect(summary.lunarMonthIndex).toBe(3);

    // Bug #1 regression: Purnimanta Ashadha (4) Krishna 8 in 2026 with preferAdhik=true must match preferAdhik=false
    const ashadhaPreferAdhik = hinduTithiToGregorian(
      {
        gregorianYear: 2026,
        lunarMonthIndex: 4,
        paksha: 'Krishna',
        tithiNumber: 8,
        lunarSystem: 'purnimanta',
        preferAdhik: true,
      },
      NEW_DELHI,
    );
    const ashadhaNoAdhik = hinduTithiToGregorian(
      {
        gregorianYear: 2026,
        lunarMonthIndex: 4,
        paksha: 'Krishna',
        tithiNumber: 8,
        lunarSystem: 'purnimanta',
        preferAdhik: false,
      },
      NEW_DELHI,
    );
    expect(ashadhaPreferAdhik.iso).toBe(ashadhaNoAdhik.iso);
    const ashadhaSummary = getPanchangSummary(ashadhaPreferAdhik, NEW_DELHI, 'purnimanta');
    expect(ashadhaSummary.lunarMonthIndex).toBe(4);
    expect(ashadhaSummary.paksha).toBe('Krishna');
    expect(ashadhaSummary.tithi.index).toBe(23);
    expect(ashadhaSummary.isAdhikMaas).toBe(false);
  });

  test('Vriddhi Tithi deduplication in hindu_tithi recurrence (Bug #2 regression)', () => {
    // 2026 yearly Jyeshtha (3) Shukla 15 (Purnima) spans both 2026-06-29 and 2026-06-30 at sunrise;
    // recurrence must emit only the first sunrise ['2026-06-29'].
    const jyeshthaPurnima = makeEvent('ht-vriddhi-yearly', '2026-01-01', {
      anchor: 'hindu_tithi',
      frequency: 'yearly',
      hinduLunarMonth: 3,
      hinduPaksha: 'Shukla',
      hinduTithiNumber: 15,
      hinduLunarSystem: 'purnimanta',
      adhikMaasPolicy: 'skip',
    });
    expect(
      expandEventOccurrences(
        jyeshthaPurnima,
        parseIso('2026-01-01'),
        parseIso('2026-12-31'),
        NEW_DELHI,
      ).map((d) => d.iso),
    ).toEqual(['2026-06-29']);

    // Starting [start, end] on the 2nd sunrise day ('2026-06-30') must not re-emit the occurrence
    expect(
      expandEventOccurrences(
        jyeshthaPurnima,
        parseIso('2026-06-30'),
        parseIso('2026-07-31'),
        NEW_DELHI,
      ),
    ).toEqual([]);

    // 2024 monthly Shukla 11 (Ekadashi) has 12 lunar cycles (2024-06-17/18 is Vriddhi) -> exactly 12 dates
    const monthlyEkadashi = makeEvent('ht-vriddhi-monthly', '2024-01-01', {
      anchor: 'hindu_tithi',
      frequency: 'monthly',
      hinduPaksha: 'Shukla',
      hinduTithiNumber: 11,
      hinduLunarSystem: 'purnimanta',
      adhikMaasPolicy: 'skip',
    });
    const hits2024 = expandEventOccurrences(
      monthlyEkadashi,
      parseIso('2024-01-01'),
      parseIso('2024-12-31'),
      NEW_DELHI,
    ).map((d) => d.iso);
    expect(hits2024).toHaveLength(12);
    expect(hits2024).toContain('2024-06-17');
    expect(hits2024).not.toContain('2024-06-18');
  });

  test('Chinese leap month 2028 (leap 5) and day-30 clamping across leap months', () => {
    expect(getChineseLeapMonth(2028)).toBe(5);
    const days = getChineseMonthDays(2028, 5, true);
    expect([29, 30]).toContain(days);
    const grid = getChineseMonthGrid(2028, 5, true);
    expect(grid).toHaveLength(days);
    expect(grid[0].chinese.isLeapMonth).toBe(true);
    expect(grid[0].chinese.lunarMonth).toBe(5);

    if (days === 29) {
      expect(() => chineseLunarToGregorian(2028, 5, 30, true, false)).toThrow(RangeError);
      expect(chineseLunarToGregorian(2028, 5, 30, true, true).iso).toBe(grid[28].gregorian.iso);
    }
  });

  test('Recurrence monthly BS day-32 clamping and Chinese leap_only across 2028 leap month 5', () => {
    const bsMonthly32 = makeEvent('bs-m-32', '2024-05-14', {
      anchor: 'bikram_sambat',
      frequency: 'monthly',
      bsMonth: 2,
      bsDay: 32,
      clampMissingDay: true,
    });
    const bsHits = expandEventOccurrences(
      bsMonthly32,
      parseIso('2024-05-14'),
      parseIso('2025-04-13'),
      NEW_DELHI,
    );
    expect(bsHits).toHaveLength(11); // 2081 BS months 2..12

    const cnLeap5 = makeEvent('cn-2028-leap5', '2023-06-22', {
      anchor: 'chinese_lunar',
      frequency: 'yearly',
      chineseMonth: 5,
      chineseDay: 5,
      chineseIsLeapMonth: false,
      leapMonthPolicy: 'leap_only',
    });
    const cnHits = expandEventOccurrences(
      cnLeap5,
      parseIso('2023-01-01'),
      parseIso('2028-12-31'),
      NEW_DELHI,
    );
    expect(cnHits).toHaveLength(1);
    const hit2028 = gregorianToChinese(cnHits[0]);
    expect(hit2028.lunarYear).toBe(2028);
    expect(hit2028.isLeapMonth).toBe(true);
    expect(hit2028.lunarMonth).toBe(5);
  });

  test('Backup rejects invalid coordinates/schema and mergeBackup keeps local on equal timestamps', async () => {
    const valid = createBackupPayload(DEFAULT_SETTINGS, [
      makeEvent('e1', '2024-04-13', { frequency: 'none' }),
    ]);

    for (const badCoord of [
      { latitude: 90.1, longitude: 0, utcOffsetMinutes: 0 },
      { latitude: -90.1, longitude: 0, utcOffsetMinutes: 0 },
      { latitude: 0, longitude: 180.1, utcOffsetMinutes: 0 },
      { latitude: 0, longitude: -180.1, utcOffsetMinutes: 0 },
      { latitude: 0, longitude: 0, utcOffsetMinutes: 841 },
      { latitude: 0, longitude: 0, utcOffsetMinutes: -721 },
    ]) {
      expect(() =>
        parseBackupJson(
          JSON.stringify({
            ...valid,
            settings: {
              ...valid.settings,
              location: { ...valid.settings.location, ...badCoord },
            },
          }),
        ),
      ).toThrow(/Invalid One Calendar backup schema/);
    }

    for (const adapter of [webStorage, nativeStorage]) {
      await adapter.init();
      const localEv = makeEvent(
        'tie-1',
        '2024-04-13',
        { frequency: 'none' },
        { title: 'Local Equal', updatedAtIso: '2024-06-01T12:00:00.000Z' },
      );
      await adapter.replaceAll(DEFAULT_SETTINGS, [localEv]);

      const eqRes = await adapter.mergeBackup(
        createBackupPayload(DEFAULT_SETTINGS, [
          makeEvent(
            'tie-1',
            '2024-04-13',
            { frequency: 'none' },
            { title: 'Incoming Equal', updatedAtIso: '2024-06-01T12:00:00.000Z' },
          ),
        ]),
      );
      expect(eqRes).toEqual({ added: 0, updated: 0 });
      expect((await adapter.listEvents())[0].title).toBe('Local Equal');
    }
  });
});
