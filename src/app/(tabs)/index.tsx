import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Plus,
  Sunrise,
  Sunset,
} from 'lucide-react-native';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { CalendarHeader } from '../../components/CalendarHeader';
import {
  CalendarGrid,
  type CalendarGridCell,
  type CalendarGridItem,
} from '../../components/CalendarGrid';
import { DayDetailSheet } from '../../components/DayDetailSheet';
import { EventEditorModal } from '../../components/EventEditorModal';
import { MonthYearPickerModal } from '../../components/MonthYearPickerModal';
import { getTodayClampedIso, useApp } from '../../context/AppContext';
import { getStrings } from '../../data/i18n';
import {
  CHINESE_MONTHS,
  GREGORIAN_MONTHS,
  NEPALI_MONTHS,
  SAKA_MONTHS,
  WEEKDAYS,
} from '../../data/labels';
import {
  getChineseLeapMonth,
  getChineseMonthGrid,
  gregorianToChinese,
} from '../../engine/chineseLunar';
import { getDayBundle, getMonthBundles } from '../../engine/dayBundle';
import {
  daysInGregorianMonth,
  isWithinSupportedRange,
  makeGregorianDate,
  parseIso,
} from '../../engine/gregorian';
import { gregorianToBs } from '../../engine/nepaliBS';
import { getPanchangDetail } from '../../engine/panchang';
import { expandEventOccurrences } from '../../engine/recurrence';
import {
  gregorianToSaka,
  MAX_SAKA_YEAR,
  MIN_SAKA_YEAR,
} from '../../engine/sakaSamvat';
import type {
  CalendarSystem,
  CultureTag,
  DayBundle,
  GregorianDate,
  LocationConfig,
  LunarSystem,
} from '../../engine/types';
import type { CalendarEvent, FestivalFilterState } from '../../storage/types';

interface MonthCursor {
  system: CalendarSystem;
  year: number;
  month: number;
  chineseIsLeapMonth?: boolean;
}

const SYSTEM_TABS: readonly { key: CalendarSystem; label: string }[] = [
  { key: 'english', label: 'English' },
  { key: 'nepali', label: 'Nepali' },
  { key: 'indian', label: 'Indian' },
  { key: 'chinese', label: 'Chinese' },
];

const CULTURE_NAMES: Record<CultureTag, string> = {
  nepali: 'Nepali',
  indian: 'Indian',
  chinese: 'Chinese',
  hinduAstronomical: 'Lunar',
  solarTerm: 'Solar term',
  global: 'Global',
};

function cursorFromIso(iso: string, system: CalendarSystem): MonthCursor {
  const g = parseIso(iso);
  switch (system) {
    case 'english':
      return { system, year: g.year, month: g.month };
    case 'nepali': {
      const bs = gregorianToBs(g);
      return { system, year: bs.year, month: bs.month };
    }
    case 'indian': {
      const saka = gregorianToSaka(g);
      return { system, year: saka.year, month: saka.month };
    }
    case 'chinese': {
      const cn = gregorianToChinese(g);
      return {
        system,
        year: cn.lunarYear,
        month: cn.lunarMonth,
        chineseIsLeapMonth: cn.isLeapMonth,
      };
    }
  }
}

function stepCursor(cursor: MonthCursor, delta: -1 | 1): MonthCursor {
  const { system, year, month } = cursor;

  if (system === 'english') {
    let y = year;
    let m = month + delta;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    if (y < 1913 || (y === 1913 && m < 4)) return { system, year: 1913, month: 4 };
    if (y > 2044 || (y === 2044 && m > 4)) return { system, year: 2044, month: 4 };
    return { system, year: y, month: m };
  }

  if (system === 'nepali') {
    let y = year;
    let m = month + delta;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    if (y < 1970) return { system, year: 1970, month: 1 };
    if (y > 2100) return { system, year: 2100, month: 12 };
    return { system, year: y, month: m };
  }

  if (system === 'indian') {
    let y = year;
    let m = month + delta;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    if (y < MIN_SAKA_YEAR) return { system, year: MIN_SAKA_YEAR, month: 1 };
    if (y > MAX_SAKA_YEAR || (y === MAX_SAKA_YEAR && m > 1)) {
      return { system, year: MAX_SAKA_YEAR, month: 1 };
    }
    return { system, year: y, month: m };
  }

  const isLeap = Boolean(cursor.chineseIsLeapMonth);
  const leapInCurrentYear = getChineseLeapMonth(year);

  if (delta === 1) {
    if (!isLeap && leapInCurrentYear === month) {
      const nextGrid = getChineseMonthGrid(year, month, true);
      if (nextGrid.length > 0) {
        return { system, year, month, chineseIsLeapMonth: true };
      }
    }
    let nextYear = year;
    let nextMonth = month + 1;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    const candidateGrid = getChineseMonthGrid(nextYear, nextMonth, false);
    if (candidateGrid.length === 0) return cursor;
    return { system, year: nextYear, month: nextMonth, chineseIsLeapMonth: false };
  }

  if (isLeap) {
    const prevGrid = getChineseMonthGrid(year, month, false);
    if (prevGrid.length > 0) {
      return { system, year, month, chineseIsLeapMonth: false };
    }
  }
  let prevYear = year;
  let prevMonth = month - 1;
  if (prevMonth < 1) {
    prevMonth = 12;
    prevYear -= 1;
  }
  const leapInPrevYear = getChineseLeapMonth(prevYear);
  if (leapInPrevYear === prevMonth) {
    const leapGrid = getChineseMonthGrid(prevYear, prevMonth, true);
    if (leapGrid.length > 0) {
      return {
        system,
        year: prevYear,
        month: prevMonth,
        chineseIsLeapMonth: true,
      };
    }
  }
  const regularGrid = getChineseMonthGrid(prevYear, prevMonth, false);
  if (regularGrid.length === 0) return cursor;
  return {
    system,
    year: prevYear,
    month: prevMonth,
    chineseIsLeapMonth: false,
  };
}

function loadBundlesForCursor(
  cursor: MonthCursor,
  location: LocationConfig,
  lunarSystem: LunarSystem,
  festivalFilters: FestivalFilterState,
): DayBundle[] {
  const options = {
    location,
    lunarSystem,
    festivalFilters,
    chineseIsLeapMonth: cursor.chineseIsLeapMonth,
  };

  if (cursor.system === 'english') {
    const total = daysInGregorianMonth(cursor.year, cursor.month);
    const firstValid = isWithinSupportedRange(cursor.year, cursor.month, 1);
    const lastValid = isWithinSupportedRange(cursor.year, cursor.month, total);
    if (firstValid && lastValid) {
      return getMonthBundles('english', cursor.year, cursor.month, options);
    }
    const bundles: DayBundle[] = [];
    for (let d = 1; d <= total; d++) {
      if (isWithinSupportedRange(cursor.year, cursor.month, d)) {
        bundles.push(
          getDayBundle(makeGregorianDate(cursor.year, cursor.month, d), options),
        );
      }
    }
    return bundles;
  }

  return getMonthBundles(cursor.system, cursor.year, cursor.month, options);
}

function shortCityName(fullName: string): string {
  const commaIdx = fullName.indexOf(',');
  if (commaIdx > 0) return fullName.slice(0, commaIdx);
  const parenIdx = fullName.indexOf('(');
  if (parenIdx > 0) return fullName.slice(0, parenIdx).trim();
  return fullName;
}

function dayNumberForSystem(b: DayBundle, system: CalendarSystem): string {
  if (system === 'nepali') return String(b.nepali.day);
  if (system === 'indian') return String(b.panchang.saka.day);
  if (system === 'chinese') return String(b.chinese.lunarDay);
  return String(b.gregorian.day);
}

function monthShortForSystem(b: DayBundle, system: CalendarSystem): string {
  if (system === 'nepali') return b.nepali.monthNameEn.slice(0, 3);
  if (system === 'indian') return b.panchang.saka.monthNameEn.slice(0, 3);
  if (system === 'chinese') return `L${b.chinese.lunarMonth}`;
  return GREGORIAN_MONTHS[b.gregorian.month - 1].short;
}

function todayLabelForSystem(b: DayBundle, system: CalendarSystem): string {
  const wd = WEEKDAYS[b.gregorian.dayOfWeek].enShort;
  if (system === 'nepali') {
    return `${wd}, ${b.nepali.monthNameEn} ${b.nepali.day}, ${b.nepali.year} BS`;
  }
  if (system === 'indian') {
    return `${wd}, ${b.panchang.saka.monthNameEn} ${b.panchang.saka.day}, ${b.panchang.saka.year} Saka · ${b.panchang.tithi.nameEn}`;
  }
  if (system === 'chinese') {
    return `${wd}, ${b.chinese.monthEn} ${b.chinese.dayEn} · ${b.chinese.yearGanZhiPinyin}`;
  }
  return `${wd}, ${GREGORIAN_MONTHS[b.gregorian.month - 1].short} ${b.gregorian.day}, ${b.gregorian.year}`;
}

function anchorDisplayLabel(anchor: CalendarEvent['recurrence']['anchor']): string {
  if (anchor === 'bikram_sambat') return 'Nepali BS';
  if (anchor === 'chinese_lunar') return 'Chinese';
  if (anchor === 'hindu_tithi') return 'Hindu Tithi';
  return 'English';
}

export default function CalendarsScreen() {
  const {
    settings,
    events,
    theme,
    fonts,
    selectedIso,
    setSelectedIso,
    calendarJumpTick,
    updateSettings,
    saveEvent,
    removeEvent,
  } = useApp();

  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const activeSystem = settings.activeSystem;
  const activeAccent = theme.accents[activeSystem];
  const showNative = settings.nativeScriptEnabled;
  const t = getStrings(settings.uiLanguage);
  const todayIso = getTodayClampedIso();

  const [cursor, setCursor] = useState<MonthCursor>(() =>
    cursorFromIso(selectedIso, activeSystem),
  );
  const [pickerVisible, setPickerVisible] = useState(false);
  const [dateJumpVisible, setDateJumpVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [editorDateIso, setEditorDateIso] = useState(selectedIso);

  useEffect(() => {
    setCursor(cursorFromIso(selectedIso, activeSystem));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSystem, calendarJumpTick]);

  // Desktop Web keyboard shortcuts: ArrowLeft / ArrowRight months, T today, Escape closes modals
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'Escape') {
        setPickerVisible(false);
        setDateJumpVisible(false);
        setDetailVisible(false);
        setEditorVisible(false);
      } else if (e.key === 'ArrowLeft') {
        setCursor((prev) => stepCursor(prev, -1));
      } else if (e.key === 'ArrowRight') {
        setCursor((prev) => stepCursor(prev, 1));
      } else if (e.key === 't' || e.key === 'T') {
        const t = getTodayClampedIso();
        setSelectedIso(t);
        setCursor(cursorFromIso(t, activeSystem));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSystem, setSelectedIso]);

  const todayBundle = useMemo(() => {
    try {
      return getDayBundle(parseIso(todayIso), {
        location: settings.location,
        lunarSystem: settings.lunarSystem,
        festivalFilters: settings.festivalFilters,
      });
    } catch {
      return null;
    }
  }, [todayIso, settings.location, settings.lunarSystem, settings.festivalFilters]);

  const bundles = useMemo(
    () =>
      loadBundlesForCursor(
        cursor,
        settings.location,
        settings.lunarSystem,
        settings.festivalFilters,
      ),
    [
      cursor,
      settings.location,
      settings.lunarSystem,
      settings.festivalFilters,
    ],
  );

  const bundleByIso = useMemo(() => {
    const map = new Map<string, DayBundle>();
    for (const b of bundles) {
      map.set(b.gregorian.iso, b);
    }
    return map;
  }, [bundles]);

  const eventsByIso = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    if (bundles.length === 0) return map;
    const startG = bundles[0].gregorian;
    const endG = bundles[bundles.length - 1].gregorian;

    for (const ev of events) {
      let occs: GregorianDate[] = [];
      try {
        occs = expandEventOccurrences(ev, startG, endG, settings.location);
      } catch {
        occs = [];
      }
      for (const g of occs) {
        const list = map.get(g.iso);
        if (list) {
          list.push(ev);
        } else {
          map.set(g.iso, [ev]);
        }
      }
    }
    return map;
  }, [bundles, events, settings.location]);

  const cells = useMemo<CalendarGridCell[]>(() => {
    return bundles.map((b) => {
      const iso = b.gregorian.iso;
      let primaryLabel = String(b.gregorian.day);
      let activeDateDesc = `${GREGORIAN_MONTHS[b.gregorian.month - 1].en} ${b.gregorian.day} ${b.gregorian.year}`;

      if (activeSystem === 'nepali') {
        primaryLabel = String(b.nepali.day);
        activeDateDesc = `${b.nepali.monthNameEn} ${b.nepali.day} ${b.nepali.year} BS`;
      } else if (activeSystem === 'indian') {
        primaryLabel = String(b.panchang.saka.day);
        activeDateDesc = `${b.panchang.saka.monthNameEn} ${b.panchang.saka.day} ${b.panchang.saka.year} Saka`;
      } else if (activeSystem === 'chinese') {
        primaryLabel = String(b.chinese.lunarDay);
        activeDateDesc = `${b.chinese.monthEn} ${b.chinese.dayEn} ${b.chinese.lunarYear}`;
      }

      const dayEvs = eventsByIso.get(iso) ?? [];
      const hasSolarTerm = b.festivals.some((f) => Boolean(f.isSolarTerm));
      const hasFestival = b.festivals.some((f) => !f.isSolarTerm);

      const items: CalendarGridItem[] = [];
      for (const ev of dayEvs) {
        items.push({
          id: `ev-${ev.id}`,
          title: ev.title,
          color: theme.textPrimary,
          bgColor: theme.surfaceElevated,
        });
      }
      for (const f of b.festivals) {
        if (f.isSolarTerm) {
          items.push({
            id: `f-${f.id}`,
            title: f.titleEn,
            color: theme.solarTerm,
            bgColor: theme.mode === 'dark' ? '#2B1B17' : '#FFF1EE',
          });
        } else if (f.culture === 'nepali') {
          items.push({
            id: `f-${f.id}`,
            title: f.titleEn,
            color: theme.accents.nepali.primary,
            bgColor: theme.accents.nepali.tint,
          });
        } else if (f.culture === 'chinese') {
          items.push({
            id: `f-${f.id}`,
            title: f.titleEn,
            color: theme.accents.chinese.primary,
            bgColor: theme.accents.chinese.tint,
          });
        } else if (f.culture === 'global') {
          items.push({
            id: `f-${f.id}`,
            title: f.titleEn,
            color: theme.accents.english.primary,
            bgColor: theme.accents.english.tint,
          });
        } else {
          items.push({
            id: `f-${f.id}`,
            title: f.titleEn,
            color: theme.accents.indian.primary,
            bgColor: theme.accents.indian.tint,
          });
        }
      }

      const parts = [activeDateDesc];
      if (iso === todayIso) parts.push('Today');
      if (b.festivals.length > 0) {
        parts.push(`${b.festivals.length} festival${b.festivals.length > 1 ? 's' : ''}`);
      }
      if (dayEvs.length > 0) {
        parts.push(`${dayEvs.length} personal event${dayEvs.length > 1 ? 's' : ''}`);
      }

      return {
        gregorianIso: iso,
        dayOfWeek: b.gregorian.dayOfWeek,
        primaryLabel,
        isToday: iso === todayIso,
        isSelected: iso === selectedIso,
        hasFestival,
        hasSolarTerm,
        hasPersonalEvent: dayEvs.length > 0,
        items,
        accessibilityLabel: parts.join(', '),
      };
    });
  }, [bundles, activeSystem, eventsByIso, todayIso, selectedIso, theme]);

  const monthHighlights = useMemo(() => {
    const items: Array<{
      key: string;
      iso: string;
      dayNum: string;
      monthShort: string;
      title: string;
      native?: string;
      tag: string;
      accentColor: string;
      isSolarTerm: boolean;
    }> = [];

    for (const b of bundles) {
      for (const f of b.festivals) {
        const isSolar = Boolean(f.isSolarTerm);
        items.push({
          key: `${b.gregorian.iso}-${f.id}`,
          iso: b.gregorian.iso,
          dayNum: dayNumberForSystem(b, activeSystem),
          monthShort: monthShortForSystem(b, activeSystem),
          title: f.titleEn,
          native: showNative ? f.titleNative : undefined,
          tag: CULTURE_NAMES[f.culture],
          accentColor: isSolar ? theme.solarTerm : activeAccent.primary,
          isSolarTerm: isSolar,
        });
      }
    }
    return items;
  }, [bundles, activeSystem, activeAccent.primary, theme.solarTerm, showNative]);

  const headerMeta = useMemo(() => {
    const first = bundles[0];
    const last = bundles[bundles.length - 1];
    const isProjected =
      activeSystem === 'nepali'
        ? cursor.year >= 2084 || bundles.some((b) => b.nepali.isProjected)
        : bundles.some((b) => b.nepali.isProjected);

    if (activeSystem === 'english') {
      const mLabel = GREGORIAN_MONTHS[cursor.month - 1];
      const bsSpan =
        first && last
          ? first.nepali.month === last.nepali.month
            ? `${first.nepali.monthNameEn} ${first.nepali.year} BS`
            : `${first.nepali.monthNameEn}–${last.nepali.monthNameEn} ${last.nepali.year} BS`
          : '';
      return {
        titleEn: `${mLabel.en} ${cursor.year}`,
        titleNative: undefined,
        subtitle: bsSpan,
        isProjected: false,
      };
    }

    if (activeSystem === 'nepali') {
      const mLabel = NEPALI_MONTHS[cursor.month - 1];
      const gregSpan =
        first && last
          ? first.gregorian.month === last.gregorian.month
            ? `${GREGORIAN_MONTHS[first.gregorian.month - 1].short} ${first.gregorian.year}`
            : `${GREGORIAN_MONTHS[first.gregorian.month - 1].short}–${GREGORIAN_MONTHS[last.gregorian.month - 1].short} ${last.gregorian.year}`
          : '';
      return {
        titleEn: `${mLabel.en} ${cursor.year} BS`,
        titleNative: `${mLabel.ne} ${cursor.year}`,
        subtitle: gregSpan,
        isProjected,
      };
    }

    if (activeSystem === 'indian') {
      const mLabel = SAKA_MONTHS[cursor.month - 1];
      const lunarSpan =
        first && last
          ? first.panchang.lunarMonthNameEn === last.panchang.lunarMonthNameEn
            ? `${first.panchang.lunarMonthNameEn} (${settings.lunarSystem === 'purnimanta' ? 'Purnimanta' : 'Amanta'})`
            : `${first.panchang.lunarMonthNameEn}–${last.panchang.lunarMonthNameEn}`
          : '';
      return {
        titleEn: `${mLabel.en} ${cursor.year} Saka`,
        titleNative: `${mLabel.hi} ${cursor.year}`,
        subtitle: lunarSpan,
        isProjected: false,
      };
    }

    const cnM = CHINESE_MONTHS[cursor.month - 1];
    const isLeap = Boolean(cursor.chineseIsLeapMonth);
    const monthTitleEn = isLeap ? `Leap ${cnM.en}` : cnM.en;
    const monthHanzi = isLeap ? `闰${cnM.hanzi}` : cnM.hanzi;
    const monthPinyin = isLeap ? `Rùn ${cnM.pinyin}` : cnM.pinyin;
    const gz = first?.chinese;
    return {
      titleEn: `${monthTitleEn} · ${cursor.year}`,
      titleNative: gz ? `${monthHanzi} · ${gz.yearGanZhiHanzi}年` : monthHanzi,
      subtitle: gz
        ? `${monthPinyin} · ${gz.yearGanZhiPinyin} (${gz.zodiacEn})`
        : monthPinyin,
      isProjected: false,
    };
  }, [activeSystem, bundles, cursor, settings.lunarSystem]);

  const canGoPrev = useMemo(() => {
    const prev = stepCursor(cursor, -1);
    return (
      prev.year !== cursor.year ||
      prev.month !== cursor.month ||
      Boolean(prev.chineseIsLeapMonth) !== Boolean(cursor.chineseIsLeapMonth)
    );
  }, [cursor]);

  const canGoNext = useMemo(() => {
    const next = stepCursor(cursor, 1);
    return (
      next.year !== cursor.year ||
      next.month !== cursor.month ||
      Boolean(next.chineseIsLeapMonth) !== Boolean(cursor.chineseIsLeapMonth)
    );
  }, [cursor]);

  const handleSelectSystem = useCallback(
    (system: CalendarSystem) => {
      setPickerVisible(false);
      if (system === activeSystem) return;
      void updateSettings({ activeSystem: system });
    },
    [activeSystem, updateSettings],
  );

  const handlePrevMonth = useCallback(() => {
    setCursor((prev) => stepCursor(prev, -1));
  }, []);

  const handleNextMonth = useCallback(() => {
    setCursor((prev) => stepCursor(prev, 1));
  }, []);

  const handleToday = useCallback(() => {
    const today = getTodayClampedIso();
    setSelectedIso(today);
    setCursor(cursorFromIso(today, activeSystem));
  }, [activeSystem, setSelectedIso]);

  const handleSelectDay = useCallback(
    (iso: string) => {
      setSelectedIso(iso);
      if (!isWide) {
        setDetailVisible(true);
      }
    },
    [isWide, setSelectedIso],
  );

  const selectedBundle = useMemo(() => {
    const hit = bundleByIso.get(selectedIso);
    if (hit) return hit;
    try {
      return getDayBundle(parseIso(selectedIso), {
        location: settings.location,
        lunarSystem: settings.lunarSystem,
        festivalFilters: settings.festivalFilters,
      });
    } catch {
      return bundles[0] ?? null;
    }
  }, [
    bundleByIso,
    bundles,
    selectedIso,
    settings.location,
    settings.lunarSystem,
    settings.festivalFilters,
  ]);

  const selectedPanchangDetail = useMemo(() => {
    if (!isWide || !selectedBundle) return null;
    return getPanchangDetail(
      selectedBundle.gregorian,
      settings.location,
      settings.lunarSystem,
    );
  }, [isWide, selectedBundle, settings.location, settings.lunarSystem]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedBundle) return [];
    const fromMap = eventsByIso.get(selectedBundle.gregorian.iso);
    if (fromMap) return fromMap;
    return events.filter((ev) => {
      try {
        return (
          expandEventOccurrences(
            ev,
            selectedBundle.gregorian,
            selectedBundle.gregorian,
            settings.location,
          ).length > 0
        );
      } catch {
        return false;
      }
    });
  }, [events, eventsByIso, selectedBundle, settings.location]);

  const handleOpenAddEvent = useCallback((iso: string) => {
    setDetailVisible(false);
    setEditingEvent(null);
    setEditorDateIso(iso);
    setEditorVisible(true);
  }, []);

  const handleOpenEditEvent = useCallback((ev: CalendarEvent) => {
    setDetailVisible(false);
    setEditingEvent(ev);
    setEditorDateIso(ev.anchorGregorianIso);
    setEditorVisible(true);
  }, []);

  const isSelectedToday = selectedBundle?.gregorian.iso === todayIso;

  const renderDesktopInspector = () => {
    if (!selectedBundle) return null;
    const { gregorian, nepali, panchang, chinese, festivals } = selectedBundle;
    const weekday = WEEKDAYS[gregorian.dayOfWeek];
    const gregMonth = GREGORIAN_MONTHS[gregorian.month - 1];
    const tithiEnd = selectedPanchangDetail?.tithiTransitions?.[0]?.endsAtLocalStr;
    const nakEnd = selectedPanchangDetail?.nakshatraTransitions?.[0]?.endsAtLocalStr;

    return (
      <View
        style={[
          styles.inspectorPane,
          {
            backgroundColor: theme.surfaceSubtle,
            borderLeftColor: theme.border,
          },
        ]}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.inspectorContent}
          showsVerticalScrollIndicator={false}
        >
        <View style={[styles.inspectorBlock, { borderBottomColor: theme.border }]}>
          <Text style={[styles.inspWeekday, { color: activeAccent.primary, fontFamily: fonts.sans }]}>
            {isSelectedToday ? `${t.today} · ${weekday.en}` : `${t.selected} · ${weekday.en}`}
          </Text>
          <Text style={[styles.inspDateTitle, { color: theme.textPrimary, fontFamily: fonts.sans }]}>
            {gregMonth.en} {gregorian.day}, {gregorian.year}
          </Text>
          {nepali.isProjected && (
            <Text style={[styles.inspProjected, { color: theme.projectedBadgeText, fontFamily: fonts.sans }]}>
              {t.projectedDesc}
            </Text>
          )}
        </View>

        <View style={[styles.inspectorBlock, { borderBottomColor: theme.border }]}>
          <Text style={[styles.inspSectionTitle, { color: theme.textMuted, fontFamily: fonts.sans }]}>
            {t.equivalentDates}
          </Text>
          <InfoRow label="English" value={gregorian.iso} theme={theme} sansFont={fonts.sans} />
          <InfoRow
            label="Nepali BS"
            value={`${nepali.monthNameEn} ${nepali.day}, ${nepali.year}`}
            native={showNative ? `${nepali.monthNameNe} ${nepali.day}` : undefined}
            nativeFont={fonts.devanagari}
            theme={theme}
            sansFont={fonts.sans}
          />
          <InfoRow
            label="Indian Saka"
            value={`${panchang.saka.monthNameEn} ${panchang.saka.day}, ${panchang.saka.year}`}
            native={showNative ? `${panchang.saka.monthNameHi} ${panchang.saka.day}` : undefined}
            nativeFont={fonts.devanagari}
            theme={theme}
            sansFont={fonts.sans}
          />
          <InfoRow
            label={t.lunarMonth}
            value={`${panchang.lunarMonthNameEn} (${panchang.lunarSystem === 'purnimanta' ? 'Purnimanta' : 'Amanta'})`}
            theme={theme}
            sansFont={fonts.sans}
          />
          <InfoRow
            label="Chinese"
            value={`${chinese.monthEn} ${chinese.dayEn} · ${chinese.zodiacEn}`}
            native={showNative ? `${chinese.monthHanzi}${chinese.dayHanzi}` : undefined}
            nativeFont={fonts.sc}
            theme={theme}
            sansFont={fonts.sans}
            isLast
          />
        </View>

        <View style={[styles.inspectorBlock, { borderBottomColor: theme.border }]}>
          <View style={styles.inspRowHeader}>
            <Text style={[styles.inspSectionTitle, { color: theme.textMuted, fontFamily: fonts.sans }]}>
              {t.panchang}
            </Text>
            <Text style={[styles.inspCity, { color: theme.textMuted, fontFamily: fonts.sans }]}>
              {shortCityName(settings.location.name)}
            </Text>
          </View>

          <View style={styles.sunInline}>
            <View style={styles.sunInlineItem}>
              <Sunrise size={14} color={theme.textMuted} />
              <Text style={[styles.sunInlineVal, { color: theme.textPrimary, fontFamily: fonts.sans }]}>
                {panchang.sunriseLocalStr}
              </Text>
            </View>
            <View style={styles.sunInlineItem}>
              <Sunset size={14} color={theme.textMuted} />
              <Text style={[styles.sunInlineVal, { color: theme.textPrimary, fontFamily: fonts.sans }]}>
                {panchang.sunsetLocalStr}
              </Text>
            </View>
          </View>

          <InfoRow
            label={t.tithi}
            value={`${panchang.paksha} ${panchang.tithi.nameEn}${tithiEnd ? ` (till ${tithiEnd})` : ''}`}
            theme={theme}
            sansFont={fonts.sans}
          />
          <InfoRow
            label={t.nakshatra}
            value={`${panchang.nakshatra.nameEn}${nakEnd ? ` (till ${nakEnd})` : ''}`}
            theme={theme}
            sansFont={fonts.sans}
          />
          <InfoRow label={t.yoga} value={panchang.yoga.nameEn} theme={theme} sansFont={fonts.sans} />
          <InfoRow label={t.karana} value={panchang.karana.nameEn} theme={theme} sansFont={fonts.sans} isLast />
        </View>

        {festivals.length > 0 && (
          <View style={[styles.inspectorBlock, { borderBottomColor: theme.border }]}>
            <Text style={[styles.inspSectionTitle, { color: theme.textMuted, fontFamily: fonts.sans }]}>
              {t.observances}
            </Text>
            {festivals.map((f) => {
              const isSolar = Boolean(f.isSolarTerm);
              const color = isSolar ? theme.solarTerm : activeAccent.primary;
              return (
                <View key={f.id} style={styles.inspObsRow}>
                  <View style={[styles.inspObsDot, { backgroundColor: color }]} />
                  <View style={styles.inspObsText}>
                    <Text style={[styles.inspObsTitle, { color: theme.textPrimary, fontFamily: fonts.sans }]}>
                      {f.titleEn}
                    </Text>
                    {showNative && Boolean(f.titleNative) && (
                      <Text
                        style={[
                          styles.inspObsSub,
                          {
                            color: theme.textSecondary,
                            fontFamily: isSolar || f.culture === 'chinese' ? fonts.sc : fonts.devanagari,
                          },
                        ]}
                      >
                        {f.titleNative}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.inspObsCulture, { color: theme.textMuted, fontFamily: fonts.sans }]}>
                    {CULTURE_NAMES[f.culture]}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={[styles.inspectorBlock, { borderBottomWidth: 0 }]}>
          <View style={styles.inspRowHeader}>
            <Text style={[styles.inspSectionTitle, { color: theme.textMuted, fontFamily: fonts.sans }]}>
              {t.events}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add Event"
              onPress={() => handleOpenAddEvent(gregorian.iso)}
              style={({ pressed }) => [
                styles.inspAddBtn,
                { backgroundColor: theme.textPrimary, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Plus size={13} color={theme.background} />
              <Text style={[styles.inspAddText, { color: theme.background, fontFamily: fonts.sans }]}>
                {t.add}
              </Text>
            </Pressable>
          </View>

          {selectedDayEvents.length === 0 ? (
            <Text style={[styles.inspEmpty, { color: theme.textMuted, fontFamily: fonts.sans }]}>
              {t.noEvents}
            </Text>
          ) : (
            selectedDayEvents.map((ev) => (
              <Pressable
                key={ev.id}
                onPress={() => handleOpenEditEvent(ev)}
                style={({ pressed }) => [styles.inspEventRow, { opacity: pressed ? 0.65 : 1 }]}
              >
                <Text style={[styles.inspObsTitle, { color: theme.textPrimary, fontFamily: fonts.sans }]}>
                  {ev.title}
                </Text>
                <View style={styles.inspEventMeta}>
                  <Clock size={11} color={theme.textMuted} />
                  <Text style={[styles.inspObsCulture, { color: theme.textMuted, fontFamily: fonts.sans }]}>
                    {ev.timeLocal ?? t.allDay}
                  </Text>
                  <Calendar size={11} color={theme.textMuted} />
                  <Text style={[styles.inspObsCulture, { color: theme.textMuted, fontFamily: fonts.sans }]}>
                    {anchorDisplayLabel(ev.recurrence.anchor)}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
        </ScrollView>
      </View>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.background }]}
    >
      <View style={[styles.shell, isWide && styles.shellWide]}>
        <ScrollView
          style={styles.mainScroll}
          contentContainerStyle={isWide ? styles.mainContentWide : styles.mainContentMobile}
          showsVerticalScrollIndicator={false}
        >
          {/* Compact single-calendar header bar (no giant 4-tab bar!) */}
          <View style={[styles.compactTopBar, { borderBottomColor: theme.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Switch calendar, currently ${t.systemNames[activeSystem].title}`}
              onPress={() => setPickerVisible(true)}
              style={({ pressed }) => [
                styles.pickerButton,
                {
                  backgroundColor: theme.surfaceElevated,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <View style={[styles.pickerDot, { backgroundColor: activeAccent.primary }]} />
              <Text
                numberOfLines={1}
                style={[
                  styles.pickerBtnText,
                  {
                    color: theme.textPrimary,
                    fontFamily:
                      settings.uiLanguage === 'ne' || settings.uiLanguage === 'hi'
                        ? fonts.devanagari
                        : settings.uiLanguage === 'zh'
                          ? fonts.sc
                          : fonts.sans,
                  },
                ]}
              >
                {t.systemNames[activeSystem].title}
              </Text>
              <ChevronDown size={14} color={theme.textSecondary} />
            </Pressable>

            {todayBundle && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View today's details"
                onPress={() => {
                  setSelectedIso(todayIso);
                  setCursor(cursorFromIso(todayIso, activeSystem));
                  if (!isWide) setDetailVisible(true);
                }}
                style={({ pressed }) => [
                  styles.todayInlineBtn,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.todayInlineText, { color: theme.textSecondary, fontFamily: fonts.sans }]}
                >
                  <Text style={{ color: activeAccent.primary, fontWeight: '700' }}>
                    {t.today}
                  </Text>
                  {'  ·  '}
                  {todayLabelForSystem(todayBundle, activeSystem)}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Month Header */}
          <View style={isWide ? styles.headerPadWide : styles.headerPadMobile}>
            <CalendarHeader
              activeSystem={activeSystem}
              titleEn={headerMeta.titleEn}
              titleNative={headerMeta.titleNative}
              subtitle={headerMeta.subtitle}
              locationLabel={shortCityName(settings.location.name)}
              isProjected={headerMeta.isProjected}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onToday={handleToday}
              onOpenPicker={() => setDateJumpVisible(true)}
              canGoPrev={canGoPrev}
              canGoNext={canGoNext}
            />
          </View>

          {/* Edge-to-edge hairline grid */}
          <CalendarGrid
            activeSystem={activeSystem}
            weekStart={settings.weekStart}
            cells={cells}
            weekdayLabels={t.weekdaysShort}
            weekdayLabelsFull={t.weekdaysFull}
            onSelectDay={handleSelectDay}
          />

          {/* Mobile: clear Selected/Today row + This Month list */}
          {!isWide && (
            <View style={styles.mobileBelow}>
              {selectedBundle && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open full day details"
                  onPress={() => setDetailVisible(true)}
                  style={({ pressed }) => [
                    styles.mobileSummary,
                    { borderBottomColor: theme.border, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={styles.mobileSummaryLeft}>
                    <Text style={[styles.mobileSummaryEyebrow, { color: isSelectedToday ? activeAccent.primary : theme.textMuted, fontFamily: fonts.sans }]}>
                      {isSelectedToday
                        ? `${t.today} · ${WEEKDAYS[selectedBundle.gregorian.dayOfWeek].en}`
                        : `${t.selected} · ${WEEKDAYS[selectedBundle.gregorian.dayOfWeek].en}`}
                    </Text>
                    <Text style={[styles.mobileSummaryTitle, { color: theme.textPrimary, fontFamily: fonts.sans }]}>
                      {GREGORIAN_MONTHS[selectedBundle.gregorian.month - 1].en}{' '}
                      {selectedBundle.gregorian.day}, {selectedBundle.gregorian.year}
                    </Text>
                    <Text numberOfLines={1} style={[styles.mobileSummarySub, { color: theme.textSecondary, fontFamily: fonts.sans }]}>
                      {selectedBundle.nepali.monthNameEn} {selectedBundle.nepali.day} BS · {selectedBundle.panchang.tithi.nameEn} · {selectedBundle.chinese.dayPinyin}
                    </Text>
                  </View>
                  <Text style={[styles.mobileSummaryLink, { color: activeAccent.primary, fontFamily: fonts.sans }]}>
                    {t.details}
                  </Text>
                </Pressable>
              )}

              <View style={styles.mobileListSection}>
                <Text style={[styles.mobileListTitle, { color: theme.textMuted, fontFamily: fonts.sans }]}>
                  {t.thisMonth}
                </Text>
                {monthHighlights.length === 0 ? (
                  <Text style={[styles.inspEmpty, { color: theme.textMuted, fontFamily: fonts.sans }]}>
                    {t.noObservances}
                  </Text>
                ) : (
                  monthHighlights.slice(0, 12).map((item, idx, arr) => (
                    <Pressable
                      key={item.key}
                      onPress={() => handleSelectDay(item.iso)}
                      style={[
                        styles.mobileObsRow,
                        idx < arr.length - 1 && {
                          borderBottomWidth: 1,
                          borderBottomColor: theme.borderSubtle,
                        },
                      ]}
                    >
                      <Text style={[styles.mobileObsDate, { color: item.accentColor, fontFamily: fonts.sans }]}>
                        {item.dayNum} {item.monthShort}
                      </Text>
                      <Text numberOfLines={1} style={[styles.mobileObsName, { color: theme.textPrimary, fontFamily: fonts.sans }]}>
                        {item.title}
                      </Text>
                      <Text style={[styles.inspObsCulture, { color: theme.textMuted, fontFamily: fonts.sans }]}>
                        {item.tag}
                      </Text>
                    </Pressable>
                  ))
                )}
              </View>
            </View>
          )}
        </ScrollView>

        {isWide && renderDesktopInspector()}
      </View>

      <DayDetailSheet
        visible={detailVisible}
        bundle={selectedBundle}
        dayEvents={selectedDayEvents}
        onClose={() => setDetailVisible(false)}
        onAddEvent={handleOpenAddEvent}
        onEditEvent={handleOpenEditEvent}
      />

      <MonthYearPickerModal
        visible={dateJumpVisible}
        system={activeSystem}
        year={cursor.year}
        month={cursor.month}
        chineseIsLeapMonth={cursor.chineseIsLeapMonth}
        onClose={() => setDateJumpVisible(false)}
        onSelect={(y, m, isLeap) => {
          setCursor({
            system: activeSystem,
            year: y,
            month: m,
            ...(activeSystem === 'chinese' ? { chineseIsLeapMonth: Boolean(isLeap) } : {}),
          });
        }}
      />

      <EventEditorModal
        visible={editorVisible}
        initialDateIso={editorDateIso}
        editingEvent={editingEvent}
        onClose={() => setEditorVisible(false)}
        onSave={saveEvent}
        onDelete={removeEvent}
      />

      {/* Clean Calendar System Switcher Modal */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPickerVisible(false)}
        >
          <Pressable
            style={[
              styles.pickerSheet,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
            onPress={() => {}}
          >
            <Text style={[styles.pickerHeading, { color: theme.textMuted, fontFamily: fonts.sans }]}>
              {t.switchCalendar}
            </Text>
            {SYSTEM_TABS.map((tab) => {
              const isSelected = activeSystem === tab.key;
              const tabAccent = theme.accents[tab.key];
              const info = t.systemNames[tab.key];
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityLabel={`${tab.label} calendar`}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => handleSelectSystem(tab.key)}
                  style={({ pressed }) => [
                    styles.pickerOption,
                    isSelected && { backgroundColor: theme.surfaceElevated },
                    pressed && { opacity: 0.72 },
                  ]}
                >
                  <View style={[styles.pickerOptionDot, { backgroundColor: tabAccent.primary }]} />
                  <View style={styles.pickerOptionText}>
                    <Text
                      style={[
                        styles.pickerOptionTitle,
                        { color: theme.textPrimary, fontFamily: fonts.sans },
                      ]}
                    >
                      {info.title}
                    </Text>
                    <Text
                      style={[
                        styles.pickerOptionSub,
                        { color: theme.textMuted, fontFamily: fonts.sans },
                      ]}
                    >
                      {info.subtitle}
                    </Text>
                  </View>
                  {isSelected && <Check size={16} color={tabAccent.primary} />}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function InfoRow({
  label,
  value,
  native,
  nativeFont,
  theme,
  sansFont,
  isLast,
}: {
  label: string;
  value: string;
  native?: string;
  nativeFont?: string;
  theme: ReturnType<typeof useApp>['theme'];
  sansFont: string;
  isLast?: boolean;
}) {
  return (
    <View
      style={[
        styles.infoRow,
        !isLast && { borderBottomWidth: 1, borderBottomColor: theme.borderSubtle },
      ]}
    >
      <Text style={[styles.infoLabel, { color: theme.textMuted, fontFamily: sansFont }]}>
        {label}
      </Text>
      <View style={styles.infoValueCol}>
        <Text style={[styles.infoValue, { color: theme.textPrimary, fontFamily: sansFont }]}>
          {value}
        </Text>
        {Boolean(native) && (
          <Text style={[styles.infoNative, { color: theme.textSecondary, fontFamily: nativeFont ?? sansFont }]}>
            {native}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  shell: {
    flex: 1,
  },
  shellWide: {
    flexDirection: 'row',
  },
  mainScroll: {
    flex: 1,
    minWidth: 0,
  },
  mainContentWide: {
    flexGrow: 1,
  },
  mainContentMobile: {
    paddingBottom: 28,
  },
  compactTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 7,
  },
  pickerDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  pickerBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  todayInlineBtn: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  todayInlineText: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  pickerSheet: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 12,
    borderWidth: 1,
    padding: 8,
    gap: 2,
  },
  pickerHeading: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 8,
  },
  pickerOptionDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  pickerOptionText: {
    flex: 1,
    gap: 1,
  },
  pickerOptionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  pickerOptionSub: {
    fontSize: 12,
  },
  headerPadWide: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
  headerPadMobile: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  inspectorPane: {
    width: 350,
    flexShrink: 0,
    flexGrow: 0,
    borderLeftWidth: 1,
  },
  inspectorContent: {
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  inspectorBlock: {
    paddingBottom: 16,
    marginBottom: 16,
    borderBottomWidth: 1,
    gap: 8,
  },
  inspWeekday: {
    fontSize: 12,
    fontWeight: '600',
  },
  inspDateTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  inspProjected: {
    fontSize: 12,
    fontWeight: '500',
  },
  inspSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  inspRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inspCity: {
    fontSize: 11,
    fontWeight: '500',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
  },
  infoLabel: {
    fontSize: 12,
    width: 82,
  },
  infoValueCol: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    alignItems: 'flex-end',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  infoNative: {
    fontSize: 12,
    textAlign: 'right',
  },
  sunInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 4,
  },
  sunInlineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sunInlineVal: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  inspObsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  inspObsDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  inspObsText: {
    flex: 1,
    minWidth: 0,
  },
  inspObsTitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  inspObsSub: {
    fontSize: 12,
  },
  inspObsCulture: {
    fontSize: 11,
  },
  inspAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 5,
  },
  inspAddText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inspEmpty: {
    fontSize: 13,
    lineHeight: 18,
  },
  inspEventRow: {
    paddingVertical: 6,
    gap: 2,
  },
  inspEventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mobileBelow: {
    paddingHorizontal: 16,
  },
  mobileSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  mobileSummaryLeft: {
    flex: 1,
    gap: 2,
  },
  mobileSummaryEyebrow: {
    fontSize: 11,
    fontWeight: '600',
  },
  mobileSummaryTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  mobileSummarySub: {
    fontSize: 12,
  },
  mobileSummaryLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  mobileListSection: {
    paddingTop: 14,
    gap: 2,
  },
  mobileListTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  mobileObsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
  },
  mobileObsDate: {
    fontSize: 12,
    fontWeight: '600',
    width: 56,
    fontVariant: ['tabular-nums'],
  },
  mobileObsName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
});
