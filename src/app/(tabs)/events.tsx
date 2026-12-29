import { useRouter } from 'expo-router';
import {
  Bell,
  Calendar,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EventEditorModal } from '../../components/EventEditorModal';
import { getTodayClampedIso, useApp } from '../../context/AppContext';
import { getStrings } from '../../data/i18n';
import {
  MAX_GREGORIAN_ISO,
  addDaysUnchecked,
  compareGregorian,
  makeGregorianDate,
  parseIso,
} from '../../engine/gregorian';
import { expandEventOccurrences } from '../../engine/recurrence';
import type { CalendarEvent, RecurrenceAnchor } from '../../storage/types';

type FilterMode = 'all' | 'one_time' | RecurrenceAnchor;

const FILTER_CHIPS: readonly { key: FilterMode; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'one_time', label: 'One-time' },
  { key: 'gregorian', label: 'Gregorian' },
  { key: 'bikram_sambat', label: 'Nepali BS' },
  { key: 'chinese_lunar', label: 'Chinese' },
  { key: 'hindu_tithi', label: 'Hindu Tithi' },
];

function formatReminderLabel(minutes: number | null): string {
  if (minutes === null) return 'No reminder';
  if (minutes === 0) return 'At time';
  if (minutes === 15) return '15m before';
  if (minutes === 60) return '1h before';
  if (minutes === 1440) return '1d before';
  return `${minutes}m before`;
}

function formatAnchorLabel(ev: CalendarEvent): string {
  if (ev.recurrence.frequency === 'none') return 'One-time';
  const freq = ev.recurrence.frequency === 'yearly' ? 'Yearly' : 'Monthly';
  const anchorMap: Record<RecurrenceAnchor, string> = {
    gregorian: 'Gregorian',
    bikram_sambat: 'Nepali BS',
    chinese_lunar: 'Chinese Lunar',
    hindu_tithi: 'Hindu Tithi',
  };
  return `${freq} · ${anchorMap[ev.recurrence.anchor]}`;
}

export default function EventsScreen() {
  const router = useRouter();
  const {
    settings,
    events,
    theme,
    activeAccent,
    fonts,
    selectedIso,
    saveEvent,
    removeEvent,
    jumpToCalendarDate,
  } = useApp();
  const t = getStrings(settings.uiLanguage);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const todayG = useMemo(() => parseIso(getTodayClampedIso()), []);
  const horizonEndG = useMemo(() => {
    const maxG = parseIso(MAX_GREGORIAN_ISO);
    const plus400 = addDaysUnchecked(todayG, 400);
    if (compareGregorian(plus400, maxG) > 0) return maxG;
    return makeGregorianDate(plus400.year, plus400.month, plus400.day);
  }, [todayG]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (filterMode === 'one_time' && ev.recurrence.frequency !== 'none') {
        return false;
      }
      if (
        filterMode !== 'all' &&
        filterMode !== 'one_time' &&
        (ev.recurrence.frequency === 'none' ||
          ev.recurrence.anchor !== filterMode)
      ) {
        return false;
      }
      if (q) {
        const hay = `${ev.title} ${ev.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, filterMode, searchQuery]);

  const nextOccurrenceById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const ev of filteredEvents) {
      try {
        const occs = expandEventOccurrences(
          ev,
          todayG,
          horizonEndG,
          settings.location,
        );
        map.set(ev.id, occs[0]?.iso ?? null);
      } catch {
        map.set(ev.id, null);
      }
    }
    return map;
  }, [filteredEvents, todayG, horizonEndG, settings.location]);

  const handleOpenNew = () => {
    setEditingEvent(null);
    setEditorVisible(true);
  };

  const handleOpenEdit = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEditorVisible(true);
  };

  const handleJumpToOccurrence = (iso: string, ev: CalendarEvent) => {
    jumpToCalendarDate(iso, ev.colorTag ?? settings.activeSystem);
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
        <View style={styles.headerRow}>
          <View style={styles.headerTitleCol}>
            <Text
              style={[
                styles.pageTitle,
                { color: theme.textPrimary, fontFamily: fonts.sans },
              ]}
            >
              {t.eventsTitle}
            </Text>
            <Text
              style={[
                styles.pageSub,
                { color: theme.textSecondary, fontFamily: fonts.sans },
              ]}
            >
              {t.eventsSub}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add Event"
            onPress={handleOpenNew}
            style={[styles.addBtn, { backgroundColor: activeAccent.primary }]}
          >
            <Plus size={16} color={activeAccent.onPrimary} />
            <Text
              style={[
                styles.addBtnText,
                { color: activeAccent.onPrimary, fontFamily: fonts.sans },
              ]}
            >
              {t.addEvent}
            </Text>
          </Pressable>
        </View>

        {/* Search Box */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Search size={16} color={theme.textMuted} />
          <TextInput
            accessibilityLabel="Search events"
            placeholder={t.searchEvents}
            placeholderTextColor={theme.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[
              styles.searchInput,
              { color: theme.textPrimary, fontFamily: fonts.sans },
            ]}
          />
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_CHIPS.map((chip) => {
            const selected = filterMode === chip.key;
            return (
              <Pressable
                key={chip.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setFilterMode(chip.key)}
                style={[
                  styles.filterChip,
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
                    styles.filterChipText,
                    {
                      color: selected
                        ? activeAccent.onPrimary
                        : theme.textSecondary,
                      fontFamily: fonts.sans,
                    },
                  ]}
                >
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Events List */}
        {filteredEvents.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Calendar size={28} color={theme.textMuted} />
            <Text
              style={[
                styles.emptyTitle,
                { color: theme.textPrimary, fontFamily: fonts.sans },
              ]}
            >
              {events.length === 0
                ? 'No personal events yet'
                : 'No matching events'}
            </Text>
            <Text
              style={[
                styles.emptyDesc,
                { color: theme.textSecondary, fontFamily: fonts.sans },
              ]}
            >
              Create reminders anchored to English, Nepali BS, Chinese lunar, or Hindu Tithi dates.
            </Text>
            {events.length === 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create Event"
                onPress={handleOpenNew}
                style={[
                  styles.emptyCta,
                  { backgroundColor: activeAccent.primary },
                ]}
              >
                <Plus size={16} color={activeAccent.onPrimary} />
                <Text
                  style={[
                    styles.emptyCtaText,
                    { color: activeAccent.onPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  Create Event
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.list}>
            {filteredEvents.map((ev) => {
              const tagAccent = ev.colorTag
                ? theme.accents[ev.colorTag]
                : activeAccent;
              const nextIso = nextOccurrenceById.get(ev.id) ?? null;

              return (
                <View
                  key={ev.id}
                  style={[
                    styles.eventCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderLeftColor: tagAccent.primary,
                    },
                  ]}
                >
                  <View style={styles.eventMainRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${ev.title} in calendar`}
                      onPress={() =>
                        handleJumpToOccurrence(
                          nextIso ?? ev.anchorGregorianIso,
                          ev,
                        )
                      }
                      style={styles.eventInfoCol}
                    >
                      <Text
                        style={[
                          styles.eventTitle,
                          { color: theme.textPrimary, fontFamily: fonts.sans },
                        ]}
                      >
                        {ev.title}
                      </Text>

                      <View style={styles.metaGrid}>
                        <View style={styles.metaItem}>
                          <Calendar size={12} color={theme.textMuted} />
                          <Text
                            style={[
                              styles.metaText,
                              {
                                color: theme.textSecondary,
                                fontFamily: fonts.sans,
                              },
                            ]}
                          >
                            {nextIso
                              ? `Next: ${nextIso}`
                              : `Anchor: ${ev.anchorGregorianIso}`}
                          </Text>
                        </View>

                        <View style={styles.metaItem}>
                          <Clock size={12} color={theme.textMuted} />
                          <Text
                            style={[
                              styles.metaText,
                              {
                                color: theme.textSecondary,
                                fontFamily: fonts.sans,
                              },
                            ]}
                          >
                            {ev.timeLocal ?? 'All day'}
                          </Text>
                        </View>

                        <View style={styles.metaItem}>
                          <Repeat size={12} color={theme.textMuted} />
                          <Text
                            style={[
                              styles.metaText,
                              {
                                color: theme.textSecondary,
                                fontFamily: fonts.sans,
                              },
                            ]}
                          >
                            {formatAnchorLabel(ev)}
                          </Text>
                        </View>

                        <View style={styles.metaItem}>
                          <Bell size={12} color={theme.textMuted} />
                          <Text
                            style={[
                              styles.metaText,
                              {
                                color: theme.textSecondary,
                                fontFamily: fonts.sans,
                              },
                            ]}
                          >
                            {formatReminderLabel(ev.reminderMinutesBefore)}
                          </Text>
                        </View>
                      </View>

                      {Boolean(ev.notes) && (
                        <Text
                          numberOfLines={2}
                          style={[
                            styles.notesText,
                            { color: theme.textMuted, fontFamily: fonts.sans },
                          ]}
                        >
                          {ev.notes}
                        </Text>
                      )}
                    </Pressable>

                    <View style={styles.actionCol}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${ev.title}`}
                        onPress={() => handleOpenEdit(ev)}
                        style={[
                          styles.iconBtn,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: theme.border,
                          },
                        ]}
                      >
                        <Pencil size={15} color={theme.textPrimary} />
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${ev.title}`}
                        onPress={() => void removeEvent(ev.id)}
                        style={[
                          styles.iconBtn,
                          {
                            backgroundColor:
                              theme.mode === 'dark' ? '#450A0A' : '#FEF2F2',
                            borderColor: theme.border,
                          },
                        ]}
                      >
                        <Trash2 size={15} color={theme.solarTerm} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <EventEditorModal
        visible={editorVisible}
        initialDateIso={selectedIso}
        editingEvent={editingEvent}
        onClose={() => setEditorVisible(false)}
        onSave={saveEvent}
        onDelete={removeEvent}
      />
    </SafeAreaView>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitleCol: {
    flex: 1,
    gap: 2,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 12,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: '700',
  },
  list: {
    gap: 10,
  },
  eventCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 12,
  },
  eventMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  eventInfoCol: {
    flex: 1,
    gap: 6,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
  },
  notesText: {
    fontSize: 12,
    lineHeight: 16,
  },
  actionCol: {
    gap: 6,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
