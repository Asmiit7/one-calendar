import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getPresetById } from '../../src/data/presets';
import { getDayBundle, getMonthBundles } from '../../src/engine/dayBundle';
import { parseIso } from '../../src/engine/gregorian';
import { expandEventOccurrences } from '../../src/engine/recurrence';
import { rescheduleNotifications } from '../../src/notifications/scheduler';
import {
  BACKUP_APP_ID,
  createBackupPayload,
  parseBackupJson,
} from '../../src/storage/backup';
import { storage as webStorage } from '../../src/storage/db.web';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type CalendarEvent,
  type RecurrenceRule,
} from '../../src/storage/types';

const NEW_DELHI = getPresetById('new_delhi')!;

function makeEvent(
  id: string,
  anchorGregorianIso: string,
  recurrence: Partial<RecurrenceRule>,
  overrides: Partial<CalendarEvent> = {},
): CalendarEvent {
  return {
    id,
    title: `Event ${id}`,
    anchorGregorianIso,
    reminderMinutesBefore: 15,
    recurrence: {
      anchor: 'gregorian',
      frequency: 'yearly',
      adhikMaasPolicy: 'skip',
      leapMonthPolicy: 'skip',
      clampMissingDay: true,
      ...recurrence,
    },
    createdAtIso: '2024-01-01T00:00:00.000Z',
    updatedAtIso: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('DayBundle Facade', () => {
  test('getDayBundle keeps festivals invariant across lunarSystem toggles and exposes isProjected', () => {
    const diwali = parseIso('2024-10-31');
    const bAmanta = getDayBundle(diwali, { lunarSystem: 'amanta', location: NEW_DELHI });
    const bPurni = getDayBundle(diwali, { lunarSystem: 'purnimanta', location: NEW_DELHI });

    expect(bAmanta.festivals).toEqual(bPurni.festivals);
    expect(bAmanta.panchang.lunarSystem).toBe('amanta');
    expect(bPurni.panchang.lunarSystem).toBe('purnimanta');

    const projDay = parseIso('2027-04-14'); // 2084-01-01 BS
    const bProj = getDayBundle(projDay, { lunarSystem: 'purnimanta', location: NEW_DELHI });
    expect(bProj.nepali.year).toBe(2084);
    expect(bProj.nepali.isProjected).toBe(true);

    const monthGrid = getMonthBundles('nepali', 2081, 2, {
      lunarSystem: 'purnimanta',
      location: NEW_DELHI,
    });
    expect(monthGrid).toHaveLength(32);
    expect(monthGrid[0].nepali.isProjected).toBe(false);
  });
});

describe('Multi-Calendar Recurrence Engine', () => {
  test('gregorian anchor handles Feb 29 leap-day clamping vs skipping', () => {
    const leapClamp = makeEvent('g-clamp', '2024-02-29', {
      anchor: 'gregorian',
      frequency: 'yearly',
      gregorianMonth: 2,
      gregorianDay: 29,
      clampMissingDay: true,
    });
    const occClamp = expandEventOccurrences(
      leapClamp,
      parseIso('2024-01-01'),
      parseIso('2028-12-31'),
      NEW_DELHI,
    );
    expect(occClamp.map((d) => d.iso)).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);

    const leapSkip = makeEvent('g-skip', '2024-02-29', {
      anchor: 'gregorian',
      frequency: 'yearly',
      gregorianMonth: 2,
      gregorianDay: 29,
      clampMissingDay: false,
    });
    const occSkip = expandEventOccurrences(
      leapSkip,
      parseIso('2024-01-01'),
      parseIso('2028-12-31'),
      NEW_DELHI,
    );
    expect(occSkip.map((d) => d.iso)).toEqual(['2024-02-29', '2028-02-29']);
  });

  test('bikram_sambat anchor handles 32-day month clamping vs skipping', () => {
    // 2081-02-32 BS (2024-06-14); 2082-02 has 31 days; 2083-02 has 31 days
    const bsClamp = makeEvent('bs-clamp', '2024-06-14', {
      anchor: 'bikram_sambat',
      frequency: 'yearly',
      bsMonth: 2,
      bsDay: 32,
      clampMissingDay: true,
    });
    const occClamp = expandEventOccurrences(
      bsClamp,
      parseIso('2024-04-01'),
      parseIso('2026-07-01'),
      NEW_DELHI,
    );
    expect(occClamp.map((d) => d.iso)).toEqual([
      '2024-06-14', // 2081-02-32 BS
      '2025-06-14', // 2082-02-31 BS (clamped)
      '2026-06-14', // 2083-02-31 BS (clamped)
    ]);

    const bsSkip = makeEvent('bs-skip', '2024-06-14', {
      anchor: 'bikram_sambat',
      frequency: 'yearly',
      bsMonth: 2,
      bsDay: 32,
      clampMissingDay: false,
    });
    const occSkip = expandEventOccurrences(
      bsSkip,
      parseIso('2024-04-01'),
      parseIso('2026-07-01'),
      NEW_DELHI,
    );
    expect(occSkip.map((d) => d.iso)).toEqual(['2024-06-14']);
  });

  test('chinese_lunar anchor respects leapMonthPolicy and 29/30-day clamping', () => {
    // 2023 has Leap Month 2 (2023-03-22..2023-04-19, 29 days).
    // 2025 has Leap Month 6 (2025-07-25..2025-08-22).
    const leapAnchorSkip = makeEvent('cn-leap-skip', '2023-03-22', {
      anchor: 'chinese_lunar',
      frequency: 'yearly',
      chineseMonth: 2,
      chineseDay: 1,
      chineseIsLeapMonth: true,
      leapMonthPolicy: 'skip',
    });
    expect(
      expandEventOccurrences(
        leapAnchorSkip,
        parseIso('2023-01-01'),
        parseIso('2026-01-01'),
        NEW_DELHI,
      ),
    ).toEqual([]);

    const leapAnchorRegularFallback = makeEvent('cn-leap-reg', '2023-03-22', {
      anchor: 'chinese_lunar',
      frequency: 'yearly',
      chineseMonth: 2,
      chineseDay: 1,
      chineseIsLeapMonth: true,
      leapMonthPolicy: 'regular_month',
    });
    const regHits = expandEventOccurrences(
      leapAnchorRegularFallback,
      parseIso('2023-01-01'),
      parseIso('2025-12-31'),
      NEW_DELHI,
    );
    expect(regHits.map((d) => d.iso)).toEqual([
      '2023-03-22', // Leap Month 2 in 2023
      '2024-03-10', // Regular Month 2 in 2024
      '2025-02-28', // Regular Month 2 in 2025
    ]);

    const leapOnly = makeEvent('cn-leap-only', '2023-03-22', {
      anchor: 'chinese_lunar',
      frequency: 'yearly',
      chineseMonth: 2,
      chineseDay: 1,
      chineseIsLeapMonth: true,
      leapMonthPolicy: 'leap_only',
    });
    expect(
      expandEventOccurrences(
        leapOnly,
        parseIso('2023-01-01'),
        parseIso('2026-01-01'),
        NEW_DELHI,
      ).map((d) => d.iso),
    ).toEqual(['2023-03-22']);

    // Day 30 clamping across 29-day months (e.g. Month 1 day 30)
    const cnDay30 = makeEvent('cn-day30', '2024-02-09', {
      anchor: 'chinese_lunar',
      frequency: 'yearly',
      chineseMonth: 12,
      chineseDay: 30,
      chineseIsLeapMonth: false,
      leapMonthPolicy: 'regular_month',
      clampMissingDay: true,
    });
    const day30Hits = expandEventOccurrences(
      cnDay30,
      parseIso('2024-01-01'),
      parseIso('2025-03-01'),
      NEW_DELHI,
    );
    // 2024 lunar month 12 (ending 2025-01-28) has 29 days -> clamps to 2025-01-28
    expect(day30Hits.map((d) => d.iso)).toEqual(['2024-02-09', '2025-01-28']);
  });

  test('hindu_tithi monthly ignores hinduLunarMonth and respects adhikMaasPolicy', () => {
    // 2023 Shravana Adhik Maas runs 2023-07-18..2023-08-16.
    // Shukla Ekadashi in Adhik Shravana is 2023-07-29; Nija Shravana is 2023-08-27.
    const monthlySkipAdhik = makeEvent('tithi-skip', '2023-06-29', {
      anchor: 'hindu_tithi',
      frequency: 'monthly',
      hinduLunarMonth: 4, // Deliberately Ashadha — MUST be ignored for monthly frequency
      hinduPaksha: 'Shukla',
      hinduTithiNumber: 11,
      hinduLunarSystem: 'purnimanta',
      adhikMaasPolicy: 'skip',
    });

    const monthlyIncludeAdhik = makeEvent('tithi-inc', '2023-06-29', {
      anchor: 'hindu_tithi',
      frequency: 'monthly',
      hinduLunarMonth: 4,
      hinduPaksha: 'Shukla',
      hinduTithiNumber: 11,
      hinduLunarSystem: 'purnimanta',
      adhikMaasPolicy: 'include_adhik',
    });

    const skipHits = expandEventOccurrences(
      monthlySkipAdhik,
      parseIso('2023-06-29'),
      parseIso('2023-09-10'),
      NEW_DELHI,
    ).map((d) => d.iso);

    const incHits = expandEventOccurrences(
      monthlyIncludeAdhik,
      parseIso('2023-06-29'),
      parseIso('2023-09-10'),
      NEW_DELHI,
    ).map((d) => d.iso);

    // Must match across multiple months (ignoring hinduLunarMonth: 4),
    // and include_adhik must have 1 extra hit in July/August Adhik Maas
    expect(skipHits.length).toBe(2);
    expect(incHits.length).toBe(3);
    expect(incHits).toContain('2023-07-29');
    expect(skipHits).not.toContain('2023-07-29');
  });

  test('frequency === none emits anchor only when inside range', () => {
    const single = makeEvent('single', '2024-05-10', {
      anchor: 'gregorian',
      frequency: 'none',
    });
    expect(
      expandEventOccurrences(single, parseIso('2024-05-01'), parseIso('2024-05-31'), NEW_DELHI).map(
        (d) => d.iso,
      ),
    ).toEqual(['2024-05-10']);
    expect(
      expandEventOccurrences(single, parseIso('2024-06-01'), parseIso('2024-06-30'), NEW_DELHI),
    ).toEqual([]);
  });
});

describe('Notifications Scheduler', () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalPlatformOs, configurable: true });
  });

  test('schedules future reminders within 90-day horizon and skips past/null reminders', async () => {
    const now = new Date(2024, 3, 10, 8, 0, 0); // 2024-04-10 08:00 local

    const events: CalendarEvent[] = [
      makeEvent(
        'e-allday',
        '2024-04-13',
        { anchor: 'gregorian', frequency: 'none' },
        { title: 'Nepali New Year Reminder', reminderMinutesBefore: 0, timeLocal: undefined },
      ),
      makeEvent(
        'e-timed',
        '2024-04-20',
        { anchor: 'gregorian', frequency: 'none' },
        { title: 'Timed Event', reminderMinutesBefore: 30, timeLocal: '14:00' },
      ),
      makeEvent(
        'e-past',
        '2024-04-01',
        { anchor: 'gregorian', frequency: 'none' },
        { title: 'Past Event', reminderMinutesBefore: 0 },
      ),
      makeEvent(
        'e-none',
        '2024-04-25',
        { anchor: 'gregorian', frequency: 'none' },
        { title: 'No Reminder', reminderMinutesBefore: null },
      ),
      makeEvent(
        'e-far',
        '2024-12-01',
        { anchor: 'gregorian', frequency: 'none' },
        { title: 'Beyond 90d Horizon', reminderMinutesBefore: 0 },
      ),
    ];

    (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValueOnce([
      { identifier: 'old-1', content: { data: { source: 'one_calendar' } } },
      { identifier: 'other-app', content: { data: { source: 'other' } } },
    ]);

    const res = await rescheduleNotifications(events, NEW_DELHI, now);
    expect(res.scheduledCount).toBe(2);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-1');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);

    const firstCall = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[0][0];
    expect(firstCall.content.title).toBe('Nepali New Year Reminder');
    // All-day defaults to 09:00 local
    expect(firstCall.trigger.date.getHours()).toBe(9);
    expect(firstCall.trigger.date.getMinutes()).toBe(0);

    const secondCall = (Notifications.scheduleNotificationAsync as jest.Mock).mock.calls[1][0];
    expect(secondCall.content.title).toBe('Timed Event');
    // 14:00 - 30 min = 13:30
    expect(secondCall.trigger.date.getHours()).toBe(13);
    expect(secondCall.trigger.date.getMinutes()).toBe(30);
  });

  test('returns early cleanly on web or when permission is denied', async () => {
    const now = new Date(2024, 3, 10, 8, 0, 0);
    const events = [
      makeEvent('e1', '2024-04-13', { anchor: 'gregorian', frequency: 'none' }),
    ];

    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const webRes = await rescheduleNotifications(events, NEW_DELHI, now);
    expect(webRes).toEqual({ scheduledCount: 0, skippedReason: 'web' });

    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
      granted: false,
    });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
      granted: false,
    });

    const deniedRes = await rescheduleNotifications(events, NEW_DELHI, now);
    expect(deniedRes).toEqual({ scheduledCount: 0, skippedReason: 'permission_denied' });
  });
});

describe('Backup Schema Validation & Web Storage Round-Trip', () => {
  beforeEach(async () => {
    await webStorage.replaceAll(
      {
        ...DEFAULT_SETTINGS,
        location: { ...DEFAULT_SETTINGS.location },
        festivalFilters: { ...DEFAULT_SETTINGS.festivalFilters },
      },
      [],
    );
  });

  test('zod BackupPayloadV1 validates valid payloads and rejects invalid JSON/schema', () => {
    const ev = makeEvent('ev-1', '2024-04-13', {
      anchor: 'bikram_sambat',
      frequency: 'yearly',
      bsMonth: 1,
      bsDay: 1,
    });
    const payload = createBackupPayload(DEFAULT_SETTINGS, [ev]);
    expect(payload.schemaVersion).toBe(1);
    expect(payload.appId).toBe(BACKUP_APP_ID);

    const serialized = JSON.stringify(payload);
    const parsed = parseBackupJson(serialized);
    expect(parsed.events).toHaveLength(1);
    expect(parsed.events[0].id).toBe('ev-1');

    // Invalid JSON syntax
    expect(() => parseBackupJson('{bad json')).toThrow(/Invalid backup JSON syntax/);

    // Wrong schemaVersion
    expect(() =>
      parseBackupJson(JSON.stringify({ ...payload, schemaVersion: 2 })),
    ).toThrow(/Invalid One Calendar backup schema/);

    // Wrong appId
    expect(() =>
      parseBackupJson(JSON.stringify({ ...payload, appId: 'com.other.app' })),
    ).toThrow(/Invalid One Calendar backup schema/);

    // Invalid ISO date in event
    expect(() =>
      parseBackupJson(
        JSON.stringify({
          ...payload,
          events: [{ ...ev, anchorGregorianIso: '2024/04/13' }],
        }),
      ),
    ).toThrow(/Invalid One Calendar backup schema/);
  });

  test('db.web.ts Merge and Replace round-trips behave deterministically', async () => {
    const existingOld = makeEvent(
      'ev-shared',
      '2024-04-13',
      { anchor: 'gregorian', frequency: 'none' },
      { title: 'Old Local Title', updatedAtIso: '2024-01-05T00:00:00.000Z' },
    );
    const existingKept = makeEvent(
      'ev-kept',
      '2024-05-01',
      { anchor: 'gregorian', frequency: 'none' },
      { title: 'Kept Newer Local', updatedAtIso: '2024-02-10T00:00:00.000Z' },
    );
    const localSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      nativeScriptEnabled: true,
      themeMode: 'dark',
    };

    await webStorage.replaceAll(localSettings, [existingOld, existingKept]);
    expect((await webStorage.getSettings()).nativeScriptEnabled).toBe(true);
    expect(await webStorage.listEvents()).toHaveLength(2);

    const backupPayload = createBackupPayload(
      { ...DEFAULT_SETTINGS, themeMode: 'light', nativeScriptEnabled: false },
      [
        makeEvent(
          'ev-shared',
          '2024-04-13',
          { anchor: 'gregorian', frequency: 'none' },
          { title: 'Updated From Backup', updatedAtIso: '2024-02-01T00:00:00.000Z' },
        ),
        makeEvent(
          'ev-kept',
          '2024-05-01',
          { anchor: 'gregorian', frequency: 'none' },
          { title: 'Stale Backup Title', updatedAtIso: '2024-01-01T00:00:00.000Z' },
        ),
        makeEvent('ev-added', '2024-06-01', { anchor: 'gregorian', frequency: 'none' }),
      ],
    );

    const mergeRes = await webStorage.mergeBackup(backupPayload);
    expect(mergeRes).toEqual({ added: 1, updated: 1 });

    const afterMergeEvents = await webStorage.listEvents();
    expect(afterMergeEvents).toHaveLength(3);
    expect(afterMergeEvents.find((e) => e.id === 'ev-shared')?.title).toBe('Updated From Backup');
    expect(afterMergeEvents.find((e) => e.id === 'ev-kept')?.title).toBe('Kept Newer Local');
    expect(afterMergeEvents.find((e) => e.id === 'ev-added')).toBeDefined();
    // Merge leaves existing settings intact
    expect((await webStorage.getSettings()).nativeScriptEnabled).toBe(true);

    // Replace overwrites both settings and events atomically
    await webStorage.replaceAll(backupPayload.settings, backupPayload.events);
    const afterReplaceSettings = await webStorage.getSettings();
    const afterReplaceEvents = await webStorage.listEvents();
    expect(afterReplaceSettings.nativeScriptEnabled).toBe(false);
    expect(afterReplaceSettings.themeMode).toBe('light');
    expect(afterReplaceEvents.find((e) => e.id === 'ev-kept')?.title).toBe('Stale Backup Title');
  });
});
