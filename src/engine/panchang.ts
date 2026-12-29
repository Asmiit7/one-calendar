import * as Astronomy from 'astronomy-engine';
import {
  ADHIK_MAAS_LABEL,
  getKaranaLabel,
  getTithiLabel,
  HINDU_LUNAR_MONTHS,
  KSHAYA_MAAS_LABEL,
  NAKSHATRAS_27,
  PAKSHA_LABELS,
  YOGAS_27,
} from '../data/labels';
import { addDaysUnchecked, isWithinSupportedRange, makeGregorianDate } from './gregorian';
import { gregorianToSaka } from './sakaSamvat';
import type {
  GregorianDate,
  HinduPanchangDetail,
  HinduPanchangSummary,
  LocationConfig,
  LunarSystem,
  Paksha,
  TimedPanchangElement,
} from './types';

const MS_PER_MIN = 60_000;
const MS_PER_DAY = 86_400_000;
const MAX_MONTH_CACHE_BUCKETS = 24;
const MAX_SUNRISE_CACHE_ENTRIES = 512;
const MAX_ELEMENT_CACHE_ENTRIES = 512;
const MAX_LUNAR_CYCLE_CACHE_ENTRIES = 64;
const MAX_DETAIL_CACHE_ENTRIES = 64;

export interface PanchangInstantElements {
  ayanamsaDeg: number;
  sunSiderealDeg: number;
  moonSiderealDeg: number;
  sunRashi: number; // 0..11 (0 = Mesha .. 11 = Meena)
  tithiIndex: number; // 1..30
  paksha: Paksha;
  tithiInPaksha: number; // 1..15
  nakshatraIndex: number; // 1..27
  yogaIndex: number; // 1..27
  karanaIndex: number; // 1..60
}

export interface SunriseSunsetResult {
  sunrise: Astronomy.AstroTime;
  sunset: Astronomy.AstroTime;
  sunriseLocalStr: string;
  sunsetLocalStr: string;
  polarFallback: boolean;
}

export interface HinduTithiQuery {
  gregorianYear?: number;
  sakaYear?: number;
  lunarYearGregOrSaka?: number;
  yearKind?: 'gregorian' | 'saka';
  lunarMonthIndex: number; // 1..12 (Chaitra=1 .. Phalguna=12)
  paksha: Paksha;
  tithiNumber: number; // 1..15
  lunarSystem: LunarSystem;
  preferAdhik?: boolean;
}

// Two-tier LRU month cache: key = `${year}-${month}|${locKey}|${lunarSystem}` -> Map<iso, HinduPanchangSummary>
const monthSummaryCache = new Map<string, Map<string, HinduPanchangSummary>>();
// Shared astronomy caches to eliminate redundant root-finding calls across month & festival calculations
const sunriseSunsetCache = new Map<string, SunriseSunsetResult>();
const elementCache = new Map<number, PanchangInstantElements>();
const lunarCycleCache: NewMoonBracket[] = [];
const detailCache = new Map<string, HinduPanchangDetail>();

function setBoundedMap<K, V>(map: Map<K, V>, key: K, value: V, maxSize: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

function norm360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getLocationKey(loc: LocationConfig): string {
  return `${loc.latitude.toFixed(4)},${loc.longitude.toFixed(4)},${Math.round(
    loc.elevationMeters,
  )},${Math.round(loc.utcOffsetMinutes)}`;
}

export function clearPanchangCache(): void {
  monthSummaryCache.clear();
  sunriseSunsetCache.clear();
  elementCache.clear();
  lunarCycleCache.length = 0;
  detailCache.clear();
}

export function computeLahiriAyanamsaDeg(t: Astronomy.AstroTime): number {
  const T = t.ut / 36525.0;
  return 23.853267 + (5028.796195 / 3600) * T + (1.105434 / 3600) * T * T;
}

export function getElementAtInstant(t: Astronomy.AstroTime): PanchangInstantElements {
  const cached = elementCache.get(t.ut);
  if (cached) return cached;

  const ayanamsaDeg = computeLahiriAyanamsaDeg(t);
  const sunTrop = Astronomy.SunPosition(t).elon;
  const moonTrop = Astronomy.EclipticGeoMoon(t).lon;
  const sunSiderealDeg = norm360(sunTrop - ayanamsaDeg);
  const moonSiderealDeg = norm360(moonTrop - ayanamsaDeg);

  const sunRashi = Math.floor(sunSiderealDeg / 30) % 12;
  const elongation = norm360(moonSiderealDeg - sunSiderealDeg);
  const tithiIndex = Math.min(30, Math.floor(elongation / 12) + 1);
  const paksha: Paksha = tithiIndex <= 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = ((tithiIndex - 1) % 15) + 1;

  const nakshatraWidth = 360 / 27;
  const nakshatraIndex = Math.min(27, Math.floor(moonSiderealDeg / nakshatraWidth) + 1);

  const yogaSum = norm360(moonSiderealDeg + sunSiderealDeg);
  const yogaIndex = Math.min(27, Math.floor(yogaSum / nakshatraWidth) + 1);

  const karanaIndex = Math.min(60, Math.floor(elongation / 6) + 1);

  const result: PanchangInstantElements = {
    ayanamsaDeg,
    sunSiderealDeg,
    moonSiderealDeg,
    sunRashi,
    tithiIndex,
    paksha,
    tithiInPaksha,
    nakshatraIndex,
    yogaIndex,
    karanaIndex,
  };
  setBoundedMap(elementCache, t.ut, result, MAX_ELEMENT_CACHE_ENTRIES);
  return result;
}

export function formatLocalTime(
  astroTime: Astronomy.AstroTime,
  baseGregorian: Pick<GregorianDate, 'year' | 'month' | 'day'>,
  utcOffsetMinutes: number,
  includeDayDelta = false,
): string {
  const roundedLocalMs =
    Math.round((astroTime.date.getTime() + utcOffsetMinutes * MS_PER_MIN) / MS_PER_MIN) *
    MS_PER_MIN;
  const dt = new Date(roundedLocalMs);
  const hhmm = `${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}`;

  if (!includeDayDelta) {
    return hhmm;
  }

  const baseEpochDay = Math.floor(
    Date.UTC(baseGregorian.year, baseGregorian.month - 1, baseGregorian.day) / MS_PER_DAY,
  );
  const targetEpochDay = Math.floor(roundedLocalMs / MS_PER_DAY);
  const delta = targetEpochDay - baseEpochDay;
  if (delta > 0) {
    return `+${delta}d ${hhmm}`;
  }
  if (delta < 0) {
    return `${delta}d ${hhmm}`;
  }
  return hhmm;
}

export function getSunriseSunset(
  g: Pick<GregorianDate, 'year' | 'month' | 'day'>,
  loc: LocationConfig,
): SunriseSunsetResult {
  const cacheKey = `${g.year}-${g.month}-${g.day}|${getLocationKey(loc)}`;
  const cached = sunriseSunsetCache.get(cacheKey);
  if (cached) return cached;

  const observer = new Astronomy.Observer(loc.latitude, loc.longitude, loc.elevationMeters);
  const localMidnightUtcMs =
    Date.UTC(g.year, g.month - 1, g.day, 0, 0, 0) - loc.utcOffsetMinutes * MS_PER_MIN;

  let polarFallback = false;
  let sunrise = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    +1,
    new Date(localMidnightUtcMs),
    1,
  );

  if (!sunrise) {
    polarFallback = true;
    sunrise = Astronomy.MakeTime(new Date(localMidnightUtcMs + 6 * 3_600_000));
  }

  let sunset = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, sunrise.date, 1);
  if (!sunset || sunset.ut <= sunrise.ut) {
    polarFallback = true;
    const fallbackMs = Math.max(
      localMidnightUtcMs + 18 * 3_600_000,
      sunrise.date.getTime() + 12 * 3_600_000,
    );
    sunset = Astronomy.MakeTime(new Date(fallbackMs));
  }

  const result: SunriseSunsetResult = {
    sunrise,
    sunset,
    sunriseLocalStr: formatLocalTime(sunrise, g, loc.utcOffsetMinutes, false),
    sunsetLocalStr: formatLocalTime(sunset, g, loc.utcOffsetMinutes, false),
    polarFallback,
  };
  setBoundedMap(sunriseSunsetCache, cacheKey, result, MAX_SUNRISE_CACHE_ENTRIES);
  return result;
}

interface NewMoonBracket {
  prevNm: Astronomy.AstroTime;
  nextNm: Astronomy.AstroTime;
  amantaMonthIndex: number; // 1..12
  isAdhikMaas: boolean;
  isKshayaMaas: boolean;
}

function findEnclosingNewMoons(instant: Astronomy.AstroTime): {
  prevNm: Astronomy.AstroTime;
  nextNm: Astronomy.AstroTime;
} {
  let prevNm = Astronomy.SearchMoonPhase(0, instant, -35);
  let nextNm = Astronomy.SearchMoonPhase(0, instant, +35);

  if (!prevNm || prevNm.ut > instant.ut) {
    prevNm = Astronomy.SearchMoonPhase(0, instant.AddDays(-1 / 24), -35);
  }
  if (!nextNm || nextNm.ut <= instant.ut) {
    nextNm = Astronomy.SearchMoonPhase(0, instant.AddDays(1 / 24), +35);
  }

  if (!prevNm || !nextNm) {
    throw new Error(`Failed to bracket New Moon around UT=${instant.ut}`);
  }

  // Guard against boundary ambiguity when a New Moon lands within seconds of sunrise
  if (Math.abs(nextNm.ut - prevNm.ut) < 1) {
    if (prevNm.ut <= instant.ut) {
      const shiftedNext = Astronomy.SearchMoonPhase(0, prevNm.AddDays(1 / 24), +35);
      if (shiftedNext) nextNm = shiftedNext;
    } else {
      nextNm = prevNm;
      const shiftedPrev = Astronomy.SearchMoonPhase(0, nextNm.AddDays(-1 / 24), -35);
      if (shiftedPrev) prevNm = shiftedPrev;
    }
  }

  return { prevNm, nextNm };
}

function analyzeLunarCycle(prevNm: Astronomy.AstroTime, nextNm: Astronomy.AstroTime): NewMoonBracket {
  const rPrev = getElementAtInstant(prevNm).sunRashi;
  const rNext = getElementAtInstant(nextNm).sunRashi;

  if (rPrev === rNext) {
    // Zero Sankrantis in this lunar month -> Adhik Maas
    return {
      prevNm,
      nextNm,
      amantaMonthIndex: ((rPrev + 1) % 12) + 1,
      isAdhikMaas: true,
      isKshayaMaas: false,
    };
  }

  const step = (rNext - rPrev + 12) % 12;
  if (step >= 2) {
    // Two Sankrantis in this lunar month -> Kshaya Maas
    return {
      prevNm,
      nextNm,
      amantaMonthIndex: ((rPrev + 2) % 12) + 1,
      isAdhikMaas: false,
      isKshayaMaas: true,
    };
  }

  return {
    prevNm,
    nextNm,
    amantaMonthIndex: ((rPrev + 1) % 12) + 1,
    isAdhikMaas: false,
    isKshayaMaas: false,
  };
}

function resolveLunarMonthForDisplay(
  bracket: NewMoonBracket,
  paksha: Paksha,
  lunarSystem: LunarSystem,
): {
  lunarMonthIndex: number;
  lunarMonthNameEn: string;
  lunarMonthNameHi: string;
  isAdhikMaas: boolean;
  isKshayaMaas: boolean;
} {
  let lunarMonthIndex = bracket.amantaMonthIndex;

  // Under Purnimanta, Krishna Paksha shifts by +1 ONLY when NOT Adhik Maas
  if (lunarSystem === 'purnimanta' && !bracket.isAdhikMaas && paksha === 'Krishna') {
    lunarMonthIndex = (bracket.amantaMonthIndex % 12) + 1;
  }

  const baseLabel = HINDU_LUNAR_MONTHS[lunarMonthIndex - 1];
  let lunarMonthNameEn = baseLabel.en;
  let lunarMonthNameHi = baseLabel.hi;

  if (bracket.isAdhikMaas) {
    lunarMonthNameEn = `${ADHIK_MAAS_LABEL.en} ${baseLabel.en}`;
    lunarMonthNameHi = `${ADHIK_MAAS_LABEL.hi} ${baseLabel.hi}`;
  } else if (bracket.isKshayaMaas) {
    lunarMonthNameEn = `${KSHAYA_MAAS_LABEL.en} ${baseLabel.en}`;
    lunarMonthNameHi = `${KSHAYA_MAAS_LABEL.hi} ${baseLabel.hi}`;
  }

  return {
    lunarMonthIndex,
    lunarMonthNameEn,
    lunarMonthNameHi,
    isAdhikMaas: bracket.isAdhikMaas,
    isKshayaMaas: bracket.isKshayaMaas,
  };
}

function makeElementSummary(
  elements: PanchangInstantElements,
): {
  tithi: TimedPanchangElement;
  nakshatra: TimedPanchangElement;
  yoga: TimedPanchangElement;
  karana: TimedPanchangElement;
} {
  const tithiLabel = getTithiLabel(elements.tithiIndex);
  const nakLabel = NAKSHATRAS_27[elements.nakshatraIndex - 1];
  const yogaLabel = YOGAS_27[elements.yogaIndex - 1];
  const karanaLabel = getKaranaLabel(elements.karanaIndex);

  return {
    tithi: { index: elements.tithiIndex, nameEn: tithiLabel.en, nameHi: tithiLabel.hi },
    nakshatra: { index: elements.nakshatraIndex, nameEn: nakLabel.en, nameHi: nakLabel.hi },
    yoga: { index: elements.yogaIndex, nameEn: yogaLabel.en, nameHi: yogaLabel.hi },
    karana: { index: elements.karanaIndex, nameEn: karanaLabel.en, nameHi: karanaLabel.hi },
  };
}

function getEnclosingLunarCycle(instant: Astronomy.AstroTime): NewMoonBracket {
  for (let i = lunarCycleCache.length - 1; i >= 0; i--) {
    const entry = lunarCycleCache[i];
    if (entry.prevNm.ut <= instant.ut && instant.ut < entry.nextNm.ut) {
      return entry;
    }
  }
  const { prevNm, nextNm } = findEnclosingNewMoons(instant);
  const bracket = analyzeLunarCycle(prevNm, nextNm);
  if (lunarCycleCache.length >= MAX_LUNAR_CYCLE_CACHE_ENTRIES) {
    lunarCycleCache.shift();
  }
  lunarCycleCache.push(bracket);
  return bracket;
}

function computePanchangSummaryUncached(
  g: GregorianDate,
  loc: LocationConfig,
  lunarSystem: LunarSystem,
): HinduPanchangSummary {
  const saka = gregorianToSaka(g);
  const { sunrise, sunset, sunriseLocalStr, sunsetLocalStr } = getSunriseSunset(g, loc);
  const elements = getElementAtInstant(sunrise);

  const bracket = getEnclosingLunarCycle(sunrise);
  const monthInfo = resolveLunarMonthForDisplay(bracket, elements.paksha, lunarSystem);

  const { tithi, nakshatra, yoga, karana } = makeElementSummary(elements);

  return {
    saka,
    sunriseUtcIso: sunrise.date.toISOString(),
    sunsetUtcIso: sunset.date.toISOString(),
    sunriseLocalStr,
    sunsetLocalStr,
    lunarSystem,
    lunarMonthIndex: monthInfo.lunarMonthIndex,
    lunarMonthNameEn: monthInfo.lunarMonthNameEn,
    lunarMonthNameHi: monthInfo.lunarMonthNameHi,
    isAdhikMaas: monthInfo.isAdhikMaas,
    isKshayaMaas: monthInfo.isKshayaMaas,
    paksha: elements.paksha,
    pakshaHi: PAKSHA_LABELS[elements.paksha].shortHi,
    tithi,
    nakshatra,
    yoga,
    karana,
    ayanamsaDeg: elements.ayanamsaDeg,
  };
}

export function getPanchangSummary(
  g: GregorianDate,
  loc: LocationConfig,
  lunarSystem: LunarSystem = 'purnimanta',
): HinduPanchangSummary {
  const locKey = getLocationKey(loc);
  const bucketKey = `${g.year}-${g.month}|${locKey}|${lunarSystem}`;

  let bucket = monthSummaryCache.get(bucketKey);
  if (bucket) {
    // Touch LRU order
    monthSummaryCache.delete(bucketKey);
    monthSummaryCache.set(bucketKey, bucket);
    const hit = bucket.get(g.iso);
    if (hit) return hit;
  } else {
    bucket = new Map<string, HinduPanchangSummary>();
    if (monthSummaryCache.size >= MAX_MONTH_CACHE_BUCKETS) {
      const oldestKey = monthSummaryCache.keys().next().value;
      if (oldestKey !== undefined) {
        monthSummaryCache.delete(oldestKey);
      }
    }
    monthSummaryCache.set(bucketKey, bucket);
  }

  const summary = computePanchangSummaryUncached(g, loc, lunarSystem);
  bucket.set(g.iso, summary);
  return summary;
}

function findElementEndTime(
  start: Astronomy.AstroTime,
  targetIdx: number,
  getIndex: (t: Astronomy.AstroTime) => number,
  maxHours = 48,
): Astronomy.AstroTime {
  const stepDays = 2 / 24; // 2 hours (well below shortest Karana ~5h)
  const maxSteps = Math.ceil(maxHours / 2);

  let lo = start;
  let hi = start;
  let found = false;

  for (let s = 1; s <= maxSteps; s++) {
    const probe = start.AddDays(s * stepDays);
    if (getIndex(probe) !== targetIdx) {
      hi = probe;
      found = true;
      break;
    }
    lo = probe;
  }

  if (!found) {
    return start.AddDays(maxHours / 24);
  }

  // 16-iteration bisection: 2h / 2^16 ~= 0.11s precision (well under 1 minute)
  for (let iter = 0; iter < 16; iter++) {
    const midUt = 0.5 * (lo.ut + hi.ut);
    const mid = new Astronomy.AstroTime(midUt);
    if (getIndex(mid) === targetIdx) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return hi;
}

function collectTransitions(
  sunrise: Astronomy.AstroTime,
  nextSunrise: Astronomy.AstroTime,
  baseGregorian: GregorianDate,
  utcOffsetMinutes: number,
  getIndex: (t: Astronomy.AstroTime) => number,
  getLabel: (idx: number) => { en: string; hi: string },
): TimedPanchangElement[] {
  const list: TimedPanchangElement[] = [];
  let cursor = sunrise;

  // Safety cap of 8 transitions within one civil day (covers at most ~4 Karanas)
  for (let guard = 0; guard < 8; guard++) {
    const idx = getIndex(cursor);
    const endTime = findElementEndTime(cursor, idx, getIndex, 48);
    const label = getLabel(idx);

    list.push({
      index: idx,
      nameEn: label.en,
      nameHi: label.hi,
      endsAtUtcIso: endTime.date.toISOString(),
      endsAtLocalStr: formatLocalTime(endTime, baseGregorian, utcOffsetMinutes, true),
    });

    if (endTime.ut >= nextSunrise.ut) {
      break;
    }
    // Step 1 second past the transition boundary
    cursor = new Astronomy.AstroTime(endTime.ut + 1 / 86_400);
  }

  return list;
}

export function getPanchangDetail(
  g: GregorianDate,
  loc: LocationConfig,
  lunarSystem: LunarSystem = 'purnimanta',
): HinduPanchangDetail {
  const detailKey = `${g.iso}|${getLocationKey(loc)}|${lunarSystem}`;
  const cachedDetail = detailCache.get(detailKey);
  if (cachedDetail) return cachedDetail;

  const summary = getPanchangSummary(g, loc, lunarSystem);
  const sunrise = Astronomy.MakeTime(new Date(summary.sunriseUtcIso));
  const nextDay = addDaysUnchecked(g, 1);
  const nextSunrise = getSunriseSunset(nextDay, loc).sunrise;

  const tithiTransitions = collectTransitions(
    sunrise,
    nextSunrise,
    g,
    loc.utcOffsetMinutes,
    (t) => getElementAtInstant(t).tithiIndex,
    getTithiLabel,
  );
  const nakshatraTransitions = collectTransitions(
    sunrise,
    nextSunrise,
    g,
    loc.utcOffsetMinutes,
    (t) => getElementAtInstant(t).nakshatraIndex,
    (idx) => {
      const l = NAKSHATRAS_27[idx - 1];
      return { en: l.en, hi: l.hi };
    },
  );
  const yogaTransitions = collectTransitions(
    sunrise,
    nextSunrise,
    g,
    loc.utcOffsetMinutes,
    (t) => getElementAtInstant(t).yogaIndex,
    (idx) => {
      const l = YOGAS_27[idx - 1];
      return { en: l.en, hi: l.hi };
    },
  );
  const karanaTransitions = collectTransitions(
    sunrise,
    nextSunrise,
    g,
    loc.utcOffsetMinutes,
    (t) => getElementAtInstant(t).karanaIndex,
    getKaranaLabel,
  );

  const detail: HinduPanchangDetail = {
    ...summary,
    tithi: tithiTransitions[0] ?? summary.tithi,
    nakshatra: nakshatraTransitions[0] ?? summary.nakshatra,
    yoga: yogaTransitions[0] ?? summary.yoga,
    karana: karanaTransitions[0] ?? summary.karana,
    tithiTransitions,
    nakshatraTransitions,
    yogaTransitions,
    karanaTransitions,
  };
  setBoundedMap(detailCache, detailKey, detail, MAX_DETAIL_CACHE_ENTRIES);
  return detail;
}

/**
 * Reverse lookup: finds the Gregorian date corresponding to a Hindu lunar Tithi.
 */
export function hinduTithiToGregorian(
  query: HinduTithiQuery,
  loc: LocationConfig,
): GregorianDate {
  const { lunarMonthIndex, paksha, tithiNumber, lunarSystem, preferAdhik = false } = query;
  if (!Number.isInteger(lunarMonthIndex) || lunarMonthIndex < 1 || lunarMonthIndex > 12) {
    throw new RangeError(`Invalid Hindu lunar month index (1..12): ${lunarMonthIndex}`);
  }
  if (!Number.isInteger(tithiNumber) || tithiNumber < 1 || tithiNumber > 15) {
    throw new RangeError(`Invalid Hindu tithi number (1..15): ${tithiNumber}`);
  }

  let baseGregYear: number;
  if (query.sakaYear !== undefined) {
    baseGregYear = query.sakaYear + 78;
  } else if (query.gregorianYear !== undefined) {
    baseGregYear = query.gregorianYear;
  } else if (query.lunarYearGregOrSaka !== undefined) {
    baseGregYear =
      query.yearKind === 'saka' ? query.lunarYearGregOrSaka + 78 : query.lunarYearGregOrSaka;
  } else {
    throw new RangeError('Hindu Tithi query requires gregorianYear, sakaYear, or lunarYearGregOrSaka');
  }

  const targetTithiIndex = paksha === 'Shukla' ? tithiNumber : 15 + tithiNumber;

  // Map requested display (lunarMonthIndex, paksha) to canonical Amanta month index
  const canonicalAmantaMonth =
    lunarSystem === 'purnimanta' && paksha === 'Krishna'
      ? lunarMonthIndex === 1
        ? 12
        : lunarMonthIndex - 1
      : lunarMonthIndex;

  // Collect enclosing New Moon cycles from ~Feb 1 of baseGregYear through ~May 15 of baseGregYear+1
  const scanStart = Astronomy.MakeTime(new Date(Date.UTC(baseGregYear, 1, 1)));
  const scanEnd = Astronomy.MakeTime(new Date(Date.UTC(baseGregYear + 1, 4, 15)));

  const allCycles: NewMoonBracket[] = [];
  let nm = Astronomy.SearchMoonPhase(0, scanStart, +35);
  while (nm && nm.ut < scanEnd.ut) {
    const nextNm = Astronomy.SearchMoonPhase(0, nm.AddDays(1), +35);
    if (!nextNm) break;
    allCycles.push(analyzeLunarCycle(nm, nextNm));
    nm = nextNm;
  }

  // Anchor the Hindu year at the first Chaitra cycle (amantaMonthIndex === 1) in baseGregYear
  const firstChaitraIdx = allCycles.findIndex((c) => c.amantaMonthIndex === 1);
  let cycles: NewMoonBracket[];
  if (firstChaitraIdx >= 0) {
    // Include one cycle prior ONLY for Purnimanta Chaitra Krishna (falls just before Chaitra Shukla 1)
    const startIdx =
      lunarSystem === 'purnimanta' && lunarMonthIndex === 1 && paksha === 'Krishna'
        ? Math.max(0, firstChaitraIdx - 1)
        : firstChaitraIdx;
    // Stop before the next year's Nija Chaitra cycle
    const nextYearChaitraIdx = allCycles.findIndex(
      (c, idx) => idx > firstChaitraIdx && c.amantaMonthIndex === 1 && !c.isAdhikMaas,
    );
    const endIdx = nextYearChaitraIdx > startIdx ? nextYearChaitraIdx : allCycles.length;
    cycles = allCycles.slice(startIdx, endIdx);
  } else {
    cycles = allCycles;
  }

  // Filter cycles matching the canonical Amanta month
  const matchingCycles = cycles.filter((c) => {
    // In Purnimanta Krishna Paksha during Adhik Maas, Krishna Paksha does NOT shift by +1,
    // so Adhik month X Krishna matches lunarMonthIndex === X (not X+1).
    if (lunarSystem === 'purnimanta' && paksha === 'Krishna' && c.isAdhikMaas) {
      return c.amantaMonthIndex === lunarMonthIndex;
    }
    return c.amantaMonthIndex === canonicalAmantaMonth;
  });

  if (matchingCycles.length === 0) {
    throw new RangeError(
      `No lunar cycle found for month ${lunarMonthIndex} (${paksha}) in year ${baseGregYear}`,
    );
  }

  let chosen = matchingCycles[0];
  if (matchingCycles.length > 1) {
    const adhik = matchingCycles.find((c) => c.isAdhikMaas);
    const nija = matchingCycles.find((c) => !c.isAdhikMaas);
    if (preferAdhik && adhik) {
      chosen = adhik;
    } else if (nija) {
      chosen = nija;
    }
  }

  // Scan the ~30 days inside [chosen.prevNm - 1d, chosen.nextNm + 2d]
  const startUtc = chosen.prevNm.date;
  const startRaw = {
    year: startUtc.getUTCFullYear(),
    month: startUtc.getUTCMonth() + 1,
    day: startUtc.getUTCDate(),
  };

  let fallbackSameDayHit: GregorianDate | null = null;

  for (let offset = -1; offset <= 32; offset++) {
    const raw = addDaysUnchecked(startRaw, offset);
    if (!isWithinSupportedRange(raw.year, raw.month, raw.day)) continue;
    const g = makeGregorianDate(raw.year, raw.month, raw.day);
    const summary = getPanchangSummary(g, loc, lunarSystem);

    if (
      summary.lunarMonthIndex === lunarMonthIndex &&
      summary.isAdhikMaas === chosen.isAdhikMaas &&
      summary.tithi.index === targetTithiIndex
    ) {
      return g;
    }

    // Fallback in case target tithi is Kshaya (skipped at sunrise)
    if (
      !fallbackSameDayHit &&
      summary.lunarMonthIndex === lunarMonthIndex &&
      summary.isAdhikMaas === chosen.isAdhikMaas
    ) {
      const detail = getPanchangDetail(g, loc, lunarSystem);
      if (detail.tithiTransitions.some((t) => t.index === targetTithiIndex)) {
        fallbackSameDayHit = g;
      }
    }
  }

  if (fallbackSameDayHit) {
    return fallbackSameDayHit;
  }

  throw new RangeError(
    `Could not locate Tithi ${paksha} ${tithiNumber} of month ${lunarMonthIndex} in ${baseGregYear}`,
  );
}
