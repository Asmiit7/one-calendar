import * as Astronomy from 'astronomy-engine';
import { addDaysUnchecked } from './gregorian';
import { gregorianToChinese, gregorianToChineseUnchecked } from './chineseLunar';
import { gregorianToBs } from './nepaliBS';
import {
  getElementAtInstant,
  getPanchangSummary,
  getSunriseSunset,
} from './panchang';
import type {
  ChineseLunarDate,
  FestivalFilters,
  FestivalItem,
  GregorianDate,
  HinduPanchangSummary,
  LocationConfig,
  NepaliBSDate,
} from './types';
import { DEFAULT_FESTIVAL_FILTERS } from './types';

const RASHI_NAMES: readonly { en: string; hi: string }[] = [
  { en: 'Mesha', hi: 'मेष' },
  { en: 'Vrishabha', hi: 'वृषभ' },
  { en: 'Mithuna', hi: 'मिथुन' },
  { en: 'Karka', hi: 'कर्क' },
  { en: 'Simha', hi: 'सिंह' },
  { en: 'Kanya', hi: 'कन्या' },
  { en: 'Tula', hi: 'तुला' },
  { en: 'Vrishchika', hi: 'वृश्चिक' },
  { en: 'Dhanu', hi: 'धनु' },
  { en: 'Makara', hi: 'मकर' },
  { en: 'Kumbha', hi: 'कुम्भ' },
  { en: 'Meena', hi: 'मीन' },
];

type MuhuratWindow = 'madhyahna' | 'aparahna' | 'pradosh' | 'nishita';

function getMuhuratBounds(
  g: Pick<GregorianDate, 'year' | 'month' | 'day'>,
  loc: LocationConfig,
  windowType: MuhuratWindow,
): { start: Astronomy.AstroTime; mid: Astronomy.AstroTime; end: Astronomy.AstroTime } {
  const { sunrise, sunset } = getSunriseSunset(g, loc);

  if (windowType === 'madhyahna') {
    const daySpan = sunset.ut - sunrise.ut;
    return {
      start: new Astronomy.AstroTime(sunrise.ut + 0.4 * daySpan),
      mid: new Astronomy.AstroTime(sunrise.ut + 0.5 * daySpan),
      end: new Astronomy.AstroTime(sunrise.ut + 0.6 * daySpan),
    };
  }

  if (windowType === 'aparahna') {
    const daySpan = sunset.ut - sunrise.ut;
    return {
      start: new Astronomy.AstroTime(sunrise.ut + 0.6 * daySpan),
      mid: new Astronomy.AstroTime(sunrise.ut + 0.7 * daySpan),
      end: new Astronomy.AstroTime(sunrise.ut + 0.8 * daySpan),
    };
  }

  if (windowType === 'pradosh') {
    const mins144 = 144 / 1440;
    const mins72 = 72 / 1440;
    return {
      start: sunset,
      mid: new Astronomy.AstroTime(sunset.ut + mins72),
      end: new Astronomy.AstroTime(sunset.ut + mins144),
    };
  }

  // Nishita: 48-minute window centered at local astronomical midnight (midpoint of sunset and next sunrise)
  const nextG = addDaysUnchecked(g, 1);
  const nextSunrise = getSunriseSunset(nextG, loc).sunrise;
  const midUt = 0.5 * (sunset.ut + nextSunrise.ut);
  const mins24 = 24 / 1440;
  return {
    start: new Astronomy.AstroTime(midUt - mins24),
    mid: new Astronomy.AstroTime(midUt),
    end: new Astronomy.AstroTime(midUt + mins24),
  };
}

function isTithiSkippedBetween(
  tPrev: number,
  tCur: number,
  targetTithiIndex: number,
): boolean {
  if (tPrev < tCur) {
    return targetTithiIndex > tPrev && targetTithiIndex < tCur;
  }
  if (tPrev > tCur) {
    // Wrap around 30 -> 1
    return targetTithiIndex > tPrev || targetTithiIndex < tCur;
  }
  return false;
}

function matchesMuhuratWindowDirect(
  g: GregorianDate,
  loc: LocationConfig,
  targetTithiIndex: number,
  windowType: MuhuratWindow,
): boolean {
  const cur = getMuhuratBounds(g, loc, windowType);
  const atMid = getElementAtInstant(cur.mid).tithiIndex === targetTithiIndex;
  const prevG = addDaysUnchecked(g, -1);
  const prev = getMuhuratBounds(prevG, loc, windowType);
  const atPrevMid = getElementAtInstant(prev.mid).tithiIndex === targetTithiIndex;

  if (atMid) {
    return !atPrevMid;
  }
  if (atPrevMid) {
    return false;
  }

  // Handle short tithi touching [start, mid] or [mid, end] without covering consecutive midpoints
  const atEnd = getElementAtInstant(cur.end).tithiIndex === targetTithiIndex;
  const atStart =
    getElementAtInstant(cur.start).tithiIndex === targetTithiIndex &&
    getElementAtInstant(prev.end).tithiIndex !== targetTithiIndex;

  if (atStart || atEnd) {
    const nextG = addDaysUnchecked(g, 1);
    const next = getMuhuratBounds(nextG, loc, windowType);
    const atNextMid = getElementAtInstant(next.mid).tithiIndex === targetTithiIndex;
    if (!atNextMid) {
      return true;
    }
  }

  return false;
}

function matchesMuhuratTithi(
  g: GregorianDate,
  loc: LocationConfig,
  targetTithiIndex: number,
  windowType: MuhuratWindow,
): boolean {
  if (matchesMuhuratWindowDirect(g, loc, targetTithiIndex, windowType)) {
    return true;
  }

  // Handle short tithis that start after yesterday's Muhurat end and end before today's Muhurat start
  const prevG = addDaysUnchecked(g, -1);
  const prev = getMuhuratBounds(prevG, loc, windowType);
  const cur = getMuhuratBounds(g, loc, windowType);
  const tPrev = getElementAtInstant(prev.end).tithiIndex;
  const tCur = getElementAtInstant(cur.start).tithiIndex;

  if (
    isTithiSkippedBetween(tPrev, tCur, targetTithiIndex) &&
    !matchesMuhuratWindowDirect(prevG, loc, targetTithiIndex, windowType)
  ) {
    return true;
  }

  return false;
}

function matchesUdayaTithi(
  amantaToday: HinduPanchangSummary,
  g: GregorianDate,
  loc: LocationConfig,
  targetTithiIndex: number,
  getPrevSunriseTithi?: () => number,
  getNextSunriseTithi?: () => number,
): boolean {
  const todayTithi = amantaToday.tithi.index;
  if (todayTithi === targetTithiIndex) {
    const prevTithi = getPrevSunriseTithi
      ? getPrevSunriseTithi()
      : getElementAtInstant(getSunriseSunset(addDaysUnchecked(g, -1), loc).sunrise).tithiIndex;
    return prevTithi !== targetTithiIndex;
  }
  // Check if targetTithiIndex was Kshaya (skipped between today's sunrise and tomorrow's sunrise)
  const tomorrowTithi = getNextSunriseTithi
    ? getNextSunriseTithi()
    : getElementAtInstant(getSunriseSunset(addDaysUnchecked(g, 1), loc).sunrise).tithiIndex;

  if (todayTithi < tomorrowTithi) {
    return targetTithiIndex > todayTithi && targetTithiIndex < tomorrowTithi;
  }
  if (todayTithi > tomorrowTithi) {
    // Wrap around 30 -> 1
    return targetTithiIndex > todayTithi || targetTithiIndex < tomorrowTithi;
  }
  return false;
}

export interface ComputeFestivalsContext {
  gregorian: GregorianDate;
  nepali?: NepaliBSDate;
  chinese?: ChineseLunarDate;
  amantaPanchang?: HinduPanchangSummary;
}

export function computeFestivalsForDate(
  g: GregorianDate,
  loc: LocationConfig,
  filters: Partial<FestivalFilters> = DEFAULT_FESTIVAL_FILTERS,
  ctx?: Partial<ComputeFestivalsContext>,
): FestivalItem[] {
  const activeFilters: FestivalFilters = {
    ...DEFAULT_FESTIVAL_FILTERS,
    ...filters,
  };

  const results: FestivalItem[] = [];

  const needHindu =
    activeFilters.nepali || activeFilters.indian || activeFilters.hinduAstronomical;
  const nepali =
    ctx?.nepali ?? (activeFilters.nepali ? gregorianToBs(g) : undefined);
  const amanta =
    ctx?.amantaPanchang ?? (needHindu ? getPanchangSummary(g, loc, 'amanta') : undefined);
  const chinese =
    ctx?.chinese ??
    (activeFilters.chinese || activeFilters.solarTerm ? gregorianToChinese(g) : undefined);

  // Lazy caches for adjacent-day sunrise astronomy so Sankranti and Udaya/Kshaya tithi checks
  // compute yesterday's / tomorrow's sunrise at most once and skip yesterday when unnecessary.
  let cachedPrevTithi: number | null = null;
  const getPrevSunriseTithi = (): number => {
    if (cachedPrevTithi === null) {
      const prevSunrise = getSunriseSunset(addDaysUnchecked(g, -1), loc).sunrise;
      cachedPrevTithi = getElementAtInstant(prevSunrise).tithiIndex;
    }
    return cachedPrevTithi;
  };

  let cachedNextSunriseElem: ReturnType<typeof getElementAtInstant> | null = null;
  const getNextSunriseElem = () => {
    if (cachedNextSunriseElem === null) {
      const nextSunrise = getSunriseSunset(addDaysUnchecked(g, 1), loc).sunrise;
      cachedNextSunriseElem = getElementAtInstant(nextSunrise);
    }
    return cachedNextSunriseElem;
  };
  const getNextSunriseTithi = (): number => getNextSunriseElem().tithiIndex;

  // Determine Sankranti (Sun Rashi change between today's sunrise and tomorrow's sunrise)
  let sankrantiRashi: number | null = null;
  if (amanta && (activeFilters.indian || activeFilters.hinduAstronomical)) {
    const todaySunrise = Astronomy.MakeTime(new Date(amanta.sunriseUtcIso));
    const rToday = getElementAtInstant(todaySunrise).sunRashi;
    const rNext = getNextSunriseElem().sunRashi;
    if (rToday !== rNext) {
      sankrantiRashi = rNext;
    }
  }

  // 1. Nepali Festivals
  if (activeFilters.nepali && nepali && amanta) {
    if (nepali.month === 1 && nepali.day === 1) {
      results.push({
        id: 'ne-new-year',
        culture: 'nepali',
        titleEn: 'Nepali New Year',
        titleNative: 'नयाँ वर्ष',
        isPublicHolidayHint: true,
      });
    }
    if (nepali.month === 6 && nepali.day === 3 && nepali.year >= 2072) {
      results.push({
        id: 'ne-constitution-day',
        culture: 'nepali',
        titleEn: 'Constitution Day',
        titleNative: 'संविधान दिवस',
        isPublicHolidayHint: true,
      });
    }
    if (nepali.month === 10 && nepali.day === 1) {
      results.push({
        id: 'ne-maghe-sankranti',
        culture: 'nepali',
        titleEn: 'Maghe Sankranti',
        titleNative: 'माघे संक्रान्ति',
        isPublicHolidayHint: true,
      });
    }
    if (nepali.month === 11 && nepali.day === 7 && nepali.year >= 2008) {
      results.push({
        id: 'ne-democracy-day',
        culture: 'nepali',
        titleEn: 'Democracy Day',
        titleNative: 'प्रजातन्त्र दिवस',
        isPublicHolidayHint: true,
      });
    }

    // Annual Nepali lunar festivals (skipped during Adhik Maas; canonical Amanta rules)
    if (!amanta.isAdhikMaas) {
      const m = amanta.lunarMonthIndex;

      if (m === 2 && matchesUdayaTithi(amanta, g, loc, 15, getPrevSunriseTithi, getNextSunriseTithi)) {
        results.push({
          id: 'ne-buddha-jayanti',
          culture: 'nepali',
          titleEn: 'Buddha Jayanti',
          titleNative: 'बुद्ध जयन्ती',
          isPublicHolidayHint: true,
        });
      }

      if (m === 5 && matchesUdayaTithi(amanta, g, loc, 15, getPrevSunriseTithi, getNextSunriseTithi)) {
        results.push({
          id: 'ne-janai-purnima',
          culture: 'nepali',
          titleEn: 'Janai Purnima',
          titleNative: 'जनै पूर्णिमा',
          isPublicHolidayHint: true,
        });
      }

      if (m === 5 && matchesMuhuratTithi(g, loc, 23, 'nishita')) {
        results.push({
          id: 'ne-krishna-janmashtami',
          culture: 'nepali',
          titleEn: 'Krishna Janmashtami',
          titleNative: 'कृष्ण जन्माष्टमी',
          isPublicHolidayHint: true,
        });
      }

      if (m === 6 && matchesUdayaTithi(amanta, g, loc, 3, getPrevSunriseTithi, getNextSunriseTithi)) {
        results.push({
          id: 'ne-haritalika-teej',
          culture: 'nepali',
          titleEn: 'Haritalika Teej',
          titleNative: 'हरितालिका तीज',
        });
      }

      if (m === 7) {
        if (matchesUdayaTithi(amanta, g, loc, 1, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'ne-ghatasthapana',
            culture: 'nepali',
            titleEn: 'Ghatasthapana (Dashain)',
            titleNative: 'घटस्थापना',
            isPublicHolidayHint: true,
          });
        }
        if (matchesUdayaTithi(amanta, g, loc, 7, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'ne-fulpati',
            culture: 'nepali',
            titleEn: 'Fulpati (Dashain)',
            titleNative: 'फूलपाती',
            isPublicHolidayHint: true,
          });
        }
        if (matchesUdayaTithi(amanta, g, loc, 8, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'ne-maha-ashtami',
            culture: 'nepali',
            titleEn: 'Maha Ashtami (Dashain)',
            titleNative: 'महाष्टमी',
            isPublicHolidayHint: true,
          });
        }
        if (matchesUdayaTithi(amanta, g, loc, 9, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'ne-maha-navami',
            culture: 'nepali',
            titleEn: 'Maha Navami (Dashain)',
            titleNative: 'महानवमी',
            isPublicHolidayHint: true,
          });
        }
        if (matchesMuhuratTithi(g, loc, 10, 'aparahna')) {
          results.push({
            id: 'ne-vijaya-dashami',
            culture: 'nepali',
            titleEn: 'Vijaya Dashami (Dashain)',
            titleNative: 'विजया दशमी',
            isPublicHolidayHint: true,
          });
        }
        if (matchesMuhuratTithi(g, loc, 28, 'pradosh')) {
          results.push({
            id: 'ne-kaag-tihar',
            culture: 'nepali',
            titleEn: 'Kaag Tihar',
            titleNative: 'काग तिहार',
          });
        }
        if (matchesUdayaTithi(amanta, g, loc, 29, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'ne-kukur-tihar',
            culture: 'nepali',
            titleEn: 'Kukur Tihar',
            titleNative: 'कुकुर तिहार',
          });
        }
        if (matchesMuhuratTithi(g, loc, 30, 'pradosh')) {
          results.push({
            id: 'ne-tihar-laxmi-puja',
            culture: 'nepali',
            titleEn: 'Tihar Laxmi Puja',
            titleNative: 'लक्ष्मी पूजा',
            isPublicHolidayHint: true,
          });
        }
      }

      if (m === 8) {
        if (matchesUdayaTithi(amanta, g, loc, 1, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'ne-govardhan-puja',
            culture: 'nepali',
            titleEn: 'Govardhan Puja / Gai Tihar',
            titleNative: 'गोवर्धन पूजा',
            isPublicHolidayHint: true,
          });
        }
        if (matchesUdayaTithi(amanta, g, loc, 2, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'ne-bhai-tika',
            culture: 'nepali',
            titleEn: 'Bhai Tika (Tihar)',
            titleNative: 'भाइ टीका',
            isPublicHolidayHint: true,
          });
        }
      }

      if (m === 11 && matchesMuhuratTithi(g, loc, 29, 'nishita')) {
        results.push({
          id: 'ne-maha-shivaratri',
          culture: 'nepali',
          titleEn: 'Maha Shivaratri',
          titleNative: 'महाशिवरात्रि',
          isPublicHolidayHint: true,
        });
      }

      if (m === 12 && matchesUdayaTithi(amanta, g, loc, 15, getPrevSunriseTithi, getNextSunriseTithi)) {
        results.push({
          id: 'ne-fagu-purnima',
          culture: 'nepali',
          titleEn: 'Fagu Purnima (Holi)',
          titleNative: 'फागु पूर्णिमा',
          isPublicHolidayHint: true,
        });
      }
    }
  }

  // 2. Indian Festivals
  if (activeFilters.indian && amanta) {
    if (g.month === 1 && g.day === 26 && g.year >= 1950) {
      results.push({
        id: 'in-republic-day',
        culture: 'indian',
        titleEn: 'Republic Day',
        titleNative: 'गणतंत्र दिवस',
        isPublicHolidayHint: true,
      });
    }
    if (g.month === 8 && g.day === 15 && g.year >= 1947) {
      results.push({
        id: 'in-independence-day',
        culture: 'indian',
        titleEn: 'Independence Day',
        titleNative: 'स्वतंत्रता दिवस',
        isPublicHolidayHint: true,
      });
    }
    if (g.month === 10 && g.day === 2) {
      results.push({
        id: 'in-gandhi-jayanti',
        culture: 'indian',
        titleEn: 'Gandhi Jayanti',
        titleNative: 'गांधी जयंती',
        isPublicHolidayHint: true,
      });
    }

    if (sankrantiRashi === 9) {
      results.push({
        id: 'in-makar-sankranti',
        culture: 'indian',
        titleEn: 'Makar Sankranti / Pongal',
        titleNative: 'मकर संक्रान्ति',
        isPublicHolidayHint: true,
      });
    }

    // Annual Indian lunar festivals (skipped during Adhik Maas; canonical Amanta rules)
    if (!amanta.isAdhikMaas) {
      const m = amanta.lunarMonthIndex;

      if (m === 1) {
        if (matchesUdayaTithi(amanta, g, loc, 1, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'in-ugadi-gudi-padwa',
            culture: 'indian',
            titleEn: 'Ugadi / Gudi Padwa',
            titleNative: 'उगादि / गुड़ी पड़वा',
          });
        }
        if (matchesMuhuratTithi(g, loc, 9, 'madhyahna')) {
          results.push({
            id: 'in-ram-navami',
            culture: 'indian',
            titleEn: 'Ram Navami',
            titleNative: 'रामनवमी',
            isPublicHolidayHint: true,
          });
        }
      }

      if (m === 5) {
        if (matchesUdayaTithi(amanta, g, loc, 15, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'in-raksha-bandhan',
            culture: 'indian',
            titleEn: 'Raksha Bandhan',
            titleNative: 'रक्षा बंधन',
          });
        }
        if (matchesMuhuratTithi(g, loc, 23, 'nishita')) {
          results.push({
            id: 'in-krishna-janmashtami',
            culture: 'indian',
            titleEn: 'Krishna Janmashtami',
            titleNative: 'कृष्ण जन्माष्टमी',
            isPublicHolidayHint: true,
          });
        }
      }

      if (m === 6 && matchesMuhuratTithi(g, loc, 4, 'madhyahna')) {
        results.push({
          id: 'in-ganesh-chaturthi',
          culture: 'indian',
          titleEn: 'Ganesh Chaturthi',
          titleNative: 'गणेश चतुर्थी',
        });
      }

      if (m === 7) {
        if (matchesUdayaTithi(amanta, g, loc, 1, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'in-sharad-navratri',
            culture: 'indian',
            titleEn: 'Sharad Navratri Start',
            titleNative: 'शारदीय नवरात्रि',
          });
        }
        if (matchesMuhuratTithi(g, loc, 10, 'aparahna')) {
          results.push({
            id: 'in-dussehra',
            culture: 'indian',
            titleEn: 'Dussehra / Vijayadashami',
            titleNative: 'दशहरा',
            isPublicHolidayHint: true,
          });
        }
        if (matchesMuhuratTithi(g, loc, 28, 'pradosh')) {
          results.push({
            id: 'in-dhanteras',
            culture: 'indian',
            titleEn: 'Dhanteras',
            titleNative: 'धनतेरस',
          });
        }
        if (matchesMuhuratTithi(g, loc, 30, 'pradosh')) {
          results.push({
            id: 'in-diwali',
            culture: 'indian',
            titleEn: 'Diwali / Lakshmi Puja',
            titleNative: 'दीपावली',
            isPublicHolidayHint: true,
          });
        }
      }

      if (m === 8 && matchesUdayaTithi(amanta, g, loc, 2, getPrevSunriseTithi, getNextSunriseTithi)) {
        results.push({
          id: 'in-bhai-dooj',
          culture: 'indian',
          titleEn: 'Bhai Dooj',
          titleNative: 'भाई दूज',
        });
      }

      if (m === 11 && matchesMuhuratTithi(g, loc, 29, 'nishita')) {
        results.push({
          id: 'in-maha-shivaratri',
          culture: 'indian',
          titleEn: 'Maha Shivaratri',
          titleNative: 'महाशिवरात्रि',
          isPublicHolidayHint: true,
        });
      }

      if (m === 12) {
        if (matchesMuhuratTithi(g, loc, 15, 'pradosh')) {
          results.push({
            id: 'in-holika-dahan',
            culture: 'indian',
            titleEn: 'Holika Dahan',
            titleNative: 'होलिका दहन',
          });
        }
        if (matchesUdayaTithi(amanta, g, loc, 16, getPrevSunriseTithi, getNextSunriseTithi)) {
          results.push({
            id: 'in-holi',
            culture: 'indian',
            titleEn: 'Holi',
            titleNative: 'होली',
            isPublicHolidayHint: true,
          });
        }
      }
    }
  }

  // 3. Hindu Astronomical Markers (remain active even during Adhik Maas)
  if (activeFilters.hinduAstronomical && amanta) {
    const adhikPrefixEn = amanta.isAdhikMaas ? 'Adhik ' : '';
    const adhikPrefixHi = amanta.isAdhikMaas ? 'अधिक ' : '';

    if (matchesUdayaTithi(amanta, g, loc, 11, getPrevSunriseTithi, getNextSunriseTithi)) {
      results.push({
        id: 'astro-ekadashi-shukla',
        culture: 'hinduAstronomical',
        titleEn: `${adhikPrefixEn}Shukla Ekadashi`,
        titleNative: `${adhikPrefixHi}शुक्ल एकादशी`,
      });
    }
    if (matchesUdayaTithi(amanta, g, loc, 26, getPrevSunriseTithi, getNextSunriseTithi)) {
      results.push({
        id: 'astro-ekadashi-krishna',
        culture: 'hinduAstronomical',
        titleEn: `${adhikPrefixEn}Krishna Ekadashi`,
        titleNative: `${adhikPrefixHi}कृष्ण एकादशी`,
      });
    }
    if (matchesUdayaTithi(amanta, g, loc, 15, getPrevSunriseTithi, getNextSunriseTithi)) {
      results.push({
        id: 'astro-purnima',
        culture: 'hinduAstronomical',
        titleEn: `${adhikPrefixEn}Purnima`,
        titleNative: `${adhikPrefixHi}पूर्णिमा`,
      });
    }
    if (matchesUdayaTithi(amanta, g, loc, 30, getPrevSunriseTithi, getNextSunriseTithi)) {
      results.push({
        id: 'astro-amavasya',
        culture: 'hinduAstronomical',
        titleEn: `${adhikPrefixEn}Amavasya`,
        titleNative: `${adhikPrefixHi}अमावस्या`,
      });
    }

    if (sankrantiRashi !== null) {
      const rashi = RASHI_NAMES[sankrantiRashi];
      results.push({
        id: `astro-sankranti-${sankrantiRashi}`,
        culture: 'hinduAstronomical',
        titleEn: `${rashi.en} Sankranti`,
        titleNative: `${rashi.hi} संक्रान्ति`,
      });
    }
  }

  // 4. Chinese Cultural Festivals
  if (activeFilters.chinese && chinese) {
    const nextG = addDaysUnchecked(g, 1);
    const nextChinese = gregorianToChineseUnchecked(nextG.year, nextG.month, nextG.day);
    if (nextChinese.lunarMonth === 1 && !nextChinese.isLeapMonth && nextChinese.lunarDay === 1) {
      results.push({
        id: 'cn-new-years-eve',
        culture: 'chinese',
        titleEn: "Chinese New Year's Eve",
        titleNative: '除夕',
        subtitlePinyin: 'Chúxī',
        isPublicHolidayHint: true,
      });
    }

    if (!chinese.isLeapMonth) {
      const cm = chinese.lunarMonth;
      const cd = chinese.lunarDay;

      if (cm === 1 && cd === 1) {
        results.push({
          id: 'cn-spring-festival',
          culture: 'chinese',
          titleEn: 'Spring Festival (Chinese New Year)',
          titleNative: '春节',
          subtitlePinyin: 'Chūnjié',
          isPublicHolidayHint: true,
        });
      } else if (cm === 1 && cd === 15) {
        results.push({
          id: 'cn-lantern-festival',
          culture: 'chinese',
          titleEn: 'Lantern Festival',
          titleNative: '元宵节',
          subtitlePinyin: 'Yuánxiāojié',
        });
      } else if (cm === 5 && cd === 5) {
        results.push({
          id: 'cn-dragon-boat',
          culture: 'chinese',
          titleEn: 'Dragon Boat Festival',
          titleNative: '端午节',
          subtitlePinyin: 'Duānwǔjié',
          isPublicHolidayHint: true,
        });
      } else if (cm === 7 && cd === 7) {
        results.push({
          id: 'cn-qixi',
          culture: 'chinese',
          titleEn: 'Qixi Festival',
          titleNative: '七夕节',
          subtitlePinyin: 'Qīxījié',
        });
      } else if (cm === 7 && cd === 15) {
        results.push({
          id: 'cn-ghost',
          culture: 'chinese',
          titleEn: 'Ghost Festival',
          titleNative: '中元节',
          subtitlePinyin: 'Zhōngyuánjié',
        });
      } else if (cm === 8 && cd === 15) {
        results.push({
          id: 'cn-mid-autumn',
          culture: 'chinese',
          titleEn: 'Mid-Autumn Festival',
          titleNative: '中秋节',
          subtitlePinyin: 'Zhōngqiūjié',
          isPublicHolidayHint: true,
        });
      } else if (cm === 9 && cd === 9) {
        results.push({
          id: 'cn-double-ninth',
          culture: 'chinese',
          titleEn: 'Double Ninth Festival',
          titleNative: '重阳节',
          subtitlePinyin: 'Chóngyángjié',
        });
      } else if (cm === 12 && cd === 8) {
        results.push({
          id: 'cn-laba',
          culture: 'chinese',
          titleEn: 'Laba Festival',
          titleNative: '腊八节',
          subtitlePinyin: 'Làbājié',
        });
      }
    }

    if (chinese.solarTerm?.index === 4) {
      results.push({
        id: 'cn-qingming',
        culture: 'chinese',
        titleEn: 'Qingming Festival',
        titleNative: '清明节',
        subtitlePinyin: 'Qīngmíngjié',
        isPublicHolidayHint: true,
      });
    } else if (chinese.solarTerm?.index === 21) {
      results.push({
        id: 'cn-dongzhi',
        culture: 'chinese',
        titleEn: 'Dongzhi Festival',
        titleNative: '冬至节',
        subtitlePinyin: 'Dōngzhìjié',
      });
    }
  }

  // 5. All 24 Chinese Solar Terms
  if (activeFilters.solarTerm && chinese?.solarTerm) {
    results.push({
      id: `solar-term-${chinese.solarTerm.index}`,
      culture: 'solarTerm',
      titleEn: chinese.solarTerm.nameEn,
      titleNative: chinese.solarTerm.nameHanzi,
      subtitlePinyin: chinese.solarTerm.namePinyin,
      isSolarTerm: true,
    });
  }

  // 6. Global / English Gregorian Holidays (fixed, nth-weekday, and Easter-based)
  if (activeFilters.global !== false) {
    const gm = g.month;
    const gd = g.day;
    const gw = g.dayOfWeek;

    const fixedGlobal: Array<{
      month: number;
      day: number;
      id: string;
      title: string;
      publicHint?: boolean;
    }> = [
      { month: 1, day: 1, id: 'global-new-year', title: "New Year's Day", publicHint: true },
      { month: 2, day: 14, id: 'global-valentines', title: "Valentine's Day" },
      { month: 3, day: 8, id: 'global-womens-day', title: "International Women's Day" },
      { month: 3, day: 17, id: 'global-st-patricks', title: "St. Patrick's Day" },
      { month: 3, day: 22, id: 'global-world-water-day', title: 'World Water Day' },
      { month: 4, day: 7, id: 'global-world-health-day', title: 'World Health Day' },
      { month: 4, day: 22, id: 'global-earth-day', title: 'Earth Day' },
      { month: 5, day: 1, id: 'global-labour-day', title: 'Labour Day (May Day)', publicHint: true },
      { month: 6, day: 5, id: 'global-world-environment-day', title: 'World Environment Day' },
      { month: 6, day: 21, id: 'global-yoga-day', title: 'International Yoga Day' },
      { month: 9, day: 21, id: 'global-peace-day', title: 'International Day of Peace' },
      { month: 10, day: 24, id: 'global-un-day', title: 'United Nations Day' },
      { month: 10, day: 31, id: 'global-halloween', title: 'Halloween' },
      { month: 11, day: 20, id: 'global-childrens-day', title: "World Children's Day" },
      { month: 12, day: 10, id: 'global-human-rights-day', title: 'Human Rights Day' },
      { month: 12, day: 24, id: 'global-christmas-eve', title: 'Christmas Eve' },
      { month: 12, day: 25, id: 'global-christmas', title: 'Christmas Day', publicHint: true },
      { month: 12, day: 26, id: 'global-boxing-day', title: 'Boxing Day', publicHint: true },
      { month: 12, day: 31, id: 'global-new-years-eve', title: "New Year's Eve" },
    ];

    for (const item of fixedGlobal) {
      if (gm === item.month && gd === item.day) {
        results.push({
          id: item.id,
          culture: 'global',
          titleEn: item.title,
          titleNative: item.title,
          ...(item.publicHint ? { isPublicHolidayHint: true } : {}),
        });
      }
    }

    // Nth-weekday global observances
    if (gm === 5 && gw === 0 && gd >= 8 && gd <= 14) {
      results.push({
        id: 'global-mothers-day',
        culture: 'global',
        titleEn: "Mother's Day",
        titleNative: "Mother's Day",
      });
    } else if (gm === 6 && gw === 0 && gd >= 15 && gd <= 21) {
      results.push({
        id: 'global-fathers-day',
        culture: 'global',
        titleEn: "Father's Day",
        titleNative: "Father's Day",
      });
    }

    // Anonymous Gregorian Computus (Meeus/Jones/Butcher, public domain)
    const easter = getEasterMonthDay(g.year);
    const easterBase = { year: g.year, month: easter.month, day: easter.day };
    const palmSunday = addDaysUnchecked(easterBase, -7);
    const goodFriday = addDaysUnchecked(easterBase, -2);
    const easterMonday = addDaysUnchecked(easterBase, 1);

    if (gm === palmSunday.month && gd === palmSunday.day) {
      results.push({
        id: 'global-palm-sunday',
        culture: 'global',
        titleEn: 'Palm Sunday',
        titleNative: 'Palm Sunday',
      });
    } else if (gm === goodFriday.month && gd === goodFriday.day) {
      results.push({
        id: 'global-good-friday',
        culture: 'global',
        titleEn: 'Good Friday',
        titleNative: 'Good Friday',
        isPublicHolidayHint: true,
      });
    } else if (gm === easter.month && gd === easter.day) {
      results.push({
        id: 'global-easter-sunday',
        culture: 'global',
        titleEn: 'Easter Sunday',
        titleNative: 'Easter Sunday',
      });
    } else if (gm === easterMonday.month && gd === easterMonday.day) {
      results.push({
        id: 'global-easter-monday',
        culture: 'global',
        titleEn: 'Easter Monday',
        titleNative: 'Easter Monday',
        isPublicHolidayHint: true,
      });
    }
  }

  return results;
}

function getEasterMonthDay(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}
