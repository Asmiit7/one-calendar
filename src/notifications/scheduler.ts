import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  MAX_GREGORIAN_ISO,
  MIN_GREGORIAN_ISO,
  addDaysUnchecked,
  compareGregorian,
  makeGregorianDate,
  parseIso,
} from '../engine/gregorian';
import { expandEventOccurrences } from '../engine/recurrence';
import type { GregorianDate, LocationConfig } from '../engine/types';
import type { CalendarEvent } from '../storage/types';

export const NOTIFICATION_HORIZON_DAYS = 90;
export const MAX_IOS_NOTIFICATIONS = 64;
export const MAX_ANDROID_NOTIFICATIONS = 150;
export const DEFAULT_ALL_DAY_HOUR = 9;
export const DEFAULT_ALL_DAY_MINUTE = 0;

const NOTIFICATION_SOURCE_TAG = 'one_calendar';
const ANDROID_CHANNEL_ID = 'one-calendar-reminders';

export interface RescheduleResult {
  scheduledCount: number;
  skippedReason?: string;
}

interface PendingTrigger {
  event: CalendarEvent;
  occurrenceIso: string;
  triggerDate: Date;
  body: string;
}

function toIsoString(item: string | { iso: string }): string {
  return typeof item === 'string' ? item : item.iso;
}

function parseTimeLocal(timeLocal?: string): { hour: number; minute: number } {
  if (!timeLocal) {
    return { hour: DEFAULT_ALL_DAY_HOUR, minute: DEFAULT_ALL_DAY_MINUTE };
  }
  const match = /^(\d{2}):(\d{2})$/.exec(timeLocal.trim());
  if (!match) {
    return { hour: DEFAULT_ALL_DAY_HOUR, minute: DEFAULT_ALL_DAY_MINUTE };
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return { hour: DEFAULT_ALL_DAY_HOUR, minute: DEFAULT_ALL_DAY_MINUTE };
  }
  return { hour, minute };
}

function buildTriggerDate(occurrenceIso: string, event: CalendarEvent): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(occurrenceIso);
  if (!match || event.reminderMinutesBefore === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const { hour, minute } = parseTimeLocal(event.timeLocal);
  const eventMs = new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
  const triggerMs = eventMs - event.reminderMinutesBefore * 60_000;
  return new Date(triggerMs);
}

function formatReminderBody(occurrenceIso: string, event: CalendarEvent): string {
  const when = event.timeLocal ? `${occurrenceIso} at ${event.timeLocal}` : `${occurrenceIso} (All day)`;
  if (event.notes && event.notes.trim().length > 0) {
    return `${when} — ${event.notes.trim()}`;
  }
  return when;
}

function clampHorizonRange(now: Date): { startG: GregorianDate; endG: GregorianDate } | null {
  const minG = parseIso(MIN_GREGORIAN_ISO);
  const maxG = parseIso(MAX_GREGORIAN_ISO);
  const todayRaw = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
  const endRaw = addDaysUnchecked(todayRaw, NOTIFICATION_HORIZON_DAYS);

  if (compareGregorian(endRaw, minG) < 0 || compareGregorian(todayRaw, maxG) > 0) {
    return null;
  }

  const clampedStart = compareGregorian(todayRaw, minG) < 0 ? minG : todayRaw;
  const clampedEnd = compareGregorian(endRaw, maxG) > 0 ? maxG : endRaw;

  return {
    startG: makeGregorianDate(clampedStart.year, clampedStart.month, clampedStart.day),
    endG: makeGregorianDate(clampedEnd.year, clampedEnd.month, clampedEnd.day),
  };
}

async function cancelPriorOneCalendarNotifications(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      const data = item?.content?.data as Record<string, unknown> | undefined;
      if (data?.source === NOTIFICATION_SOURCE_TAG) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  } catch {
    // Ignore cancellation errors on unsupported environments
  }
}

async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted === true || current.status === 'granted') {
      return true;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted === true || requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function rescheduleNotifications(
  events: CalendarEvent[],
  location: LocationConfig,
  now: Date = new Date(),
): Promise<RescheduleResult> {
  if (Platform.OS === 'web') {
    return { scheduledCount: 0, skippedReason: 'web' };
  }

  const range = clampHorizonRange(now);
  const pending: PendingTrigger[] = [];

  if (range) {
    const nowMs = now.getTime();
    for (const event of events) {
      if (event.reminderMinutesBefore === null) {
        continue;
      }
      let occurrences: Array<GregorianDate | string> = [];
      try {
        occurrences = expandEventOccurrences(event, range.startG, range.endG, location);
      } catch {
        continue;
      }
      for (const occ of occurrences) {
        const occurrenceIso = toIsoString(occ);
        const triggerDate = buildTriggerDate(occurrenceIso, event);
        if (!triggerDate || triggerDate.getTime() <= nowMs) {
          continue;
        }
        pending.push({
          event,
          occurrenceIso,
          triggerDate,
          body: formatReminderBody(occurrenceIso, event),
        });
      }
    }
  }

  if (pending.length === 0) {
    await cancelPriorOneCalendarNotifications();
    return { scheduledCount: 0 };
  }

  const granted = await ensureNotificationPermission();
  if (!granted) {
    return { scheduledCount: 0, skippedReason: 'permission_denied' };
  }

  if (
    Platform.OS === 'android' &&
    typeof Notifications.setNotificationChannelAsync === 'function'
  ) {
    try {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Event Reminders',
        importance: Notifications.AndroidImportance?.DEFAULT ?? 3,
      });
    } catch {
      // Non-fatal if channel setup is mocked or unavailable
    }
  }

  await cancelPriorOneCalendarNotifications();

  pending.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
  const maxTriggers = Platform.OS === 'ios' ? MAX_IOS_NOTIFICATIONS : MAX_ANDROID_NOTIFICATIONS;
  const capped = pending.slice(0, maxTriggers);

  let scheduledCount = 0;
  for (const item of capped) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.event.title,
          body: item.body,
          data: {
            source: NOTIFICATION_SOURCE_TAG,
            eventId: item.event.id,
            occurrenceIso: item.occurrenceIso,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.triggerDate,
          ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : {}),
        },
      });
      scheduledCount += 1;
    } catch {
      // Continue scheduling remaining reminders if one trigger fails
    }
  }

  return { scheduledCount };
}
