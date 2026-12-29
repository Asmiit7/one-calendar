import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Sparkles,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { getStrings } from '../data/i18n';
import { GREGORIAN_MONTHS, WEEKDAYS } from '../data/labels';
import { getPanchangDetail } from '../engine/panchang';
import type {
  CultureTag,
  DayBundle,
  HinduPanchangDetail,
  TimedPanchangElement,
} from '../engine/types';
import type { CalendarEvent } from '../storage/types';

export interface DayDetailSheetProps {
  visible: boolean;
  bundle: DayBundle | null;
  dayEvents: CalendarEvent[];
  onClose: () => void;
  onAddEvent: (gregorianIso: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
}

const CULTURE_BADGE_LABELS: Record<CultureTag, string> = {
  nepali: 'Nepali',
  indian: 'Indian',
  chinese: 'Chinese',
  hinduAstronomical: 'Astronomical',
  solarTerm: 'Solar Term',
  global: 'Global',
};

function formatTransitionsSummary(
  transitions: TimedPanchangElement[],
  includeHi: boolean,
): { primary: string; native?: string; extra?: string } {
  const first = transitions[0];
  if (!first) {
    return { primary: '—' };
  }
  const endPart = first.endsAtLocalStr ? `until ${first.endsAtLocalStr}` : '';
  const primary = endPart ? `${first.nameEn} (${endPart})` : first.nameEn;
  const native = includeHi ? first.nameHi : undefined;
  const extra =
    transitions.length > 1
      ? `Next: ${transitions
          .slice(1)
          .map((t) =>
            t.endsAtLocalStr
              ? `${t.nameEn} (until ${t.endsAtLocalStr})`
              : t.nameEn,
          )
          .join(', ')}`
      : undefined;
  return { primary, native, extra };
}

export function DayDetailSheet({
  visible,
  bundle,
  dayEvents,
  onClose,
  onAddEvent,
  onEditEvent,
}: DayDetailSheetProps) {
  const { settings, theme, fonts } = useApp();
  const t = getStrings(settings.uiLanguage);

  const [panchangDetail, setPanchangDetail] = useState<HinduPanchangDetail | null>(null);

  useEffect(() => {
    if (!visible || !bundle) {
      setPanchangDetail(null);
      return;
    }
    let cancelled = false;
    // Defer transition bisection one frame so the sheet slides open without blocking the JS thread.
    const timer = setTimeout(() => {
      if (cancelled) return;
      const computed = getPanchangDetail(
        bundle.gregorian,
        settings.location,
        settings.lunarSystem,
      );
      if (!cancelled) {
        setPanchangDetail(computed);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, bundle, settings.location, settings.lunarSystem]);

  if (!bundle) {
    return null;
  }

  const { gregorian, nepali, panchang, chinese, festivals } = bundle;
  const activeAccent = theme.accents[settings.activeSystem];
  const weekdayLabel = WEEKDAYS[gregorian.dayOfWeek];
  const gregMonthLabel = GREGORIAN_MONTHS[gregorian.month - 1];
  const showNative = settings.nativeScriptEnabled;

  const tithiRow = panchangDetail
    ? formatTransitionsSummary(panchangDetail.tithiTransitions, showNative)
    : { primary: panchang.tithi.nameEn, native: showNative ? panchang.tithi.nameHi : undefined };
  const nakRow = panchangDetail
    ? formatTransitionsSummary(panchangDetail.nakshatraTransitions, showNative)
    : { primary: panchang.nakshatra.nameEn, native: showNative ? panchang.nakshatra.nameHi : undefined };
  const yogaRow = panchangDetail
    ? formatTransitionsSummary(panchangDetail.yogaTransitions, showNative)
    : { primary: panchang.yoga.nameEn, native: showNative ? panchang.yoga.nameHi : undefined };
  const karanaRow = panchangDetail
    ? formatTransitionsSummary(panchangDetail.karanaTransitions, showNative)
    : { primary: panchang.karana.nameEn, native: showNative ? panchang.karana.nameHi : undefined };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss day details"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Sheet Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <View style={styles.headerTextBlock}>
              <View style={styles.headerTitleRow}>
                <Text
                  style={[
                    styles.headerTitle,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {weekdayLabel.en}, {gregMonthLabel.en} {gregorian.day},{' '}
                  {gregorian.year}
                </Text>
                {nepali.isProjected && (
                  <View
                    style={[
                      styles.projectedBadge,
                      { backgroundColor: theme.projectedBadgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.projectedBadgeText,
                        { color: theme.projectedBadgeText, fontFamily: fonts.sans },
                      ]}
                    >
                      Projected
                    </Text>
                  </View>
                )}
              </View>
              {nepali.isProjected && (
                <Text
                  style={[
                    styles.projectedNote,
                    { color: theme.projectedBadgeText, fontFamily: fonts.sans },
                  ]}
                >
                  2084–2100 BS dates are provisional beyond published Nepal Panchanga tables.
                </Text>
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close day details"
              onPress={onClose}
              style={[
                styles.closeButton,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <X size={18} color={theme.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 4 Equivalent Calendar Cards */}
            <Text
              style={[
                styles.sectionLabel,
                { color: theme.textSecondary, fontFamily: fonts.sans },
              ]}
            >
              {t.equivalentDates.toUpperCase()}
            </Text>

            <View style={styles.calendarCards}>
              {/* English */}
              <View
                style={[
                  styles.calCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.english.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.calTag,
                    { color: theme.accents.english.primary, fontFamily: fonts.sans },
                  ]}
                >
                  English (Gregorian)
                </Text>
                <Text
                  style={[
                    styles.calMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {gregMonthLabel.en} {gregorian.day}, {gregorian.year} ({gregorian.iso})
                </Text>
                <Text
                  style={[
                    styles.calSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {weekdayLabel.en} · {gregorian.isLeapYear ? 'Leap Year' : 'Common Year'}
                </Text>
              </View>

              {/* Nepali BS */}
              <View
                style={[
                  styles.calCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.nepali.primary,
                  },
                ]}
              >
                <View style={styles.calHeaderRow}>
                  <Text
                    style={[
                      styles.calTag,
                      { color: theme.accents.nepali.primary, fontFamily: fonts.sans },
                    ]}
                  >
                    Nepali (Bikram Sambat)
                  </Text>
                  {nepali.isProjected && (
                    <View
                      style={[
                        styles.inlinePill,
                        { backgroundColor: theme.projectedBadgeBg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.inlinePillText,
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
                    styles.calMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {nepali.monthNameEn} {nepali.day}, {nepali.year} BS
                </Text>
                {showNative && (
                  <Text
                    style={[
                      styles.calNative,
                      { color: theme.textPrimary, fontFamily: fonts.devanagari },
                    ]}
                  >
                    {nepali.monthNameNe} {nepali.day}, {nepali.year} ({nepali.dayOfWeekNe})
                  </Text>
                )}
                <Text
                  style={[
                    styles.calSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {nepali.dayOfWeekEn} · {nepali.monthDays}-day month
                </Text>
              </View>

              {/* Indian Saka + Lunar */}
              <View
                style={[
                  styles.calCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.indian.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.calTag,
                    { color: theme.accents.indian.primary, fontFamily: fonts.sans },
                  ]}
                >
                  Indian (Saka Samvat & Lunar)
                </Text>
                <Text
                  style={[
                    styles.calMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {panchang.saka.monthNameEn} {panchang.saka.day}, {panchang.saka.year} Saka
                </Text>
                {showNative && (
                  <Text
                    style={[
                      styles.calNative,
                      { color: theme.textPrimary, fontFamily: fonts.devanagari },
                    ]}
                  >
                    {panchang.saka.monthNameHi} {panchang.saka.day}, {panchang.saka.year} ·{' '}
                    {panchang.lunarMonthNameHi} {panchang.pakshaHi} {panchang.tithi.nameHi}
                  </Text>
                )}
                <Text
                  style={[
                    styles.calSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {panchang.lunarMonthNameEn} · {panchang.paksha} {panchang.tithi.nameEn} (
                  {panchang.lunarSystem === 'purnimanta' ? 'Purnimanta' : 'Amanta'})
                </Text>
              </View>

              {/* Chinese Lunisolar */}
              <View
                style={[
                  styles.calCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderLeftColor: theme.accents.chinese.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.calTag,
                    { color: theme.accents.chinese.primary, fontFamily: fonts.sans },
                  ]}
                >
                  Chinese (Lunisolar · UTC+8)
                </Text>
                <Text
                  style={[
                    styles.calMain,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {chinese.monthEn} {chinese.dayEn}, {chinese.lunarYear}
                </Text>
                {showNative && (
                  <Text
                    style={[
                      styles.calNative,
                      { color: theme.textPrimary, fontFamily: fonts.sc },
                    ]}
                  >
                    {chinese.monthHanzi}
                    {chinese.dayHanzi} · {chinese.yearGanZhiHanzi}年 ({chinese.zodiacHanzi})
                  </Text>
                )}
                <Text
                  style={[
                    styles.calSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {chinese.monthPinyin} {chinese.dayPinyin} · {chinese.yearGanZhiPinyin} (
                  {chinese.zodiacEn})
                </Text>
              </View>
            </View>

            {/* Full Hindu Panchang */}
            <View style={styles.sectionHeaderRow}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                {t.panchang.toUpperCase()}
              </Text>
              <View style={styles.panchangBadges}>
                <View
                  style={[
                    styles.inlinePill,
                    { backgroundColor: theme.accents.indian.tint },
                  ]}
                >
                  <Text
                    style={[
                      styles.inlinePillText,
                      { color: theme.accents.indian.primary, fontFamily: fonts.sans },
                    ]}
                  >
                    {panchang.lunarSystem === 'purnimanta' ? 'Purnimanta' : 'Amanta'}
                  </Text>
                </View>
                {panchang.isAdhikMaas && (
                  <View
                    style={[
                      styles.inlinePill,
                      { backgroundColor: theme.projectedBadgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.inlinePillText,
                        { color: theme.projectedBadgeText, fontFamily: fonts.sans },
                      ]}
                    >
                      Adhik Maas
                    </Text>
                  </View>
                )}
                {panchang.isKshayaMaas && (
                  <View
                    style={[
                      styles.inlinePill,
                      { backgroundColor: theme.projectedBadgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.inlinePillText,
                        { color: theme.projectedBadgeText, fontFamily: fonts.sans },
                      ]}
                    >
                      Kshaya Maas
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.cityRow}>
                <MapPin size={13} color={theme.textMuted} />
                <Text
                  style={[
                    styles.cityText,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {settings.location.name}
                </Text>
              </View>

              <View
                style={[
                  styles.sunRow,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                  },
                ]}
              >
                <View style={styles.sunItem}>
                  <Sunrise size={15} color={theme.accents.indian.primary} />
                  <Text
                    style={[
                      styles.sunLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Sunrise
                  </Text>
                  <Text
                    style={[
                      styles.sunVal,
                      { color: theme.textPrimary, fontFamily: fonts.sans },
                    ]}
                  >
                    {panchang.sunriseLocalStr}
                  </Text>
                </View>

                <View style={[styles.sunDivider, { backgroundColor: theme.border }]} />

                <View style={styles.sunItem}>
                  <Sunset size={15} color={theme.accents.nepali.primary} />
                  <Text
                    style={[
                      styles.sunLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Sunset
                  </Text>
                  <Text
                    style={[
                      styles.sunVal,
                      { color: theme.textPrimary, fontFamily: fonts.sans },
                    ]}
                  >
                    {panchang.sunsetLocalStr}
                  </Text>
                </View>
              </View>

              <PanchangRow
                label="Tithi"
                primary={`${panchang.paksha} ${tithiRow.primary}`}
                nativeText={tithiRow.native}
                extra={tithiRow.extra}
                themeText={theme.textPrimary}
                themeSecondary={theme.textSecondary}
                themeMuted={theme.textMuted}
                sansFont={fonts.sans}
                nativeFont={fonts.devanagari}
              />
              <PanchangRow
                label="Nakshatra"
                primary={nakRow.primary}
                nativeText={nakRow.native}
                extra={nakRow.extra}
                themeText={theme.textPrimary}
                themeSecondary={theme.textSecondary}
                themeMuted={theme.textMuted}
                sansFont={fonts.sans}
                nativeFont={fonts.devanagari}
              />
              <PanchangRow
                label="Yoga"
                primary={yogaRow.primary}
                nativeText={yogaRow.native}
                extra={yogaRow.extra}
                themeText={theme.textPrimary}
                themeSecondary={theme.textSecondary}
                themeMuted={theme.textMuted}
                sansFont={fonts.sans}
                nativeFont={fonts.devanagari}
              />
              <PanchangRow
                label="Karana"
                primary={karanaRow.primary}
                nativeText={karanaRow.native}
                extra={karanaRow.extra}
                themeText={theme.textPrimary}
                themeSecondary={theme.textSecondary}
                themeMuted={theme.textMuted}
                sansFont={fonts.sans}
                nativeFont={fonts.devanagari}
                isLast
              />
            </View>

            {/* Festivals & Solar Terms */}
            <Text
              style={[
                styles.sectionLabel,
                { color: theme.textSecondary, fontFamily: fonts.sans },
              ]}
            >
              {t.festivalsAndSolarTerms}
            </Text>

            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {festivals.length === 0 ? (
                <Text
                  style={[
                    styles.emptyText,
                    { color: theme.textMuted, fontFamily: fonts.sans },
                  ]}
                >
                  {t.noFestivalsToday}
                </Text>
              ) : (
                festivals.map((item, idx) => {
                  const isSolar = Boolean(item.isSolarTerm);
                  const badgeBg = isSolar
                    ? theme.mode === 'dark'
                      ? '#450A0A'
                      : '#FEF2F2'
                    : item.culture === 'nepali'
                      ? theme.accents.nepali.tint
                      : item.culture === 'indian' || item.culture === 'hinduAstronomical'
                        ? theme.accents.indian.tint
                        : theme.accents.chinese.tint;

                  const badgeColor = isSolar
                    ? theme.solarTerm
                    : item.culture === 'nepali'
                      ? theme.accents.nepali.primary
                      : item.culture === 'indian' || item.culture === 'hinduAstronomical'
                        ? theme.accents.indian.primary
                        : theme.accents.chinese.primary;

                  const nativeFont =
                    item.culture === 'chinese' || item.culture === 'solarTerm'
                      ? fonts.sc
                      : fonts.devanagari;

                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.festivalRow,
                        idx < festivals.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: theme.border,
                        },
                      ]}
                    >
                      <View style={styles.festivalTop}>
                        <View style={styles.festivalTitleCol}>
                          <Text
                            style={[
                              styles.festivalTitle,
                              { color: theme.textPrimary, fontFamily: fonts.sans },
                            ]}
                          >
                            {item.titleEn}
                          </Text>
                          {showNative && Boolean(item.titleNative) && (
                            <Text
                              style={[
                                styles.festivalNative,
                                { color: theme.textSecondary, fontFamily: nativeFont },
                              ]}
                            >
                              {item.titleNative}
                              {item.subtitlePinyin ? `  ·  ${item.subtitlePinyin}` : ''}
                            </Text>
                          )}
                          {!showNative && Boolean(item.subtitlePinyin) && (
                            <Text
                              style={[
                                styles.festivalSub,
                                { color: theme.textSecondary, fontFamily: fonts.sans },
                              ]}
                            >
                              {item.subtitlePinyin}
                            </Text>
                          )}
                        </View>

                        <View style={[styles.inlinePill, { backgroundColor: badgeBg }]}>
                          <Sparkles size={10} color={badgeColor} />
                          <Text
                            style={[
                              styles.inlinePillText,
                              { color: badgeColor, fontFamily: fonts.sans },
                            ]}
                          >
                            {CULTURE_BADGE_LABELS[item.culture]}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* Personal Events */}
            <View style={styles.sectionHeaderRow}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                {t.events.toUpperCase()} ({dayEvents.length})
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add Event"
                onPress={() => onAddEvent(gregorian.iso)}
                style={({ pressed }) => [
                  styles.addEventBtn,
                  {
                    backgroundColor: activeAccent.primary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Plus size={15} color={activeAccent.onPrimary} />
                <Text
                  style={[
                    styles.addEventText,
                    { color: activeAccent.onPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  Add Event
                </Text>
              </Pressable>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {dayEvents.length === 0 ? (
                <Text
                  style={[
                    styles.emptyText,
                    { color: theme.textMuted, fontFamily: fonts.sans },
                  ]}
                >
                  {t.noEvents}
                </Text>
              ) : (
                dayEvents.map((ev, idx) => {
                  const tagColor = ev.colorTag
                    ? theme.accents[ev.colorTag].primary
                    : activeAccent.primary;
                  return (
                    <Pressable
                      key={ev.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit event ${ev.title}`}
                      onPress={() => onEditEvent(ev)}
                      style={({ pressed }) => [
                        styles.eventRow,
                        idx < dayEvents.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: theme.border,
                        },
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <View
                        style={[styles.eventDot, { backgroundColor: tagColor }]}
                      />
                      <View style={styles.eventTextBlock}>
                        <Text
                          style={[
                            styles.eventTitle,
                            { color: theme.textPrimary, fontFamily: fonts.sans },
                          ]}
                        >
                          {ev.title}
                        </Text>
                        <View style={styles.eventMetaRow}>
                          <Clock size={11} color={theme.textMuted} />
                          <Text
                            style={[
                              styles.eventMeta,
                              { color: theme.textSecondary, fontFamily: fonts.sans },
                            ]}
                          >
                            {ev.timeLocal ?? 'All day'}
                          </Text>
                          <Calendar size={11} color={theme.textMuted} />
                          <Text
                            style={[
                              styles.eventMeta,
                              { color: theme.textSecondary, fontFamily: fonts.sans },
                            ]}
                          >
                            {ev.recurrence.frequency === 'none'
                              ? 'One-time'
                              : `${ev.recurrence.frequency} (${ev.recurrence.anchor.replace('_', ' ')})`}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

interface PanchangRowProps {
  label: string;
  primary: string;
  nativeText?: string;
  extra?: string;
  themeText: string;
  themeSecondary: string;
  themeMuted: string;
  sansFont: string;
  nativeFont: string;
  isLast?: boolean;
}

function PanchangRow({
  label,
  primary,
  nativeText,
  extra,
  themeText,
  themeSecondary,
  themeMuted,
  sansFont,
  nativeFont,
  isLast = false,
}: PanchangRowProps) {
  return (
    <View style={[styles.panchangRow, !isLast && styles.panchangRowBorder]}>
      <Text
        style={[
          styles.panchangLabel,
          { color: themeSecondary, fontFamily: sansFont },
        ]}
      >
        {label}
      </Text>
      <View style={styles.panchangValueCol}>
        <Text
          style={[
            styles.panchangVal,
            { color: themeText, fontFamily: sansFont },
          ]}
        >
          {primary}
        </Text>
        {Boolean(nativeText) && (
          <Text
            style={[
              styles.panchangNative,
              { color: themeSecondary, fontFamily: nativeFont },
            ]}
          >
            {nativeText}
          </Text>
        )}
        {Boolean(extra) && (
          <Text
            style={[
              styles.panchangExtra,
              { color: themeMuted, fontFamily: sansFont },
            ]}
          >
            {extra}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerTextBlock: {
    flex: 1,
    gap: 4,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  projectedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  projectedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  projectedNote: {
    fontSize: 12,
    lineHeight: 16,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 4,
  },
  calendarCards: {
    gap: 8,
  },
  calCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  calHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  calTag: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  calMain: {
    fontSize: 15,
    fontWeight: '700',
  },
  calNative: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 1,
  },
  calSub: {
    fontSize: 12,
    marginTop: 1,
  },
  panchangBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  inlinePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cityText: {
    fontSize: 12,
    fontWeight: '500',
  },
  sunRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  sunItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sunDivider: {
    width: 1,
    height: 18,
  },
  sunLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  sunVal: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  panchangRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 6,
    gap: 10,
  },
  panchangRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148, 163, 184, 0.25)',
  },
  panchangLabel: {
    fontSize: 13,
    fontWeight: '600',
    width: 82,
  },
  panchangValueCol: {
    flex: 1,
    gap: 2,
  },
  panchangVal: {
    fontSize: 13,
    fontWeight: '600',
  },
  panchangNative: {
    fontSize: 13,
  },
  panchangExtra: {
    fontSize: 11,
  },
  festivalRow: {
    paddingVertical: 8,
  },
  festivalTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  festivalTitleCol: {
    flex: 1,
    gap: 2,
  },
  festivalTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  festivalNative: {
    fontSize: 13,
  },
  festivalSub: {
    fontSize: 12,
  },
  emptyText: {
    fontSize: 13,
    paddingVertical: 4,
  },
  addEventBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 44,
    borderRadius: 10,
  },
  addEventText: {
    fontSize: 13,
    fontWeight: '600',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    minHeight: 44,
  },
  eventDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  eventTextBlock: {
    flex: 1,
    gap: 2,
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  eventMeta: {
    fontSize: 12,
    marginRight: 6,
  },
});
