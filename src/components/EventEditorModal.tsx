import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Trash2, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { gregorianToChinese } from '../engine/chineseLunar';
import { parseIso } from '../engine/gregorian';
import { gregorianToBs } from '../engine/nepaliBS';
import { getPanchangSummary } from '../engine/panchang';
import type { CalendarSystem } from '../engine/types';
import type {
  CalendarEvent,
  RecurrenceAnchor,
  RecurrenceFrequency,
  RecurrenceRule,
} from '../storage/types';

export interface EventEditorModalProps {
  visible: boolean;
  initialDateIso: string;
  editingEvent: CalendarEvent | null;
  onClose: () => void;
  onSave: (event: CalendarEvent) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const REMINDER_OPTIONS: readonly { label: string; value: number | null }[] = [
  { label: 'None', value: null },
  { label: 'At time', value: 0 },
  { label: '15m before', value: 15 },
  { label: '1h before', value: 60 },
  { label: '1d before', value: 1440 },
];

const FREQUENCY_OPTIONS: readonly { label: string; value: RecurrenceFrequency }[] = [
  { label: 'One-time', value: 'none' },
  { label: 'Yearly', value: 'yearly' },
  { label: 'Monthly', value: 'monthly' },
];

const ANCHOR_OPTIONS: readonly { label: string; value: RecurrenceAnchor }[] = [
  { label: 'Gregorian', value: 'gregorian' },
  { label: 'Nepali BS', value: 'bikram_sambat' },
  { label: 'Chinese Lunar', value: 'chinese_lunar' },
  { label: 'Hindu Tithi', value: 'hindu_tithi' },
];

const SYSTEM_COLORS: readonly { label: string; value: CalendarSystem }[] = [
  { label: 'English', value: 'english' },
  { label: 'Nepali', value: 'nepali' },
  { label: 'Indian', value: 'indian' },
  { label: 'Chinese', value: 'chinese' },
];

function generateUuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isValidTimeLocal(str: string): boolean {
  const m = /^(\d{2}):(\d{2})$/.exec(str.trim());
  if (!m) return false;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

export function EventEditorModal({
  visible,
  initialDateIso,
  editingEvent,
  onClose,
  onSave,
  onDelete,
}: EventEditorModalProps) {
  const { settings, theme, fonts } = useApp();
  const activeAccent = theme.accents[settings.activeSystem];

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [anchorIso, setAnchorIso] = useState(initialDateIso);
  const [isAllDay, setIsAllDay] = useState(true);
  const [timeStr, setTimeStr] = useState('09:00');
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(15);
  const [colorTag, setColorTag] = useState<CalendarSystem>(settings.activeSystem);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('none');
  const [anchor, setAnchor] = useState<RecurrenceAnchor>('gregorian');
  const [adhikPolicy, setAdhikPolicy] =
    useState<RecurrenceRule['adhikMaasPolicy']>('regular_only');
  const [leapPolicy, setLeapPolicy] =
    useState<RecurrenceRule['leapMonthPolicy']>('regular_month');
  const [clampMissingDay, setClampMissingDay] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    if (editingEvent) {
      setTitle(editingEvent.title);
      setNotes(editingEvent.notes ?? '');
      setAnchorIso(editingEvent.anchorGregorianIso);
      setIsAllDay(!editingEvent.timeLocal);
      setTimeStr(editingEvent.timeLocal ?? '09:00');
      setReminderMinutes(editingEvent.reminderMinutesBefore);
      setColorTag(editingEvent.colorTag ?? settings.activeSystem);
      setFrequency(editingEvent.recurrence.frequency);
      setAnchor(editingEvent.recurrence.anchor);
      setAdhikPolicy(editingEvent.recurrence.adhikMaasPolicy);
      setLeapPolicy(editingEvent.recurrence.leapMonthPolicy);
      setClampMissingDay(editingEvent.recurrence.clampMissingDay);
    } else {
      setTitle('');
      setNotes('');
      setAnchorIso(initialDateIso);
      setIsAllDay(true);
      setTimeStr('09:00');
      setReminderMinutes(15);
      setColorTag(settings.activeSystem);
      setFrequency('none');
      const defaultAnchor: RecurrenceAnchor =
        settings.activeSystem === 'nepali'
          ? 'bikram_sambat'
          : settings.activeSystem === 'chinese'
            ? 'chinese_lunar'
            : settings.activeSystem === 'indian'
              ? 'hindu_tithi'
              : 'gregorian';
      setAnchor(defaultAnchor);
      setAdhikPolicy('regular_only');
      setLeapPolicy('regular_month');
      setClampMissingDay(true);
    }
  }, [visible, editingEvent, initialDateIso, settings.activeSystem]);

  const derivedAnchorSummary = useMemo(() => {
    if (frequency === 'none') return null;
    try {
      const g = parseIso(anchorIso);
      if (anchor === 'gregorian') {
        return frequency === 'yearly'
          ? `Every year on ${g.month}/${g.day} (Gregorian)`
          : `Every month on day ${g.day} (Gregorian)`;
      }
      if (anchor === 'bikram_sambat') {
        const bs = gregorianToBs(g);
        return frequency === 'yearly'
          ? `Every year on ${bs.monthNameEn} ${bs.day} (BS)`
          : `Every BS month on day ${bs.day}`;
      }
      if (anchor === 'chinese_lunar') {
        const cn = gregorianToChinese(g);
        return frequency === 'yearly'
          ? `Every year on ${cn.monthEn} ${cn.dayEn} (Chinese Lunar)`
          : `Every lunar month on ${cn.dayEn} (Chinese Lunar)`;
      }
      const p = getPanchangSummary(g, settings.location, settings.lunarSystem);
      return frequency === 'yearly'
        ? `Every year on ${p.lunarMonthNameEn} ${p.paksha} ${p.tithi.nameEn} (${settings.lunarSystem})`
        : `Every lunar month on ${p.paksha} ${p.tithi.nameEn}`;
    } catch {
      return 'Enter a valid date (1913-04-13 to 2044-04-12) to preview recurrence.';
    }
  }, [anchorIso, anchor, frequency, settings.location, settings.lunarSystem]);

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Please enter an event title.');
      return;
    }

    let g;
    try {
      g = parseIso(anchorIso);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Invalid date. Use YYYY-MM-DD within 1913-04-13 to 2044-04-12.',
      );
      return;
    }

    const trimmedTime = timeStr.trim();
    if (!isAllDay && !isValidTimeLocal(trimmedTime)) {
      setErrorMsg('Time must be in 24-hour HH:MM format (e.g., 09:30 or 18:45).');
      return;
    }

    const bs = gregorianToBs(g);
    const cn = gregorianToChinese(g);
    const panchang = getPanchangSummary(g, settings.location, settings.lunarSystem);

    const recurrence: RecurrenceRule = {
      anchor,
      frequency,
      gregorianMonth: g.month,
      gregorianDay: g.day,
      bsMonth: bs.month,
      bsDay: bs.day,
      chineseMonth: cn.lunarMonth,
      chineseDay: cn.lunarDay,
      chineseIsLeapMonth: cn.isLeapMonth,
      hinduLunarMonth: panchang.lunarMonthIndex,
      hinduPaksha: panchang.paksha,
      hinduTithiNumber: ((panchang.tithi.index - 1) % 15) + 1,
      hinduLunarSystem: settings.lunarSystem,
      adhikMaasPolicy: adhikPolicy,
      leapMonthPolicy: leapPolicy,
      clampMissingDay,
    };

    const nowIso = new Date().toISOString();
    const nextEvent: CalendarEvent = {
      id: editingEvent?.id ?? generateUuidV4(),
      title: trimmedTitle,
      notes: notes.trim() ? notes.trim() : undefined,
      anchorGregorianIso: g.iso,
      timeLocal: isAllDay ? undefined : trimmedTime,
      reminderMinutesBefore: reminderMinutes,
      colorTag,
      recurrence,
      createdAtIso: editingEvent?.createdAtIso ?? nowIso,
      updatedAtIso: nowIso,
    };

    setSaving(true);
    try {
      await onSave(nextEvent);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save event.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingEvent || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(editingEvent.id);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to delete event.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.background, borderColor: theme.border },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text
              style={[
                styles.headerTitle,
                { color: theme.textPrimary, fontFamily: fonts.sans },
              ]}
            >
              {editingEvent ? 'Edit Event' : 'New Event'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close event editor"
              onPress={onClose}
              style={[
                styles.closeButton,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <X size={18} color={theme.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {Boolean(errorMsg) && (
              <View
                style={[
                  styles.errorBox,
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
                  {errorMsg}
                </Text>
              </View>
            )}

            {/* Title */}
            <View style={styles.fieldGroup}>
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                Title
              </Text>
              <TextInput
                accessibilityLabel="Event title"
                placeholder="e.g., Family Puja, Birthday, Anniversary"
                placeholderTextColor={theme.textMuted}
                value={title}
                onChangeText={setTitle}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                    fontFamily: fonts.sans,
                  },
                ]}
              />
            </View>

            {/* Anchor Date */}
            <View style={styles.fieldGroup}>
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                Date (YYYY-MM-DD)
              </Text>
              <TextInput
                accessibilityLabel="Anchor Gregorian date"
                placeholder="2024-04-13"
                placeholderTextColor={theme.textMuted}
                value={anchorIso}
                onChangeText={setAnchorIso}
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                    fontFamily: fonts.sans,
                  },
                ]}
              />
            </View>

            {/* Time */}
            <View
              style={[
                styles.rowCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.switchRow}>
                <Text
                  style={[
                    styles.switchLabel,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  All-day event
                </Text>
                <Switch
                  accessibilityLabel="All-day event"
                  value={isAllDay}
                  onValueChange={setIsAllDay}
                  trackColor={{
                    false: theme.border,
                    true: activeAccent.primary,
                  }}
                />
              </View>
              {!isAllDay && (
                <View style={styles.timeInputRow}>
                  <Text
                    style={[
                      styles.label,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Time (24h HH:MM)
                  </Text>
                  <TextInput
                    accessibilityLabel="Event time HH:MM"
                    placeholder="09:00"
                    placeholderTextColor={theme.textMuted}
                    value={timeStr}
                    onChangeText={setTimeStr}
                    style={[
                      styles.input,
                      styles.smallInput,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>
              )}
            </View>

            {/* Reminder */}
            <View style={styles.fieldGroup}>
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                Reminder
              </Text>
              <View style={styles.chipsWrap}>
                {REMINDER_OPTIONS.map((opt) => {
                  const selected = reminderMinutes === opt.value;
                  return (
                    <Pressable
                      key={String(opt.value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setReminderMinutes(opt.value)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected
                            ? activeAccent.primary
                            : theme.surface,
                          borderColor: selected
                            ? activeAccent.primary
                            : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: selected
                              ? activeAccent.onPrimary
                              : theme.textPrimary,
                            fontFamily: fonts.sans,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Recurrence Frequency */}
            <View style={styles.fieldGroup}>
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                Repeat Frequency
              </Text>
              <View style={styles.chipsWrap}>
                {FREQUENCY_OPTIONS.map((opt) => {
                  const selected = frequency === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setFrequency(opt.value)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected
                            ? activeAccent.primary
                            : theme.surface,
                          borderColor: selected
                            ? activeAccent.primary
                            : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: selected
                              ? activeAccent.onPrimary
                              : theme.textPrimary,
                            fontFamily: fonts.sans,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Recurrence Anchor & Edge Policies */}
            {frequency !== 'none' && (
              <View
                style={[
                  styles.rowCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text
                  style={[
                    styles.label,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  Recurrence Calendar Anchor
                </Text>
                <View style={styles.chipsWrap}>
                  {ANCHOR_OPTIONS.map((opt) => {
                    const selected = anchor === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setAnchor(opt.value)}
                        style={[
                          styles.chip,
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
                            styles.chipText,
                            {
                              color: selected
                                ? activeAccent.primary
                                : theme.textPrimary,
                              fontFamily: fonts.sans,
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {Boolean(derivedAnchorSummary) && (
                  <Text
                    style={[
                      styles.previewText,
                      { color: activeAccent.primary, fontFamily: fonts.sans },
                    ]}
                  >
                    {derivedAnchorSummary}
                  </Text>
                )}

                <View style={styles.switchRow}>
                  <Text
                    style={[
                      styles.switchLabel,
                      { color: theme.textPrimary, fontFamily: fonts.sans },
                    ]}
                  >
                    Clamp missing day (e.g. Feb 29, Day 30/32)
                  </Text>
                  <Switch
                    accessibilityLabel="Clamp missing day"
                    value={clampMissingDay}
                    onValueChange={setClampMissingDay}
                    trackColor={{
                      false: theme.border,
                      true: activeAccent.primary,
                    }}
                  />
                </View>

                {anchor === 'chinese_lunar' && (
                  <View style={styles.subPolicyBlock}>
                    <Text
                      style={[
                        styles.label,
                        { color: theme.textSecondary, fontFamily: fonts.sans },
                      ]}
                    >
                      Leap Month Policy
                    </Text>
                    <View style={styles.chipsWrap}>
                      {(
                        [
                          { label: 'Regular month', value: 'regular_month' },
                          { label: 'Leap only', value: 'leap_only' },
                          { label: 'Skip leap', value: 'skip' },
                        ] as const
                      ).map((opt) => {
                        const selected = leapPolicy === opt.value;
                        return (
                          <Pressable
                            key={opt.value}
                            accessibilityRole="button"
                            onPress={() => setLeapPolicy(opt.value)}
                            style={[
                              styles.chip,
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
                                styles.chipText,
                                {
                                  color: selected
                                    ? activeAccent.primary
                                    : theme.textPrimary,
                                  fontFamily: fonts.sans,
                                },
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}

                {anchor === 'hindu_tithi' && (
                  <View style={styles.subPolicyBlock}>
                    <Text
                      style={[
                        styles.label,
                        { color: theme.textSecondary, fontFamily: fonts.sans },
                      ]}
                    >
                      Adhik Maas Policy
                    </Text>
                    <View style={styles.chipsWrap}>
                      {(
                        [
                          { label: 'Regular only', value: 'regular_only' },
                          { label: 'Include Adhik', value: 'include_adhik' },
                          { label: 'Skip', value: 'skip' },
                        ] as const
                      ).map((opt) => {
                        const selected = adhikPolicy === opt.value;
                        return (
                          <Pressable
                            key={opt.value}
                            accessibilityRole="button"
                            onPress={() => setAdhikPolicy(opt.value)}
                            style={[
                              styles.chip,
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
                                styles.chipText,
                                {
                                  color: selected
                                    ? activeAccent.primary
                                    : theme.textPrimary,
                                  fontFamily: fonts.sans,
                                },
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Color Tag */}
            <View style={styles.fieldGroup}>
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                Calendar Color Tag
              </Text>
              <View style={styles.chipsWrap}>
                {SYSTEM_COLORS.map((opt) => {
                  const selected = colorTag === opt.value;
                  const swatch = theme.accents[opt.value].primary;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      onPress={() => setColorTag(opt.value)}
                      style={[
                        styles.chip,
                        styles.colorChip,
                        {
                          backgroundColor: selected
                            ? theme.accents[opt.value].tint
                            : theme.surface,
                          borderColor: selected ? swatch : theme.border,
                        },
                      ]}
                    >
                      <View
                        style={[styles.colorDot, { backgroundColor: swatch }]}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: selected ? swatch : theme.textPrimary,
                            fontFamily: fonts.sans,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Notes */}
            <View style={styles.fieldGroup}>
              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                Notes (optional)
              </Text>
              <TextInput
                accessibilityLabel="Event notes"
                placeholder="Optional details..."
                placeholderTextColor={theme.textMuted}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={3}
                style={[
                  styles.input,
                  styles.notesInput,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                    fontFamily: fonts.sans,
                  },
                ]}
              />
            </View>

            {/* Footer Actions */}
            <View style={styles.footerRow}>
              {editingEvent && onDelete && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete event"
                  disabled={saving}
                  onPress={handleDelete}
                  style={[
                    styles.deleteBtn,
                    {
                      borderColor: theme.solarTerm,
                      backgroundColor:
                        theme.mode === 'dark' ? '#450A0A' : '#FEF2F2',
                    },
                  ]}
                >
                  <Trash2 size={16} color={theme.solarTerm} />
                  <Text
                    style={[
                      styles.deleteBtnText,
                      { color: theme.solarTerm, fontFamily: fonts.sans },
                    ]}
                  >
                    Delete
                  </Text>
                </Pressable>
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save Event"
                disabled={saving}
                onPress={handleSave}
                style={[
                  styles.saveBtn,
                  {
                    backgroundColor: activeAccent.primary,
                    opacity: saving ? 0.6 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.saveBtnText,
                    { color: activeAccent.onPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {saving ? 'Saving...' : 'Save Event'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '92%',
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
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
    paddingBottom: 32,
    gap: 14,
  },
  errorBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  smallInput: {
    width: 110,
  },
  notesInput: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  rowCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  timeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorChip: {
    flexDirection: 'row',
    gap: 6,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  previewText: {
    fontSize: 12,
    fontWeight: '600',
  },
  subPolicyBlock: {
    gap: 6,
    marginTop: 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  deleteBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
