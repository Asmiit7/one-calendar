import React, { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useApp } from '../context/AppContext';
import { WEEKDAYS } from '../data/labels';
import type { CalendarSystem, WeekStart } from '../engine/types';

export interface CalendarGridItem {
  id: string;
  title: string;
  color: string;
  bgColor: string;
}

export interface CalendarGridCell {
  gregorianIso: string;
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  primaryLabel: string;
  isToday: boolean;
  isSelected: boolean;
  hasFestival: boolean;
  hasSolarTerm: boolean;
  hasPersonalEvent: boolean;
  items?: CalendarGridItem[];
  accessibilityLabel: string;
}

export interface CalendarGridProps {
  activeSystem: CalendarSystem;
  weekStart: WeekStart;
  cells: CalendarGridCell[];
  weekdayLabels?: readonly [string, string, string, string, string, string, string];
  weekdayLabelsFull?: readonly [string, string, string, string, string, string, string];
  onSelectDay: (gregorianIso: string) => void;
}

export function CalendarGrid({
  activeSystem,
  weekStart,
  cells,
  weekdayLabels,
  weekdayLabelsFull,
  onSelectDay,
}: CalendarGridProps) {
  const { theme, fonts } = useApp();
  const accent = theme.accents[activeSystem];
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const orderedWeekdays = useMemo(() => {
    if (weekStart === 1) {
      return [...WEEKDAYS.slice(1), WEEKDAYS[0]];
    }
    return [...WEEKDAYS];
  }, [weekStart]);

  const rows = useMemo(() => {
    if (cells.length === 0) return [];
    const firstDow = cells[0].dayOfWeek;
    const leadingCount = (firstDow - weekStart + 7) % 7;
    const padded: Array<CalendarGridCell | null> = [
      ...Array.from({ length: leadingCount }, () => null),
      ...cells,
    ];
    while (padded.length % 7 !== 0) {
      padded.push(null);
    }
    const grouped: Array<Array<CalendarGridCell | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      grouped.push(padded.slice(i, i + 7));
    }
    return grouped;
  }, [cells, weekStart]);

  const maxVisibleItems = isWide ? 3 : 0;

  return (
    <View style={[styles.container, { borderTopColor: theme.border }]}>
      <View style={[styles.weekdayRow, { borderBottomColor: theme.border }]}>
        {orderedWeekdays.map((wd, idx) => {
          const isWeekend = wd.index === 0 || wd.index === 6;
          return (
            <View
              key={wd.index}
              style={[
                styles.weekdayCell,
                idx < 6 && isWide && {
                  borderRightWidth: 1,
                  borderRightColor: theme.borderSubtle,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.weekdayText,
                  {
                    color: isWeekend ? theme.textMuted : theme.textSecondary,
                    fontFamily: fonts.sans,
                    fontSize: isWide ? 11 : 10,
                    textAlign: isWide ? 'right' : 'center',
                  },
                ]}
              >
                {isWide
                  ? (weekdayLabelsFull ? weekdayLabelsFull[wd.index] : wd.en)
                  : (weekdayLabels ? weekdayLabels[wd.index] : wd.enShort)}
              </Text>
            </View>
          );
        })}
      </View>

      <View>
        {rows.map((row, rowIdx) => (
          <View
            key={`row-${rowIdx}`}
            style={[
              styles.gridRow,
              {
                borderBottomWidth: 1,
                borderBottomColor: theme.borderSubtle,
              },
            ]}
          >
            {row.map((cell, colIdx) => {
              const borderRightStyle =
                colIdx < 6
                  ? { borderRightWidth: 1, borderRightColor: theme.borderSubtle }
                  : undefined;

              if (!cell) {
                return (
                  <View
                    key={`empty-${rowIdx}-${colIdx}`}
                    style={[
                      styles.cellSlot,
                      {
                        minHeight: isWide ? 108 : 56,
                        backgroundColor: theme.surfaceSubtle,
                      },
                      borderRightStyle,
                    ]}
                  />
                );
              }

              const isSelected = cell.isSelected;
              const isToday = cell.isToday;
              const isWeekend = cell.dayOfWeek === 0 || cell.dayOfWeek === 6;
              const items = cell.items ?? [];
              const visibleItems = items.slice(0, maxVisibleItems);
              const overflowCount = items.length - visibleItems.length;

              return (
                <Pressable
                  key={cell.gregorianIso}
                  accessibilityRole="button"
                  accessibilityLabel={cell.accessibilityLabel}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => onSelectDay(cell.gregorianIso)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.cellSlot,
                    isWide ? styles.cellWide : styles.cellMobile,
                    borderRightStyle,
                    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : undefined,
                    {
                      backgroundColor: pressed
                        ? theme.surfaceElevated
                        : hovered && isWide
                          ? theme.surfaceSubtle
                          : isWeekend && isWide
                            ? theme.surfaceSubtle
                            : theme.surface,
                    },
                  ]}
                >
                  {/* Selected cell: subtle top accent line (clean, zero bulky gray box) */}
                  {isSelected && !isToday && (
                    <View
                      style={[
                        styles.selectedTopBar,
                        { backgroundColor: accent.primary },
                      ]}
                    />
                  )}

                  {/* Day numeral: solid fill = Today, soft tinted pill = Selected */}
                  <View style={isWide ? styles.numRowWide : styles.numRowMobile}>
                    <View
                      style={[
                        styles.dayBadge,
                        isToday && { backgroundColor: accent.primary },
                        !isToday && isSelected && {
                          backgroundColor: accent.tint,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          {
                            fontFamily: fonts.sans,
                            fontSize: isWide ? 13 : 14,
                            color: isToday
                              ? accent.onPrimary
                              : isSelected
                                ? accent.primary
                                : isWeekend
                                  ? theme.textSecondary
                                  : theme.textPrimary,
                            fontWeight: isToday || isSelected ? '700' : '500',
                          },
                        ]}
                      >
                        {cell.primaryLabel}
                      </Text>
                    </View>
                  </View>

                  {isWide ? (
                    <View style={styles.itemsStack}>
                      {visibleItems.map((it) => (
                        <View
                          key={it.id}
                          style={[styles.eventPill, { backgroundColor: it.bgColor }]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.eventPillText,
                              { color: it.color, fontFamily: fonts.sans },
                            ]}
                          >
                            {it.title}
                          </Text>
                        </View>
                      ))}
                      {overflowCount > 0 && (
                        <Text
                          style={[
                            styles.overflowText,
                            { color: theme.textMuted, fontFamily: fonts.sans },
                          ]}
                        >
                          +{overflowCount} more
                        </Text>
                      )}
                    </View>
                  ) : (
                    /* Mobile: fixed baseline dot row so every day number aligns horizontally */
                    <View style={styles.dotsRow}>
                      {cell.hasFestival && (
                        <View
                          style={[styles.dot, { backgroundColor: accent.primary }]}
                        />
                      )}
                      {cell.hasSolarTerm && (
                        <View
                          style={[styles.dot, { backgroundColor: theme.solarTerm }]}
                        />
                      )}
                      {cell.hasPersonalEvent && (
                        <View
                          style={[styles.dot, { backgroundColor: theme.eventDot }]}
                        />
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
  },
  weekdayRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  weekdayCell: {
    width: '14.285714%',
    flexGrow: 0,
    flexShrink: 0,
    overflow: 'hidden',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  cellSlot: {
    width: '14.285714%',
    flexGrow: 0,
    flexShrink: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  selectedTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
  },
  cellWide: {
    minHeight: 108,
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: 7,
    gap: 4,
    justifyContent: 'flex-start',
  },
  cellMobile: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 9,
    paddingBottom: 6,
    gap: 4,
  },
  numRowWide: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginRight: -5,
  },
  numRowMobile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  dayText: {
    fontVariant: ['tabular-nums'],
  },
  itemsStack: {
    gap: 3,
  },
  eventPill: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  eventPillText: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
  },
  overflowText: {
    fontSize: 10,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  dotsRow: {
    height: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 999,
  },
});
