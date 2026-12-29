import { useRouter } from 'expo-router';
import { ArrowRight, CalendarCheck, Minus, Plus } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { getStrings } from '../../data/i18n';
import {
  CHINESE_MONTHS,
  GREGORIAN_MONTHS,
  HINDU_LUNAR_MONTHS,
  NEPALI_MONTHS,
  SAKA_MONTHS,
  TITHI_NAMES_15,
  WEEKDAYS,
} from '../../data/labels';
import {
  chineseLunarToGregorian,
  getChineseLeapMonth,
  gregorianToChinese,
} from '../../engine/chineseLunar';
import { getDayBundle } from '../../engine/dayBundle';
import { makeGregorianDate, parseIso } from '../../engine/gregorian';
import {
  bsToGregorian,
  gregorianToBs,
  isProjectedBsYear,
} from '../../engine/nepaliBS';
import {
  getPanchangSummary,
  hinduTithiToGregorian,
} from '../../engine/panchang';
import { gregorianToSaka, sakaToGregorian } from '../../engine/sakaSamvat';
import type {
  CalendarSystem,
  DayBundle,
  LunarSystem,
  Paksha,
} from '../../engine/types';

type IndianSubMode = 'saka' | 'tithi';

const SOURCE_TABS: readonly { key: CalendarSystem; label: string }[] = [
  { key: 'english', label: 'English' },
  { key: 'nepali', label: 'Nepali BS' },
  { key: 'indian', label: 'Indian' },
  { key: 'chinese', label: 'Chinese' },
];

function parsePositiveInt(text: string, fallback: number): number {
  const cleaned = text.replace(/[^\d]/g, '');
  if (!cleaned) return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

export default function ConvertScreen() {
  const router = useRouter();
  const {
    settings,
    theme,
    fonts,
    selectedIso,
    jumpToCalendarDate,
  } = useApp();
  const t = getStrings(settings.uiLanguage);

  const initialDates = useMemo(() => {
    const g = parseIso(selectedIso);
    const bs = gregorianToBs(g);
    const saka = gregorianToSaka(g);
    const panchang = getPanchangSummary(g, settings.location, settings.lunarSystem);
    const cn = gregorianToChinese(g);
    return { g, bs, saka, panchang, cn };
    // Initialize once from current selected date
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [sourceSystem, setSourceSystem] = useState<CalendarSystem>(
    settings.activeSystem,
  );

  // English inputs
  const [engYear, setEngYear] = useState(String(initialDates.g.year));
  const [engMonth, setEngMonth] = useState(initialDates.g.month);
  const [engDay, setEngDay] = useState(String(initialDates.g.day));

  // Nepali BS inputs
  const [bsYear, setBsYear] = useState(String(initialDates.bs.year));
  const [bsMonth, setBsMonth] = useState(initialDates.bs.month);
  const [bsDay, setBsDay] = useState(String(initialDates.bs.day));

  // Indian inputs (Saka + Hindu Tithi Lookup)
  const [indianSubMode, setIndianSubMode] = useState<IndianSubMode>('saka');
  const [sakaYear, setSakaYear] = useState(String(initialDates.saka.year));
  const [sakaMonth, setSakaMonth] = useState(initialDates.saka.month);
  const [sakaDay, setSakaDay] = useState(String(initialDates.saka.day));

  const [tithiGregYear, setTithiGregYear] = useState(
    String(initialDates.g.year),
  );
  const [tithiLunarMonth, setTithiLunarMonth] = useState(
    initialDates.panchang.lunarMonthIndex,
  );
  const [tithiPaksha, setTithiPaksha] = useState<Paksha>(
    initialDates.panchang.paksha,
  );
  const [tithiNum, setTithiNum] = useState(
    ((initialDates.panchang.tithi.index - 1) % 15) + 1,
  );
  const [tithiLunarSystem, setTithiLunarSystem] = useState<LunarSystem>(
    settings.lunarSystem,
  );
  const [preferAdhik, setPreferAdhik] = useState(false);

  // Chinese Lunar inputs
  const [cnYear, setCnYear] = useState(String(initialDates.cn.lunarYear));
  const [cnMonth, setCnMonth] = useState(initialDates.cn.lunarMonth);
  const [cnDay, setCnDay] = useState(String(initialDates.cn.lunarDay));
  const [cnIsLeap, setCnIsLeap] = useState(initialDates.cn.isLeapMonth);
  const [cnClamp30, setCnClamp30] = useState(true);

  const activeAccent = theme.accents[sourceSystem];
  const showNative = settings.nativeScriptEnabled;

  const cnYearNum = parsePositiveInt(cnYear, 2024);
  const leapMonthInCnYear = useMemo(() => {
    try {
      return getChineseLeapMonth(cnYearNum);
    } catch {
      return 0;
    }
  }, [cnYearNum]);

  const conversionResult = useMemo<{
    bundle: DayBundle | null;
    error: string | null;
  }>(() => {
    try {
      let g;
      if (sourceSystem === 'english') {
        const y = Number(engYear);
        const d = Number(engDay);
        if (!Number.isInteger(y) || !Number.isInteger(d)) {
          throw new RangeError('Enter valid integer year and day values.');
        }
        g = makeGregorianDate(y, engMonth, d);
      } else if (sourceSystem === 'nepali') {
        const y = Number(bsYear);
        const d = Number(bsDay);
        if (!Number.isInteger(y) || !Number.isInteger(d)) {
          throw new RangeError('Enter valid integer BS year and day values.');
        }
        g = bsToGregorian(y, bsMonth, d);
      } else if (sourceSystem === 'indian') {
        if (indianSubMode === 'saka') {
          const y = Number(sakaYear);
          const d = Number(sakaDay);
          if (!Number.isInteger(y) || !Number.isInteger(d)) {
            throw new RangeError('Enter valid integer Saka year and day values.');
          }
          g = sakaToGregorian(y, sakaMonth, d);
        } else {
          const y = Number(tithiGregYear);
          if (!Number.isInteger(y) || y < 1913 || y > 2044) {
            throw new RangeError('Enter a Gregorian year between 1913 and 2044.');
          }
          g = hinduTithiToGregorian(
            {
              gregorianYear: y,
              lunarMonthIndex: tithiLunarMonth,
              paksha: tithiPaksha,
              tithiNumber: tithiNum,
              lunarSystem: tithiLunarSystem,
              preferAdhik,
            },
            settings.location,
          );
        }
      } else {
        const y = Number(cnYear);
        const d = Number(cnDay);
        if (!Number.isInteger(y) || !Number.isInteger(d)) {
          throw new RangeError('Enter valid integer Chinese lunar year and day.');
        }
        g = chineseLunarToGregorian(y, cnMonth, d, cnIsLeap, cnClamp30);
      }

      const bundle = getDayBundle(g, {
        location: settings.location,
        lunarSystem: settings.lunarSystem,
        festivalFilters: settings.festivalFilters,
      });
      return { bundle, error: null };
    } catch (err) {
      return {
        bundle: null,
        error:
          err instanceof Error ? err.message : 'Unable to convert this date.',
      };
    }
  }, [
    sourceSystem,
    engYear,
    engMonth,
    engDay,
    bsYear,
    bsMonth,
    bsDay,
    indianSubMode,
    sakaYear,
    sakaMonth,
    sakaDay,
    tithiGregYear,
    tithiLunarMonth,
    tithiPaksha,
    tithiNum,
    tithiLunarSystem,
    preferAdhik,
    cnYear,
    cnMonth,
    cnDay,
    cnIsLeap,
    cnClamp30,
    settings.location,
    settings.lunarSystem,
    settings.festivalFilters,
  ]);

  const handleViewInCalendar = () => {
    if (!conversionResult.bundle) return;
    jumpToCalendarDate(conversionResult.bundle.gregorian.iso, sourceSystem);
    router.navigate('/');
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <Text
            style={[
              styles.pageTitle,
              { color: theme.textPrimary, fontFamily: fonts.sans },
            ]}
          >
            {t.convertTitle}
          </Text>
          <Text
            style={[
              styles.pageSub,
              { color: theme.textSecondary, fontFamily: fonts.sans },
            ]}
          >
            {t.convertSub}
          </Text>
        </View>

        {/* Source Selector */}
        <View
          style={[
            styles.switcher,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
            },
          ]}
        >
          {SOURCE_TABS.map((tab) => {
            const selected = sourceSystem === tab.key;
            const tabAccent = theme.accents[tab.key];
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setSourceSystem(tab.key)}
                style={[
                  styles.switcherTab,
                  selected && { backgroundColor: tabAccent.primary },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.switcherText,
                    {
                      color: selected
                        ? tabAccent.onPrimary
                        : theme.textSecondary,
                      fontFamily: fonts.sans,
                      fontWeight: selected ? '700' : '600',
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Source Inputs Card */}
        <View
          style={[
            styles.inputCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderTopColor: activeAccent.primary,
            },
          ]}
        >
          {sourceSystem === 'english' && (
            <View style={styles.formGap}>
              <View style={styles.rowFields}>
                <View style={styles.flexField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Year (1913–2044)
                  </Text>
                  <TextInput
                    accessibilityLabel="English year"
                    keyboardType="number-pad"
                    value={engYear}
                    onChangeText={setEngYear}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>

                <View style={styles.flexField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Day (1–31)
                  </Text>
                  <TextInput
                    accessibilityLabel="English day"
                    keyboardType="number-pad"
                    value={engDay}
                    onChangeText={setEngDay}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>
              </View>

              <MonthStepper
                label="Month"
                valueText={`${engMonth}. ${GREGORIAN_MONTHS[engMonth - 1].en}`}
                onPrev={() => setEngMonth((m) => (m === 1 ? 12 : m - 1))}
                onNext={() => setEngMonth((m) => (m === 12 ? 1 : m + 1))}
                theme={theme}
                sansFont={fonts.sans}
              />
            </View>
          )}

          {sourceSystem === 'nepali' && (
            <View style={styles.formGap}>
              <View style={styles.rowHeader}>
                <Text
                  style={[
                    styles.fieldLabel,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  Bikram Sambat (1970–2100 BS)
                </Text>
                {isProjectedBsYear(Number(bsYear)) && (
                  <View
                    style={[
                      styles.projectedBadge,
                      { backgroundColor: theme.projectedBadgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.projectedText,
                        { color: theme.projectedBadgeText, fontFamily: fonts.sans },
                      ]}
                    >
                      Projected
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.rowFields}>
                <View style={styles.flexField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    BS Year
                  </Text>
                  <TextInput
                    accessibilityLabel="Nepali BS year"
                    keyboardType="number-pad"
                    value={bsYear}
                    onChangeText={setBsYear}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>

                <View style={styles.flexField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    BS Day (1–32)
                  </Text>
                  <TextInput
                    accessibilityLabel="Nepali BS day"
                    keyboardType="number-pad"
                    value={bsDay}
                    onChangeText={setBsDay}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>
              </View>

              <MonthStepper
                label="BS Month"
                valueText={`${bsMonth}. ${NEPALI_MONTHS[bsMonth - 1].en}${
                  showNative ? ` (${NEPALI_MONTHS[bsMonth - 1].ne})` : ''
                }`}
                onPrev={() => setBsMonth((m) => (m === 1 ? 12 : m - 1))}
                onNext={() => setBsMonth((m) => (m === 12 ? 1 : m + 1))}
                theme={theme}
                sansFont={fonts.sans}
                nativeFont={showNative ? fonts.devanagari : undefined}
              />
            </View>
          )}

          {sourceSystem === 'indian' && (
            <View style={styles.formGap}>
              <View style={styles.subToggleRow}>
                {(
                  [
                    { key: 'saka', label: 'Saka Samvat' },
                    { key: 'tithi', label: 'Hindu Tithi Lookup' },
                  ] as const
                ).map((mode) => {
                  const selected = indianSubMode === mode.key;
                  return (
                    <Pressable
                      key={mode.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setIndianSubMode(mode.key)}
                      style={[
                        styles.subToggleBtn,
                        {
                          backgroundColor: selected
                            ? activeAccent.tint
                            : theme.background,
                          borderColor: selected
                            ? activeAccent.primary
                            : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subToggleText,
                          {
                            color: selected
                              ? activeAccent.primary
                              : theme.textSecondary,
                            fontFamily: fonts.sans,
                          },
                        ]}
                      >
                        {mode.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {indianSubMode === 'saka' ? (
                <>
                  <View style={styles.rowFields}>
                    <View style={styles.flexField}>
                      <Text
                        style={[
                          styles.fieldLabel,
                          { color: theme.textSecondary, fontFamily: fonts.sans },
                        ]}
                      >
                        Saka Year (1835–1966)
                      </Text>
                      <TextInput
                        accessibilityLabel="Saka year"
                        keyboardType="number-pad"
                        value={sakaYear}
                        onChangeText={setSakaYear}
                        style={[
                          styles.input,
                          {
                            backgroundColor: theme.background,
                            borderColor: theme.border,
                            color: theme.textPrimary,
                            fontFamily: fonts.sans,
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.flexField}>
                      <Text
                        style={[
                          styles.fieldLabel,
                          { color: theme.textSecondary, fontFamily: fonts.sans },
                        ]}
                      >
                        Saka Day (1–31)
                      </Text>
                      <TextInput
                        accessibilityLabel="Saka day"
                        keyboardType="number-pad"
                        value={sakaDay}
                        onChangeText={setSakaDay}
                        style={[
                          styles.input,
                          {
                            backgroundColor: theme.background,
                            borderColor: theme.border,
                            color: theme.textPrimary,
                            fontFamily: fonts.sans,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <MonthStepper
                    label="Saka Month"
                    valueText={`${sakaMonth}. ${SAKA_MONTHS[sakaMonth - 1].en}${
                      showNative ? ` (${SAKA_MONTHS[sakaMonth - 1].hi})` : ''
                    }`}
                    onPrev={() => setSakaMonth((m) => (m === 1 ? 12 : m - 1))}
                    onNext={() => setSakaMonth((m) => (m === 12 ? 1 : m + 1))}
                    theme={theme}
                    sansFont={fonts.sans}
                    nativeFont={showNative ? fonts.devanagari : undefined}
                  />
                </>
              ) : (
                <>
                  <View style={styles.rowFields}>
                    <View style={styles.flexField}>
                      <Text
                        style={[
                          styles.fieldLabel,
                          { color: theme.textSecondary, fontFamily: fonts.sans },
                        ]}
                      >
                        Gregorian Year
                      </Text>
                      <TextInput
                        accessibilityLabel="Tithi lookup Gregorian year"
                        keyboardType="number-pad"
                        value={tithiGregYear}
                        onChangeText={setTithiGregYear}
                        style={[
                          styles.input,
                          {
                            backgroundColor: theme.background,
                            borderColor: theme.border,
                            color: theme.textPrimary,
                            fontFamily: fonts.sans,
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.flexField}>
                      <Text
                        style={[
                          styles.fieldLabel,
                          { color: theme.textSecondary, fontFamily: fonts.sans },
                        ]}
                      >
                        Paksha
                      </Text>
                      <View style={styles.pakshaRow}>
                        {(['Shukla', 'Krishna'] as const).map((p) => {
                          const sel = tithiPaksha === p;
                          return (
                            <Pressable
                              key={p}
                              accessibilityRole="button"
                              onPress={() => setTithiPaksha(p)}
                              style={[
                                styles.pakshaBtn,
                                {
                                  backgroundColor: sel
                                    ? activeAccent.primary
                                    : theme.background,
                                  borderColor: sel
                                    ? activeAccent.primary
                                    : theme.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.pakshaText,
                                  {
                                    color: sel
                                      ? activeAccent.onPrimary
                                      : theme.textPrimary,
                                    fontFamily: fonts.sans,
                                  },
                                ]}
                              >
                                {p}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>

                  <MonthStepper
                    label="Lunar Month"
                    valueText={`${tithiLunarMonth}. ${
                      HINDU_LUNAR_MONTHS[tithiLunarMonth - 1].en
                    }`}
                    onPrev={() =>
                      setTithiLunarMonth((m) => (m === 1 ? 12 : m - 1))
                    }
                    onNext={() =>
                      setTithiLunarMonth((m) => (m === 12 ? 1 : m + 1))
                    }
                    theme={theme}
                    sansFont={fonts.sans}
                  />

                  <MonthStepper
                    label="Tithi"
                    valueText={`${tithiNum}. ${
                      tithiPaksha === 'Krishna' && tithiNum === 15
                        ? 'Amavasya'
                        : TITHI_NAMES_15[tithiNum - 1].en
                    }`}
                    onPrev={() => setTithiNum((t) => (t === 1 ? 15 : t - 1))}
                    onNext={() => setTithiNum((t) => (t === 15 ? 1 : t + 1))}
                    theme={theme}
                    sansFont={fonts.sans}
                  />

                  <View style={styles.subToggleRow}>
                    {(['purnimanta', 'amanta'] as const).map((conv) => {
                      const sel = tithiLunarSystem === conv;
                      return (
                        <Pressable
                          key={conv}
                          accessibilityRole="button"
                          onPress={() => setTithiLunarSystem(conv)}
                          style={[
                            styles.subToggleBtn,
                            {
                              backgroundColor: sel
                                ? activeAccent.tint
                                : theme.background,
                              borderColor: sel
                                ? activeAccent.primary
                                : theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.subToggleText,
                              {
                                color: sel
                                  ? activeAccent.primary
                                  : theme.textSecondary,
                                fontFamily: fonts.sans,
                              },
                            ]}
                          >
                            {conv === 'purnimanta' ? 'Purnimanta' : 'Amanta'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.switchRow}>
                    <Text
                      style={[
                        styles.switchLabel,
                        { color: theme.textPrimary, fontFamily: fonts.sans },
                      ]}
                    >
                      Prefer Adhik Maas if present
                    </Text>
                    <Switch
                      accessibilityLabel="Prefer Adhik Maas"
                      value={preferAdhik}
                      onValueChange={setPreferAdhik}
                      trackColor={{
                        false: theme.border,
                        true: activeAccent.primary,
                      }}
                    />
                  </View>
                </>
              )}
            </View>
          )}

          {sourceSystem === 'chinese' && (
            <View style={styles.formGap}>
              <View style={styles.rowFields}>
                <View style={styles.flexField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Lunar Year (1913–2044)
                  </Text>
                  <TextInput
                    accessibilityLabel="Chinese lunar year"
                    keyboardType="number-pad"
                    value={cnYear}
                    onChangeText={setCnYear}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>

                <View style={styles.flexField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Lunar Day (1–30)
                  </Text>
                  <TextInput
                    accessibilityLabel="Chinese lunar day"
                    keyboardType="number-pad"
                    value={cnDay}
                    onChangeText={setCnDay}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>
              </View>

              <MonthStepper
                label="Lunar Month"
                valueText={`${cnMonth}. ${CHINESE_MONTHS[cnMonth - 1].en} (${
                  CHINESE_MONTHS[cnMonth - 1].pinyin
                })${showNative ? ` ${CHINESE_MONTHS[cnMonth - 1].hanzi}` : ''}`}
                onPrev={() => setCnMonth((m) => (m === 1 ? 12 : m - 1))}
                onNext={() => setCnMonth((m) => (m === 12 ? 1 : m + 1))}
                theme={theme}
                sansFont={fonts.sans}
                nativeFont={showNative ? fonts.sc : undefined}
              />

              <View style={styles.switchRow}>
                <View style={styles.switchTextBlock}>
                  <Text
                    style={[
                      styles.switchLabel,
                      { color: theme.textPrimary, fontFamily: fonts.sans },
                    ]}
                  >
                    Leap Month (闰月)
                  </Text>
                  <Text
                    style={[
                      styles.switchHint,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    {leapMonthInCnYear > 0
                      ? `Year ${cnYearNum} has Leap Month ${leapMonthInCnYear}`
                      : `Year ${cnYearNum} has no leap month`}
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Chinese leap month"
                  value={cnIsLeap}
                  onValueChange={setCnIsLeap}
                  trackColor={{
                    false: theme.border,
                    true: activeAccent.primary,
                  }}
                />
              </View>

              <View style={styles.switchRow}>
                <Text
                  style={[
                    styles.switchLabel,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  Clamp Day 30 to 29 on short months
                </Text>
                <Switch
                  accessibilityLabel="Clamp Day 30"
                  value={cnClamp30}
                  onValueChange={setCnClamp30}
                  trackColor={{
                    false: theme.border,
                    true: activeAccent.primary,
                  }}
                />
              </View>
            </View>
          )}
        </View>

        {/* Validation Error or Simultaneous 4-Calendar Results */}
        {conversionResult.error ? (
          <View
            style={[
              styles.errorCard,
              {
                backgroundColor:
                  theme.mode === 'dark' ? '#450A0A' : '#FEF2F2',
                borderColor: theme.solarTerm,
              },
            ]}
          >
            <Text
              style={[
                styles.errorText,
                { color: theme.solarTerm, fontFamily: fonts.sans },
              ]}
            >
              {conversionResult.error}
            </Text>
          </View>
        ) : (
          conversionResult.bundle && (
            <View style={styles.resultsSection}>
              <View style={styles.resultsHeader}>
                <Text
                  style={[
                    styles.resultsLabel,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {t.equivalentDates.toUpperCase()}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View in Calendar"
                  onPress={handleViewInCalendar}
                  style={[
                    styles.jumpBtn,
                    { backgroundColor: activeAccent.primary },
                  ]}
                >
                  <CalendarCheck size={15} color={activeAccent.onPrimary} />
                  <Text
                    style={[
                      styles.jumpBtnText,
                      { color: activeAccent.onPrimary, fontFamily: fonts.sans },
                    ]}
                  >
                    View in Calendar
                  </Text>
                  <ArrowRight size={14} color={activeAccent.onPrimary} />
                </Pressable>
              </View>

              {/* English */}
              <View
                style={[
                  styles.outCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.english.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.outTag,
                    { color: theme.accents.english.primary, fontFamily: fonts.sans },
                  ]}
                >
                  English (Gregorian)
                </Text>
                <Text
                  style={[
                    styles.outMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {WEEKDAYS[conversionResult.bundle.gregorian.dayOfWeek].en},{' '}
                  {GREGORIAN_MONTHS[conversionResult.bundle.gregorian.month - 1].en}{' '}
                  {conversionResult.bundle.gregorian.day},{' '}
                  {conversionResult.bundle.gregorian.year}
                </Text>
                <Text
                  style={[
                    styles.outSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  ISO: {conversionResult.bundle.gregorian.iso}
                </Text>
              </View>

              {/* Nepali BS */}
              <View
                style={[
                  styles.outCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.nepali.primary,
                  },
                ]}
              >
                <View style={styles.rowHeader}>
                  <Text
                    style={[
                      styles.outTag,
                      { color: theme.accents.nepali.primary, fontFamily: fonts.sans },
                    ]}
                  >
                    Nepali (Bikram Sambat)
                  </Text>
                  {conversionResult.bundle.nepali.isProjected && (
                    <View
                      style={[
                        styles.projectedBadge,
                        { backgroundColor: theme.projectedBadgeBg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.projectedText,
                          { color: theme.projectedBadgeText, fontFamily: fonts.sans },
                        ]}
                      >
                        Projected
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.outMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {conversionResult.bundle.nepali.monthNameEn}{' '}
                  {conversionResult.bundle.nepali.day},{' '}
                  {conversionResult.bundle.nepali.year} BS
                </Text>
                {showNative && (
                  <Text
                    style={[
                      styles.outNative,
                      { color: theme.textPrimary, fontFamily: fonts.devanagari },
                    ]}
                  >
                    {conversionResult.bundle.nepali.monthNameNe}{' '}
                    {conversionResult.bundle.nepali.day},{' '}
                    {conversionResult.bundle.nepali.year} (
                    {conversionResult.bundle.nepali.dayOfWeekNe})
                  </Text>
                )}
                <Text
                  style={[
                    styles.outSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {conversionResult.bundle.nepali.dayOfWeekEn} · BS{' '}
                  {conversionResult.bundle.nepali.bsString}
                  {conversionResult.bundle.nepali.isProjected
                    ? ' · Provisional (2084–2100 BS)'
                    : ''}
                </Text>
              </View>

              {/* Indian Saka + Panchang */}
              <View
                style={[
                  styles.outCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.indian.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.outTag,
                    { color: theme.accents.indian.primary, fontFamily: fonts.sans },
                  ]}
                >
                  Indian (Saka Samvat & Panchang)
                </Text>
                <Text
                  style={[
                    styles.outMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {conversionResult.bundle.panchang.saka.monthNameEn}{' '}
                  {conversionResult.bundle.panchang.saka.day},{' '}
                  {conversionResult.bundle.panchang.saka.year} Saka
                </Text>
                {showNative && (
                  <Text
                    style={[
                      styles.outNative,
                      { color: theme.textPrimary, fontFamily: fonts.devanagari },
                    ]}
                  >
                    {conversionResult.bundle.panchang.saka.monthNameHi}{' '}
                    {conversionResult.bundle.panchang.saka.day} ·{' '}
                    {conversionResult.bundle.panchang.lunarMonthNameHi}{' '}
                    {conversionResult.bundle.panchang.pakshaHi}{' '}
                    {conversionResult.bundle.panchang.tithi.nameHi}
                  </Text>
                )}
                <Text
                  style={[
                    styles.outSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {conversionResult.bundle.panchang.lunarMonthNameEn} ·{' '}
                  {conversionResult.bundle.panchang.paksha}{' '}
                  {conversionResult.bundle.panchang.tithi.nameEn} ·{' '}
                  {conversionResult.bundle.panchang.nakshatra.nameEn}
                </Text>
              </View>

              {/* Chinese Lunisolar */}
              <View
                style={[
                  styles.outCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.chinese.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.outTag,
                    { color: theme.accents.chinese.primary, fontFamily: fonts.sans },
                  ]}
                >
                  Chinese (Lunisolar)
                </Text>
                <Text
                  style={[
                    styles.outMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {conversionResult.bundle.chinese.monthEn}{' '}
                  {conversionResult.bundle.chinese.dayEn},{' '}
                  {conversionResult.bundle.chinese.lunarYear}
                </Text>
                {showNative && (
                  <Text
                    style={[
                      styles.outNative,
                      { color: theme.textPrimary, fontFamily: fonts.sc },
                    ]}
                  >
                    {conversionResult.bundle.chinese.monthHanzi}
                    {conversionResult.bundle.chinese.dayHanzi} ·{' '}
                    {conversionResult.bundle.chinese.yearGanZhiHanzi}年 (
                    {conversionResult.bundle.chinese.zodiacHanzi})
                  </Text>
                )}
                <Text
                  style={[
                    styles.outSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {conversionResult.bundle.chinese.monthPinyin}{' '}
                  {conversionResult.bundle.chinese.dayPinyin} ·{' '}
                  {conversionResult.bundle.chinese.yearGanZhiPinyin} (
                  {conversionResult.bundle.chinese.zodiacEn})
                  {conversionResult.bundle.chinese.solarTerm
                    ? ` · ${conversionResult.bundle.chinese.solarTerm.nameEn}`
                    : ''}
                </Text>
              </View>
            </View>
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

interface MonthStepperProps {
  label: string;
  valueText: string;
  onPrev: () => void;
  onNext: () => void;
  theme: ReturnType<typeof useApp>['theme'];
  sansFont: string;
  nativeFont?: string;
}

function MonthStepper({
  label,
  valueText,
  onPrev,
  onNext,
  theme,
  sansFont,
  nativeFont,
}: MonthStepperProps) {
  return (
    <View style={styles.stepperGroup}>
      <Text
        style={[
          styles.fieldLabel,
          { color: theme.textSecondary, fontFamily: sansFont },
        ]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.stepperBox,
          { backgroundColor: theme.background, borderColor: theme.border },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Previous ${label}`}
          onPress={onPrev}
          style={[
            styles.stepperBtn,
            {
              borderRightWidth: StyleSheet.hairlineWidth,
              borderRightColor: theme.border,
            },
          ]}
        >
          <Minus size={16} color={theme.textPrimary} />
        </Pressable>
        <Text
          numberOfLines={1}
          style={[
            styles.stepperVal,
            {
              color: theme.textPrimary,
              fontFamily: nativeFont ?? sansFont,
            },
          ]}
        >
          {valueText}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Next ${label}`}
          onPress={onNext}
          style={[
            styles.stepperBtn,
            {
              borderLeftWidth: StyleSheet.hairlineWidth,
              borderLeftColor: theme.border,
            },
          ]}
        >
          <Plus size={16} color={theme.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
  },
  pageHeader: {
    gap: 3,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  switcher: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  switcherTab: {
    flex: 1,
    minHeight: 42,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  switcherText: {
    fontSize: 12,
  },
  inputCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderTopWidth: 3,
    padding: 14,
  },
  formGap: {
    gap: 12,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  flexField: {
    flex: 1,
    gap: 5,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    minHeight: 44,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  stepperGroup: {
    gap: 5,
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    minHeight: 44,
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 46,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperVal: {
    flex: 1,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 8,
  },
  subToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  subToggleBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  subToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pakshaRow: {
    flexDirection: 'row',
    gap: 6,
  },
  pakshaBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pakshaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchTextBlock: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  switchHint: {
    fontSize: 12,
  },
  projectedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  projectedText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  errorCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  resultsSection: {
    gap: 10,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  resultsLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  jumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  jumpBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  outCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 2,
  },
  outTag: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  outMain: {
    fontSize: 16,
    fontWeight: '700',
  },
  outNative: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 1,
  },
  outSub: {
    fontSize: 12,
    marginTop: 1,
  },
});
