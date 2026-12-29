export type CalendarSystem = 'english' | 'nepali' | 'indian' | 'chinese';
export type LunarSystem = 'amanta' | 'purnimanta';
export type WeekStart = 0 | 1; // 0 = Sunday (default), 1 = Monday
export type ThemeMode = 'light' | 'dark' | 'system';

export type CultureTag =
  | 'nepali'
  | 'indian'
  | 'chinese'
  | 'hinduAstronomical'
  | 'solarTerm'
  | 'global';

export interface GregorianDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
  iso: string;   // "YYYY-MM-DD"
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun .. 6 = Sat
  isLeapYear: boolean;
}

export interface NepaliBSDate {
  year: number;      // 1970..2100
  month: number;     // 1..12 (1=Baisakh .. 12=Chaitra)
  day: number;       // 1..32
  monthDays: number; // 29..32
  monthNameEn: string;
  monthNameNe: string;
  dayOfWeekEn: string;
  dayOfWeekNe: string;
  bsString: string;  // "YYYY-MM-DD"
  isProjected: boolean; // true for 2084..2100 BS
}

export interface SakaSamvatDate {
  year: number;      // Saka year
  month: number;     // 1..12 (1=Chaitra .. 12=Phalguna)
  day: number;       // 1..31
  monthDays: number; // 30 or 31
  monthNameEn: string;
  monthNameHi: string;
  isLeapChaitra: boolean;
}

export interface LocationConfig {
  id: string;        // e.g. 'new_delhi', 'kathmandu', 'mumbai', 'beijing', 'custom'
  name: string;
  latitude: number;  // degrees N
  longitude: number; // degrees E
  elevationMeters: number;
  utcOffsetMinutes: number; // e.g. +330 for IST, +345 for NPT, +480 for CST
}

export type Paksha = 'Shukla' | 'Krishna';

export interface TimedPanchangElement {
  index: number;     // 1-based (Tithi 1..30, Nakshatra 1..27, Yoga 1..27, Karana 1..60)
  nameEn: string;
  nameHi: string;
  endsAtUtcIso?: string;   // Populated in Detail tier
  endsAtLocalStr?: string; // "HH:MM" in selected location timezone (or "+1d HH:MM")
}

export interface HinduPanchangSummary {
  saka: SakaSamvatDate;
  sunriseUtcIso: string;
  sunsetUtcIso: string;
  sunriseLocalStr: string; // "HH:MM"
  sunsetLocalStr: string;  // "HH:MM"
  lunarSystem: LunarSystem;
  lunarMonthIndex: number; // 1..12 (Chaitra=1 .. Phalguna=12)
  lunarMonthNameEn: string;
  lunarMonthNameHi: string;
  isAdhikMaas: boolean;
  isKshayaMaas: boolean;
  paksha: Paksha;
  pakshaHi: string;
  tithi: TimedPanchangElement;     // Tithi at Udaya (sunrise); index 1..15 Shukla, 16..30 Krishna
  nakshatra: TimedPanchangElement; // Nakshatra at sunrise
  yoga: TimedPanchangElement;      // Yoga at sunrise
  karana: TimedPanchangElement;    // Karana at sunrise
  ayanamsaDeg: number;             // Lahiri ayanamsa used
}

export interface HinduPanchangDetail extends HinduPanchangSummary {
  tithiTransitions: TimedPanchangElement[];     // All tithis active between sunrise & next sunrise
  nakshatraTransitions: TimedPanchangElement[];
  yogaTransitions: TimedPanchangElement[];
  karanaTransitions: TimedPanchangElement[];
}

export interface ChineseLunarDate {
  lunarYear: number;
  lunarMonth: number;     // 1..12
  lunarDay: number;       // 1..30
  isLeapMonth: boolean;
  monthDays: 29 | 30;
  monthEn: string;        // e.g. "Month 1" or "Leap Month 6"
  monthPinyin: string;    // e.g. "Zhēngyuè" / "Rùn Liùyuè"
  monthHanzi: string;     // e.g. "正月" / "闰六月"
  dayEn: string;          // e.g. "Day 1"
  dayPinyin: string;      // e.g. "Chūyī"
  dayHanzi: string;       // e.g. "初一"
  yearGanZhiHanzi: string;
  yearGanZhiPinyin: string;
  monthGanZhiHanzi: string;
  dayGanZhiHanzi: string;
  zodiacEn: string;
  zodiacPinyin: string;
  zodiacHanzi: string;
  solarTerm?: {
    index: number; // 0..23
    nameEn: string;
    namePinyin: string;
    nameHanzi: string;
  };
}

export interface FestivalItem {
  id: string;
  culture: CultureTag;
  titleEn: string;
  titleNative?: string;   // Devanagari or Hanzi
  subtitlePinyin?: string;
  isPublicHolidayHint?: boolean;
  isSolarTerm?: boolean;
}

export interface DayBundle {
  gregorian: GregorianDate;
  nepali: NepaliBSDate;
  panchang: HinduPanchangSummary;
  chinese: ChineseLunarDate;
  festivals: FestivalItem[];
}

export type FestivalFilters = Omit<Record<CultureTag, boolean>, 'global'> & {
  global?: boolean;
};

export interface DayBundleOptions {
  lunarSystem: LunarSystem;
  location: LocationConfig;
  festivalFilters?: Partial<FestivalFilters>;
}

export const DEFAULT_FESTIVAL_FILTERS: FestivalFilters = {
  nepali: true,
  indian: true,
  chinese: true,
  hinduAstronomical: true,
  solarTerm: true,
  global: true,
};
