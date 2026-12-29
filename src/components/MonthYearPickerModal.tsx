import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import {
  CHINESE_MONTHS,
  GREGORIAN_MONTHS,
  NEPALI_MONTHS,
  SAKA_MONTHS,
} from '../data/labels';
import { getChineseLeapMonth } from '../engine/chineseLunar';
import type { CalendarSystem } from '../engine/types';

export interface MonthYearPickerModalProps {
  visible: boolean;
  system: CalendarSystem;
  year: number;
  month: number;
  chineseIsLeapMonth?: boolean;
  onClose: () => void;
  onSelect: (year: number, month: number, chineseIsLeapMonth?: boolean) => void;
}

const YEAR_BOUNDS: Record<CalendarSystem, { min: number; max: number }> = {
  english: { min: 1913, max: 2044 },
  nepali: { min: 1970, max: 2100 },
  indian: { min: 1835, max: 1966 },
  chinese: { min: 1913, max: 2044 },
};

function getMonthNames(system: CalendarSystem): { index: number; label: string }[] {
  if (system === 'nepali') {
    return NEPALI_MONTHS.map((m) => ({ index: m.index, label: m.en }));
  }
  if (system === 'indian') {
    return SAKA_MONTHS.map((m) => ({ index: m.index, label: m.en }));
  }
  if (system === 'chinese') {
    return CHINESE_MONTHS.map((m) => ({ index: m.index, label: m.en }));
  }
  return GREGORIAN_MONTHS.map((m, idx) => ({
    index: idx + 1,
    label: m.en,
  }));
}

export function MonthYearPickerModal({
  visible,
  system,
  year,
  month,
  chineseIsLeapMonth,
  onClose,
  onSelect,
}: MonthYearPickerModalProps) {
  const { theme, fonts } = useApp();
  const accent = theme.accents[system];
  const bounds = YEAR_BOUNDS[system];

  const [yearInput, setYearInput] = useState(String(year));
  const [draftMonth, setDraftMonth] = useState(month);
  const [draftLeap, setDraftLeap] = useState(Boolean(chineseIsLeapMonth));
  const [monthOpen, setMonthOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      setYearInput(String(year));
      setDraftMonth(month);
      setDraftLeap(Boolean(chineseIsLeapMonth));
      setMonthOpen(false);
    }
  }, [visible, year, month, chineseIsLeapMonth]);

  const parsed = Number(yearInput);
  const isValidYear =
    /^\d{4}$/.test(yearInput) &&
    Number.isInteger(parsed) &&
    parsed >= bounds.min &&
    parsed <= bounds.max;

  const clampedYear = Number.isInteger(parsed)
    ? Math.min(bounds.max, Math.max(bounds.min, parsed))
    : year;

  const months = getMonthNames(system);
  const leftCol = months.slice(0, 6);
  const rightCol = months.slice(6, 12);

  const chineseLeap =
    system === 'chinese' && isValidYear ? getChineseLeapMonth(parsed) : 0;

  const activeMonthLabel =
    draftLeap && system === 'chinese'
      ? `Leap Month ${draftMonth}`
      : months.find((m) => m.index === draftMonth)?.label ?? months[0].label;

  const suffix = system === 'nepali' ? ' BS' : system === 'indian' ? ' Saka' : '';
  const noSelect =
    Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : undefined;
  const noOutline =
    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : undefined;

  const handleApply = () => {
    const targetYear = isValidYear ? parsed : clampedYear;
    const validLeap = system === 'chinese' && draftLeap && chineseLeap === draftMonth;
    onSelect(targetYear, draftMonth, validLeap);
    onClose();
  };

  const renderMonthItem = (m: { index: number; label: string }) => {
    const selected = draftMonth === m.index && !draftLeap;
    return (
      <Pressable
        key={`m-${m.index}`}
        onPress={() => {
          setDraftMonth(m.index);
          setDraftLeap(false);
          setMonthOpen(false);
        }}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.popoverItem,
          noOutline,
          {
            backgroundColor: selected
              ? accent.tint
              : hovered || pressed
                ? theme.surfaceElevated
                : 'transparent',
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.popoverItemText,
            {
              color: selected ? accent.primary : theme.textPrimary,
              fontFamily: fonts.sans,
              fontWeight: selected ? '600' : '400',
            },
            noSelect,
          ]}
        >
          {m.label}
        </Text>
        {selected && <Check size={13} color={accent.primary} />}
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (monthOpen) {
            setMonthOpen(false);
          } else {
            onClose();
          }
        }}
      >
        <Pressable
          onPress={() => {
            if (monthOpen) setMonthOpen(false);
          }}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              shadowColor: '#000',
              shadowOpacity: theme.mode === 'dark' ? 0.5 : 0.16,
              shadowRadius: 28,
              shadowOffset: { width: 0, height: 14 },
              elevation: 10,
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.borderSubtle }]}>
            <Text
              style={[
                styles.title,
                { color: theme.textPrimary, fontFamily: fonts.sans },
                noSelect,
              ]}
            >
              Jump to Date
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close picker"
              onPress={onClose}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.closeBtn,
                noOutline,
                (hovered || pressed) && { backgroundColor: theme.surfaceElevated },
              ]}
            >
              <X size={16} color={theme.textSecondary} />
            </Pressable>
          </View>

          {/* Year Field */}
          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={[styles.label, { color: theme.textSecondary, fontFamily: fonts.sans }, noSelect]}>
                Year
              </Text>
              <Text
                style={[
                  styles.rangeHint,
                  {
                    color:
                      !isValidYear && yearInput.length === 4
                        ? theme.solarTerm
                        : theme.textMuted,
                    fontFamily: fonts.sans,
                  },
                  noSelect,
                ]}
              >
                {bounds.min}–{bounds.max}{suffix}
                {system === 'nepali' && isValidYear && parsed >= 2084
                  ? ' · Projected'
                  : ''}
              </Text>
            </View>

            <View style={styles.yearRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous year"
                disabled={clampedYear <= bounds.min}
                onPress={() =>
                  setYearInput(String(Math.max(bounds.min, clampedYear - 1)))
                }
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.stepBtn,
                  noOutline,
                  {
                    borderColor: theme.border,
                    backgroundColor:
                      hovered || pressed ? theme.surfaceElevated : theme.surfaceSubtle,
                    opacity: clampedYear <= bounds.min ? 0.3 : 1,
                  },
                ]}
              >
                <ChevronLeft size={16} color={theme.textPrimary} />
              </Pressable>

              <TextInput
                accessibilityLabel={`Year (${bounds.min} to ${bounds.max})`}
                value={yearInput}
                onChangeText={(txt) => {
                  setYearInput(txt.replace(/[^\d]/g, '').slice(0, 4));
                  setDraftLeap(false);
                }}
                onSubmitEditing={handleApply}
                keyboardType="number-pad"
                maxLength={4}
                selectTextOnFocus
                placeholder={String(year)}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.yearInput,
                  noOutline,
                  {
                    color: theme.textPrimary,
                    backgroundColor: theme.surfaceSubtle,
                    borderColor:
                      isValidYear || yearInput.length < 4
                        ? theme.border
                        : theme.solarTerm,
                    fontFamily: fonts.sans,
                  },
                ]}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next year"
                disabled={clampedYear >= bounds.max}
                onPress={() =>
                  setYearInput(String(Math.min(bounds.max, clampedYear + 1)))
                }
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.stepBtn,
                  noOutline,
                  {
                    borderColor: theme.border,
                    backgroundColor:
                      hovered || pressed ? theme.surfaceElevated : theme.surfaceSubtle,
                    opacity: clampedYear >= bounds.max ? 0.3 : 1,
                  },
                ]}
              >
                <ChevronRight size={16} color={theme.textPrimary} />
              </Pressable>
            </View>
          </View>

          {/* Month Field with Floating 2-Column Popover (never shifts modal, zero OS select) */}
          <View style={[styles.field, styles.dropdownAnchor]}>
            <Text style={[styles.label, { color: theme.textSecondary, fontFamily: fonts.sans }, noSelect]}>
              Month
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Select month, currently ${activeMonthLabel}`}
              onPress={() => setMonthOpen((v) => !v)}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.dropdownBtn,
                noOutline,
                {
                  backgroundColor:
                    hovered || pressed ? theme.surfaceElevated : theme.surfaceSubtle,
                  borderColor: monthOpen ? accent.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.dropdownText,
                  { color: theme.textPrimary, fontFamily: fonts.sans },
                  noSelect,
                ]}
              >
                {activeMonthLabel}
              </Text>
              <ChevronDown
                size={15}
                color={monthOpen ? accent.primary : theme.textSecondary}
                style={{
                  transform: [{ rotate: monthOpen ? '180deg' : '0deg' }],
                }}
              />
            </Pressable>

            {monthOpen && (
              <Pressable
                onPress={() => {}}
                style={[
                  styles.floatingPopover,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    shadowColor: '#000',
                    shadowOpacity: theme.mode === 'dark' ? 0.55 : 0.14,
                    shadowRadius: 22,
                    shadowOffset: { width: 0, height: 10 },
                    elevation: 12,
                  },
                ]}
              >
                <View style={styles.popoverCols}>
                  <View style={styles.popoverCol}>{leftCol.map(renderMonthItem)}</View>
                  <View
                    style={[
                      styles.popoverDivider,
                      { backgroundColor: theme.borderSubtle },
                    ]}
                  />
                  <View style={styles.popoverCol}>{rightCol.map(renderMonthItem)}</View>
                </View>

                {chineseLeap > 0 && (
                  <Pressable
                    onPress={() => {
                      setDraftMonth(chineseLeap);
                      setDraftLeap(true);
                      setMonthOpen(false);
                    }}
                    style={[
                      styles.leapRow,
                      noOutline,
                      {
                        borderTopColor: theme.borderSubtle,
                        backgroundColor: draftLeap ? accent.tint : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.popoverItemText,
                        {
                          color: draftLeap ? accent.primary : theme.textPrimary,
                          fontFamily: fonts.sans,
                          fontWeight: '600',
                        },
                        noSelect,
                      ]}
                    >
                      Leap Month {chineseLeap} (闰{chineseLeap}月)
                    </Text>
                    {draftLeap && <Check size={13} color={accent.primary} />}
                  </Pressable>
                )}
              </Pressable>
            )}
          </View>

          {/* Actions */}
          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.cancelBtn,
                noOutline,
                {
                  borderColor: theme.border,
                  backgroundColor:
                    hovered || pressed ? theme.surfaceElevated : 'transparent',
                },
              ]}
            >
              <Text style={[styles.cancelText, { color: theme.textSecondary, fontFamily: fonts.sans }, noSelect]}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={handleApply}
              style={({ pressed }) => [
                styles.goBtn,
                noOutline,
                {
                  backgroundColor: accent.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.goText, { color: accent.onPrimary, fontFamily: fonts.sans }, noSelect]}>
                Jump
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 356,
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    gap: 16,
    overflow: 'visible',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  field: {
    gap: 7,
  },
  dropdownAnchor: {
    position: 'relative',
    zIndex: 50,
  },
  fieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  rangeHint: {
    fontSize: 11,
    fontWeight: '500',
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 8,
  },
  stepBtn: {
    width: 38,
    height: 38,
    flexShrink: 0,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearInput: {
    flex: 1,
    minWidth: 0,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 10,
  },
  dropdownBtn: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: 14,
    fontWeight: '500',
  },
  floatingPopover: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    padding: 6,
    zIndex: 100,
  },
  popoverCols: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 4,
  },
  popoverCol: {
    flex: 1,
    gap: 2,
  },
  popoverDivider: {
    width: 1,
    marginVertical: 4,
  },
  popoverItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  popoverItemText: {
    fontSize: 13,
  },
  leapRow: {
    marginTop: 4,
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  cancelBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '600',
  },
  goBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
