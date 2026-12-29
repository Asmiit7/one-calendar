import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronLeft, ChevronRight, Info } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { getStrings } from '../data/i18n';
import type { CalendarSystem } from '../engine/types';

export interface CalendarHeaderProps {
  activeSystem: CalendarSystem;
  titleEn: string;
  titleNative?: string;
  subtitle?: string;
  locationLabel: string;
  isProjected: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
  onOpenPicker?: () => void;
  canGoPrev?: boolean;
  canGoNext?: boolean;
}

export function CalendarHeader({
  activeSystem,
  titleEn,
  titleNative,
  subtitle,
  locationLabel,
  isProjected,
  onPrevMonth,
  onNextMonth,
  onToday,
  onOpenPicker,
  canGoPrev = true,
  canGoNext = true,
}: CalendarHeaderProps) {
  const { settings, theme, fonts } = useApp();
  const t = getStrings(settings.uiLanguage);
  const accent = theme.accents[activeSystem];
  const [showProjectedInfo, setShowProjectedInfo] = useState(false);
  const nativeFont = activeSystem === 'chinese' ? fonts.sc : fonts.devanagari;

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <View style={styles.left}>
          <View style={styles.titleRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Change month and year, currently ${titleEn}`}
              onPress={onOpenPicker}
              disabled={!onOpenPicker}
              style={({ pressed }) => [
                styles.titlePickerBtn,
                { opacity: pressed && onOpenPicker ? 0.65 : 1 },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.titleEn,
                  { color: theme.textPrimary, fontFamily: fonts.sans },
                ]}
              >
                {titleEn}
              </Text>
              {onOpenPicker && <ChevronDown size={18} color={theme.textSecondary} />}
            </Pressable>
            {isProjected && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Projected Bikram Sambat years info"
                onPress={() => setShowProjectedInfo((v) => !v)}
                style={[
                  styles.projectedPill,
                  { backgroundColor: theme.projectedBadgeBg },
                ]}
              >
                <Info size={11} color={theme.projectedBadgeText} />
                <Text
                  style={[
                    styles.projectedPillText,
                    { color: theme.projectedBadgeText, fontFamily: fonts.sans },
                  ]}
                >
                  Projected
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.metaRow}>
            {settings.nativeScriptEnabled && Boolean(titleNative) && (
              <Text
                numberOfLines={1}
                style={[
                  styles.titleNative,
                  { color: accent.primary, fontFamily: nativeFont },
                ]}
              >
                {titleNative}
              </Text>
            )}
            {Boolean(subtitle) && (
              <Text
                numberOfLines={1}
                style={[
                  styles.subtitle,
                  { color: theme.textMuted, fontFamily: fonts.sans },
                ]}
              >
                {subtitle} · {locationLabel}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Jump to Today"
            onPress={onToday}
            style={({ pressed }) => [
              styles.todayBtn,
              {
                backgroundColor: accent.tint,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.todayText,
                { color: accent.primary, fontFamily: fonts.sans },
              ]}
            >
              {t.today}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            disabled={!canGoPrev}
            onPress={onPrevMonth}
            style={({ pressed }) => [
              styles.navBtn,
              { opacity: !canGoPrev ? 0.25 : pressed ? 0.55 : 1 },
            ]}
          >
            <ChevronLeft size={18} color={theme.textSecondary} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            disabled={!canGoNext}
            onPress={onNextMonth}
            style={({ pressed }) => [
              styles.navBtn,
              { opacity: !canGoNext ? 0.25 : pressed ? 0.55 : 1 },
            ]}
          >
            <ChevronRight size={18} color={theme.textSecondary} />
          </Pressable>
        </View>
      </View>

      {isProjected && showProjectedInfo && (
        <View
          style={[
            styles.projectedNote,
            { backgroundColor: theme.projectedBadgeBg },
          ]}
        >
          <Text
            style={[
              styles.projectedNoteText,
              { color: theme.projectedBadgeText, fontFamily: fonts.sans },
            ]}
          >
            Projected: 2084–2100 BS dates are provisional estimates beyond officially published Nepal Panchanga tables.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  left: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  titlePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  titleEn: {
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  titleNative: {
    fontSize: 13,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '400',
  },
  projectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  projectedPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 1,
  },
  todayBtn: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  todayText: {
    fontSize: 12,
    fontWeight: '600',
  },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectedNote: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  projectedNoteText: {
    fontSize: 12,
    lineHeight: 16,
  },
});
