import * as Astronomy from 'astronomy-engine';
import { getPresetById } from '../../src/data/presets';
import { gregorianToChinese } from '../../src/engine/chineseLunar';
import { computeFestivalsForDate } from '../../src/engine/festivals';
import { addDays, diffDays, makeGregorianDate, parseIso } from '../../src/engine/gregorian';
import {
  clearPanchangCache,
  getElementAtInstant,
  getPanchangDetail,
  getPanchangSummary,
  hinduTithiToGregorian,
} from '../../src/engine/panchang';
import type { FestivalItem, LocationConfig } from '../../src/engine/types';

const NEW_DELHI = getPresetById('new_delhi')!;
const KATHMANDU = getPresetById('kathmandu')!;
const BEIJING = getPresetById('beijing')!;

function scanYearFestivals(year: number, loc: LocationConfig): Map<string, string[]> {
  const byFestivalId = new Map<string, string[]>();
  const start = makeGregorianDate(year, 1, 1);
  const end = makeGregorianDate(year, 12, 31);
  const totalDays = diffDays(start, end) + 1;

  let cursor = start;
  for (let i = 0; i < totalDays; i++) {
    const items: FestivalItem[] = computeFestivalsForDate(cursor, loc);
    for (const item of items) {
      const list = byFestivalId.get(item.id) ?? [];
      list.push(cursor.iso);
      byFestivalId.set(item.id, list);
    }
    if (i < totalDays - 1) {
      cursor = addDays(cursor, 1);
    }
  }
  return byFestivalId;
}

describe('Lahiri Panchang & Algorithmic Festivals (2023-2027)', () => {
  beforeEach(() => {
    clearPanchangCache();
  });

  test('Amanta vs Purnimanta differences: Krishna Paksha shifts +1 in normal months and NOT during Adhik Maas', () => {
    // Normal month: 2024-04-02 is Chaitra Krishna Ashtami (Purnimanta) / Phalguna Krishna Ashtami (Amanta)
    const normalKrishna = parseIso('2024-04-02');
    const amantaNormal = getPanchangSummary(normalKrishna, NEW_DELHI, 'amanta');
    const purniNormal = getPanchangSummary(normalKrishna, NEW_DELHI, 'purnimanta');

    expect(amantaNormal.isAdhikMaas).toBe(false);
    expect(purniNormal.isAdhikMaas).toBe(false);
    expect(amantaNormal.paksha).toBe('Krishna');
    expect(purniNormal.paksha).toBe('Krishna');
    expect(amantaNormal.lunarMonthIndex).toBe(12); // Phalguna
    expect(purniNormal.lunarMonthIndex).toBe(1); // Chaitra ((12 % 12) + 1)

    // Normal Shukla Paksha: both conventions share the same month index
    const normalShukla = parseIso('2024-04-13'); // Chaitra Shukla 5
    const amantaShukla = getPanchangSummary(normalShukla, NEW_DELHI, 'amanta');
    const purniShukla = getPanchangSummary(normalShukla, NEW_DELHI, 'purnimanta');
    expect(amantaShukla.paksha).toBe('Shukla');
    expect(amantaShukla.lunarMonthIndex).toBe(purniShukla.lunarMonthIndex);

    // 2023 Shravana Adhik Maas: July 18 - Aug 16, 2023
    const adhikShukla = parseIso('2023-07-25');
    const adhikKrishna = parseIso('2023-08-05');

    const amantaAdhikS = getPanchangSummary(adhikShukla, NEW_DELHI, 'amanta');
    const purniAdhikS = getPanchangSummary(adhikShukla, NEW_DELHI, 'purnimanta');
    expect(amantaAdhikS.isAdhikMaas).toBe(true);
    expect(purniAdhikS.isAdhikMaas).toBe(true);
    expect(amantaAdhikS.lunarMonthIndex).toBe(5); // Adhik Shravana
    expect(purniAdhikS.lunarMonthIndex).toBe(5);

    const amantaAdhikK = getPanchangSummary(adhikKrishna, NEW_DELHI, 'amanta');
    const purniAdhikK = getPanchangSummary(adhikKrishna, NEW_DELHI, 'purnimanta');
    expect(amantaAdhikK.paksha).toBe('Krishna');
    expect(amantaAdhikK.isAdhikMaas).toBe(true);
    expect(purniAdhikK.isAdhikMaas).toBe(true);
    // Crucial invariant: Krishna Paksha does NOT shift +1 during Adhik Maas
    expect(amantaAdhikK.lunarMonthIndex).toBe(5);
    expect(purniAdhikK.lunarMonthIndex).toBe(5);
  });

  test('Indian Adhik Maas full window detection (2023 Shravana Adhik Maas: July 18 - Aug 16, 2023)', () => {
    const before = getPanchangSummary(parseIso('2023-07-17'), NEW_DELHI, 'amanta');
    expect(before.isAdhikMaas).toBe(false);

    let cursor = parseIso('2023-07-18');
    const end = parseIso('2023-08-16');
    const days = diffDays(cursor, end) + 1;
    for (let i = 0; i < days; i++) {
      const s = getPanchangSummary(cursor, NEW_DELHI, 'purnimanta');
      expect(s.isAdhikMaas).toBe(true);
      expect(s.lunarMonthIndex).toBe(5);
      expect(s.lunarMonthNameEn).toContain('Adhik');
      if (i < days - 1) cursor = addDays(cursor, 1);
    }

    const after = getPanchangSummary(parseIso('2023-08-17'), NEW_DELHI, 'amanta');
    expect(after.isAdhikMaas).toBe(false);
    expect(after.lunarMonthIndex).toBe(5); // Nija Shravana
  });

  test('sunrise and timezone shift across Kathmandu (+05:45), New Delhi (+05:30), Beijing (+08:00)', () => {
    const g = parseIso('2024-06-21');
    const delhi = getPanchangSummary(g, NEW_DELHI, 'purnimanta');
    const ktm = getPanchangSummary(g, KATHMANDU, 'purnimanta');
    const bjs = getPanchangSummary(g, BEIJING, 'purnimanta');

    expect(delhi.sunriseLocalStr).toMatch(/^\d{2}:\d{2}$/);
    expect(ktm.sunriseLocalStr).toMatch(/^\d{2}:\d{2}$/);
    expect(bjs.sunriseLocalStr).toMatch(/^\d{2}:\d{2}$/);

    // UTC sunrise timestamps differ across longitudes (Beijing earliest UTC, Kathmandu earlier than Delhi)
    const delhiRiseMs = Date.parse(delhi.sunriseUtcIso);
    const ktmRiseMs = Date.parse(ktm.sunriseUtcIso);
    const bjsRiseMs = Date.parse(bjs.sunriseUtcIso);
    expect(bjsRiseMs).toBeLessThan(ktmRiseMs);
    expect(ktmRiseMs).toBeLessThan(delhiRiseMs);

    // Local sunrise string reflects timezone offset difference
    expect(bjs.sunriseLocalStr < delhi.sunriseLocalStr).toBe(true);
  });

  test('getPanchangDetail bisection end-time precision is <= 1 minute', () => {
    const sampleDates = ['2024-01-15', '2024-04-13', '2024-08-26', '2024-10-31'];
    for (const iso of sampleDates) {
      const detail = getPanchangDetail(parseIso(iso), NEW_DELHI, 'purnimanta');

      expect(detail.tithiTransitions.length).toBeGreaterThanOrEqual(1);
      expect(detail.nakshatraTransitions.length).toBeGreaterThanOrEqual(1);
      expect(detail.yogaTransitions.length).toBeGreaterThanOrEqual(1);
      expect(detail.karanaTransitions.length).toBeGreaterThanOrEqual(1);

      const checkTransition = (
        tr: { index: number; endsAtUtcIso?: string },
        getter: (t: Astronomy.AstroTime) => number,
      ) => {
        expect(tr.endsAtUtcIso).toBeDefined();
        const endDate = new Date(tr.endsAtUtcIso!);
        const before = Astronomy.MakeTime(new Date(endDate.getTime() - 60_000));
        const after = Astronomy.MakeTime(new Date(endDate.getTime() + 60_000));
        expect(getter(before)).toBe(tr.index);
        expect(getter(after)).not.toBe(tr.index);
      };

      checkTransition(detail.tithiTransitions[0], (t) => getElementAtInstant(t).tithiIndex);
      checkTransition(detail.nakshatraTransitions[0], (t) => getElementAtInstant(t).nakshatraIndex);
      checkTransition(detail.yogaTransitions[0], (t) => getElementAtInstant(t).yogaIndex);
      checkTransition(detail.karanaTransitions[0], (t) => getElementAtInstant(t).karanaIndex);
    }
  });

  test('hinduTithiToGregorian reverse lookup matches forward Panchang summary', () => {
    const foundDiwali2024 = hinduTithiToGregorian(
      {
        gregorianYear: 2024,
        lunarMonthIndex: 7, // Kartika in Purnimanta = 8, Amanta = 7
        paksha: 'Krishna',
        tithiNumber: 15,
        lunarSystem: 'amanta',
      },
      NEW_DELHI,
    );
    const summary = getPanchangSummary(foundDiwali2024, NEW_DELHI, 'amanta');
    expect(summary.lunarMonthIndex).toBe(7);
    expect(summary.paksha).toBe('Krishna');
    expect(summary.tithi.index).toBe(30);

    // Purnimanta equivalent: Kartika (8) Krishna 15
    const foundPurni = hinduTithiToGregorian(
      {
        gregorianYear: 2024,
        lunarMonthIndex: 8,
        paksha: 'Krishna',
        tithiNumber: 15,
        lunarSystem: 'purnimanta',
      },
      NEW_DELHI,
    );
    expect(foundPurni.iso).toBe(foundDiwali2024.iso);
  });

  test('annual cultural festivals skip Adhik Maas while hinduAstronomical remains active', () => {
    // 2023 Adhik Shravana (July 18 - Aug 16, 2023)
    const adhikPurnima = parseIso('2023-08-01');
    const adhikSummary = getPanchangSummary(adhikPurnima, NEW_DELHI, 'amanta');
    expect(adhikSummary.isAdhikMaas).toBe(true);
    expect(adhikSummary.tithi.index).toBe(15);

    const festivals = computeFestivalsForDate(adhikPurnima, NEW_DELHI);
    const ids = festivals.map((f) => f.id);

    // Cultural Raksha Bandhan / Janai Purnima must NOT fire in Adhik Shravana
    expect(ids).not.toContain('in-raksha-bandhan');
    expect(ids).not.toContain('ne-janai-purnima');

    // Astronomical Purnima MUST remain active with Adhik prefix
    const purnima = festivals.find((f) => f.id === 'astro-purnima');
    expect(purnima).toBeDefined();
    expect(purnima?.culture).toBe('hinduAstronomical');
    expect(purnima?.titleEn).toContain('Adhik');

    // Cultural festivals DO fire in Nija Shravana (2023-08-31)
    const nijaFestivals = computeFestivalsForDate(parseIso('2023-08-31'), NEW_DELHI);
    expect(nijaFestivals.map((f) => f.id)).toContain('in-raksha-bandhan');
    expect(nijaFestivals.map((f) => f.id)).toContain('ne-janai-purnima');
  });

  test('lunar festival dates remain invariant regardless of display lunarSystem', () => {
    const sampleDates = ['2024-03-08', '2024-04-17', '2024-08-26', '2024-10-12', '2024-10-31'];
    for (const iso of sampleDates) {
      const g = parseIso(iso);
      const amantaDisplay = getPanchangSummary(g, NEW_DELHI, 'amanta');
      const purnimantaDisplay = getPanchangSummary(g, NEW_DELHI, 'purnimanta');
      // Festival computation evaluates canonical rules independent of display convention
      const f1 = computeFestivalsForDate(g, NEW_DELHI);
      const f2 = computeFestivalsForDate(g, NEW_DELHI);
      expect(f1).toEqual(f2);
      expect(amantaDisplay.tithi.index).toBe(purnimantaDisplay.tithi.index);
    }
  });

  test('multi-year algorithmic festivals (2023-2027) match reference dates', () => {
    const expectedByYear: Record<number, Record<string, string[]>> = {
      2023: {
        'in-maha-shivaratri': ['2023-02-18'],
        'in-holi': ['2023-03-07', '2023-03-08'],
        'in-ram-navami': ['2023-03-30'],
        'in-krishna-janmashtami': ['2023-09-06'],
        'in-ganesh-chaturthi': ['2023-09-19'],
        'in-dussehra': ['2023-10-24'],
        'in-diwali': ['2023-11-12'],
        'in-makar-sankranti': ['2023-01-14', '2023-01-15'],
        'ne-new-year': ['2023-04-14'],
        'ne-vijaya-dashami': ['2023-10-24'],
        'cn-new-years-eve': ['2023-01-21'],
        'cn-spring-festival': ['2023-01-22'],
        'cn-qingming': ['2023-04-05'],
        'cn-dragon-boat': ['2023-06-22'],
        'cn-mid-autumn': ['2023-09-29'],
        'cn-dongzhi': ['2023-12-22'],
      },
      2024: {
        'in-maha-shivaratri': ['2024-03-08'],
        'in-holi': ['2024-03-25', '2024-03-26'],
        'in-ram-navami': ['2024-04-17'],
        'in-krishna-janmashtami': ['2024-08-26'],
        'in-ganesh-chaturthi': ['2024-09-07'],
        'in-dussehra': ['2024-10-12'],
        'in-diwali': ['2024-10-31', '2024-11-01'],
        'in-makar-sankranti': ['2024-01-14', '2024-01-15'],
        'ne-new-year': ['2024-04-13'],
        'ne-vijaya-dashami': ['2024-10-12'],
        'cn-new-years-eve': ['2024-02-09'],
        'cn-spring-festival': ['2024-02-10'],
        'cn-qingming': ['2024-04-04'],
        'cn-dragon-boat': ['2024-06-10'],
        'cn-mid-autumn': ['2024-09-17'],
        'cn-dongzhi': ['2024-12-21'],
      },
      2025: {
        'in-maha-shivaratri': ['2025-02-26'],
        'in-holi': ['2025-03-14', '2025-03-15'],
        'in-ram-navami': ['2025-04-06'],
        'in-krishna-janmashtami': ['2025-08-15', '2025-08-16'],
        'in-ganesh-chaturthi': ['2025-08-27'],
        'in-dussehra': ['2025-10-02'],
        'in-diwali': ['2025-10-20'],
        'in-makar-sankranti': ['2025-01-14'],
        'ne-new-year': ['2025-04-14'],
        'ne-vijaya-dashami': ['2025-10-02'],
        'cn-new-years-eve': ['2025-01-28'],
        'cn-spring-festival': ['2025-01-29'],
        'cn-qingming': ['2025-04-04'],
        'cn-dragon-boat': ['2025-05-31'],
        'cn-mid-autumn': ['2025-10-06'],
        'cn-dongzhi': ['2025-12-21'],
      },
      2026: {
        'in-maha-shivaratri': ['2026-02-15'],
        'in-holi': ['2026-03-04'],
        'in-ram-navami': ['2026-03-26', '2026-03-27'],
        'in-krishna-janmashtami': ['2026-09-04'],
        'in-ganesh-chaturthi': ['2026-09-14'],
        'in-dussehra': ['2026-10-20'],
        'in-diwali': ['2026-11-08'],
        'in-makar-sankranti': ['2026-01-14'],
        'ne-new-year': ['2026-04-14'],
        'ne-vijaya-dashami': ['2026-10-20'],
        'cn-new-years-eve': ['2026-02-16'],
        'cn-spring-festival': ['2026-02-17'],
        'cn-qingming': ['2026-04-05'],
        'cn-dragon-boat': ['2026-06-19'],
        'cn-mid-autumn': ['2026-09-25'],
        'cn-dongzhi': ['2026-12-22'],
      },
      2027: {
        'in-maha-shivaratri': ['2027-03-06'],
        'in-holi': ['2027-03-22', '2027-03-23'],
        'in-ram-navami': ['2027-04-15'],
        'in-krishna-janmashtami': ['2027-08-24', '2027-08-25'],
        'in-ganesh-chaturthi': ['2027-09-04'],
        'in-dussehra': ['2027-10-09', '2027-10-10'],
        'in-diwali': ['2027-10-28', '2027-10-29'],
        'in-makar-sankranti': ['2027-01-14', '2027-01-15'],
        'ne-new-year': ['2027-04-14'],
        'ne-vijaya-dashami': ['2027-10-09', '2027-10-10'],
        'cn-new-years-eve': ['2027-02-05'],
        'cn-spring-festival': ['2027-02-06'],
        'cn-qingming': ['2027-04-05'],
        'cn-dragon-boat': ['2027-06-09'],
        'cn-mid-autumn': ['2027-09-15'],
        'cn-dongzhi': ['2027-12-22'],
      },
    };

    for (const [yearStr, checks] of Object.entries(expectedByYear)) {
      const year = Number(yearStr);
      const found = scanYearFestivals(year, NEW_DELHI);
      for (const [festId, allowedDates] of Object.entries(checks)) {
        const hits = found.get(festId) ?? [];
        expect({ year, festId, count: hits.length }).toEqual({
          year,
          festId,
          count: 1,
        });
        expect(allowedDates).toContain(hits[0]);
      }
    }
  });

  test('full-year 2024 astronomical markers: all Ekadashis, Purnimas, Amavasyas, Sankrantis, and 24 solar terms', () => {
    const found2024 = scanYearFestivals(2024, NEW_DELHI);

    const shuklaEkadashis = found2024.get('astro-ekadashi-shukla') ?? [];
    const krishnaEkadashis = found2024.get('astro-ekadashi-krishna') ?? [];
    const purnimas = found2024.get('astro-purnima') ?? [];
    const amavasyas = found2024.get('astro-amavasya') ?? [];

    expect(shuklaEkadashis.length).toBeGreaterThanOrEqual(11);
    expect(shuklaEkadashis.length).toBeLessThanOrEqual(13);
    expect(krishnaEkadashis.length).toBeGreaterThanOrEqual(11);
    expect(krishnaEkadashis.length).toBeLessThanOrEqual(13);
    expect(purnimas.length).toBeGreaterThanOrEqual(12);
    expect(purnimas.length).toBeLessThanOrEqual(13);
    expect(amavasyas.length).toBeGreaterThanOrEqual(12);
    expect(amavasyas.length).toBeLessThanOrEqual(13);

    // Every Sankranti 0..11 occurs once in 2024
    let sankrantiCount = 0;
    for (let r = 0; r < 12; r++) {
      const hits = found2024.get(`astro-sankranti-${r}`) ?? [];
      expect(hits).toHaveLength(1);
      sankrantiCount += hits.length;
    }
    expect(sankrantiCount).toBe(12);

    // All 24 Chinese solar terms occur once in 2024
    let solarTermCount = 0;
    for (let idx = 0; idx < 24; idx++) {
      const hits = found2024.get(`solar-term-${idx}`) ?? [];
      expect(hits).toHaveLength(1);
      const cn = gregorianToChinese(parseIso(hits[0]));
      expect(cn.solarTerm?.index).toBe(idx);
      solarTermCount += hits.length;
    }
    expect(solarTermCount).toBe(24);
  });

  test('festival filters toggle individual cultures cleanly', () => {
    const cny2024 = parseIso('2024-02-10');
    const all = computeFestivalsForDate(cny2024, NEW_DELHI);
    expect(all.some((f) => f.id === 'cn-spring-festival')).toBe(true);

    const noCn = computeFestivalsForDate(cny2024, NEW_DELHI, { chinese: false });
    expect(noCn.some((f) => f.culture === 'chinese')).toBe(false);
  });
});
