import { gregorianToChinese, getChineseMonthGrid } from './chineseLunar';
import { computeFestivalsForDate } from './festivals';
import { getGregorianMonthGrid } from './gregorian';
import { getBsMonthGrid, gregorianToBs } from './nepaliBS';
import { getPanchangSummary } from './panchang';
import { getSakaMonthGrid } from './sakaSamvat';
import type {
  CalendarSystem,
  DayBundle,
  DayBundleOptions,
  GregorianDate,
} from './types';

export function getDayBundle(g: GregorianDate, options: DayBundleOptions): DayBundle {
  const nepali = gregorianToBs(g);
  const panchang = getPanchangSummary(g, options.location, options.lunarSystem);
  const chinese = gregorianToChinese(g);
  const amantaPanchang =
    options.lunarSystem === 'amanta'
      ? panchang
      : getPanchangSummary(g, options.location, 'amanta');

  const festivals = computeFestivalsForDate(g, options.location, options.festivalFilters, {
    gregorian: g,
    nepali,
    chinese,
    amantaPanchang,
  });

  return {
    gregorian: g,
    nepali,
    panchang,
    chinese,
    festivals,
  };
}

export interface MonthBundlesOptions extends DayBundleOptions {
  chineseIsLeapMonth?: boolean;
}

export function getMonthBundles(
  system: CalendarSystem,
  year: number,
  month: number,
  options: MonthBundlesOptions,
): DayBundle[] {
  let dates: GregorianDate[];

  switch (system) {
    case 'english':
      dates = getGregorianMonthGrid(year, month);
      break;
    case 'nepali':
      dates = getBsMonthGrid(year, month).map((entry) => entry.gregorian);
      break;
    case 'indian':
      dates = getSakaMonthGrid(year, month).map((entry) => entry.gregorian);
      break;
    case 'chinese':
      dates = getChineseMonthGrid(year, month, options.chineseIsLeapMonth ?? false).map(
        (entry) => entry.gregorian,
      );
      break;
  }

  return dates.map((g) => getDayBundle(g, options));
}
