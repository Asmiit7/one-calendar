import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import {
  MAX_GREGORIAN_ISO,
  MIN_GREGORIAN_ISO,
  formatIso,
  isWithinSupportedRange,
} from '../engine/gregorian';
import type { CalendarSystem } from '../engine/types';
import { rescheduleNotifications } from '../notifications/scheduler';
import { createBackupPayload, exportBackupFile } from '../storage/backup';
import { storage } from '../storage/db';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BackupPayloadV1,
  type CalendarEvent,
} from '../storage/types';
import {
  fontFamilyDevanagari,
  fontFamilySC,
  fontFamilySans,
  getThemePalette,
  type CalendarAccent,
  type ThemePalette,
} from '../theme/tokens';

export function getTodayClampedIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (isWithinSupportedRange(y, m, d)) {
    return formatIso(y, m, d);
  }
  const iso = formatIso(y, m, d);
  if (iso < MIN_GREGORIAN_ISO) return MIN_GREGORIAN_ISO;
  return MAX_GREGORIAN_ISO;
}

function cloneDefaultSettings(): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    location: { ...DEFAULT_SETTINGS.location },
    festivalFilters: { ...DEFAULT_SETTINGS.festivalFilters },
  };
}

function isSameLocation(
  a: AppSettings['location'],
  b: AppSettings['location'],
): boolean {
  return (
    a.id === b.id &&
    a.latitude === b.latitude &&
    a.longitude === b.longitude &&
    a.elevationMeters === b.elevationMeters &&
    a.utcOffsetMinutes === b.utcOffsetMinutes
  );
}

export interface AppContextValue {
  ready: boolean;
  settings: AppSettings;
  events: CalendarEvent[];
  resolvedScheme: 'light' | 'dark';
  theme: ThemePalette;
  activeAccent: CalendarAccent;
  fonts: {
    sans: string;
    devanagari: string;
    sc: string;
  };
  selectedIso: string;
  setSelectedIso: (iso: string) => void;
  calendarJumpTick: number;
  jumpToCalendarDate: (iso: string, system?: CalendarSystem) => void;
  updateSettings: (
    updater:
      | Partial<AppSettings>
      | ((prev: AppSettings) => AppSettings),
  ) => Promise<void>;
  saveEvent: (event: CalendarEvent) => Promise<void>;
  removeEvent: (id: string) => Promise<void>;
  importBackupData: (
    payload: BackupPayloadV1,
    mode: 'merge' | 'replace',
  ) => Promise<{ added: number; updated: number }>;
  exportBackupData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(cloneDefaultSettings);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedIso, setSelectedIso] = useState<string>(() =>
    getTodayClampedIso(),
  );
  const [calendarJumpTick, setCalendarJumpTick] = useState(0);

  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;

  const eventsRef = useRef<CalendarEvent[]>(events);
  eventsRef.current = events;

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await storage.init();
        const [loadedSettings, loadedEvents] = await Promise.all([
          storage.getSettings(),
          storage.listEvents(),
        ]);
        if (!mounted) return;
        settingsRef.current = loadedSettings;
        eventsRef.current = loadedEvents;
        setSettings(loadedSettings);
        setEvents(loadedEvents);
        setReady(true);
        void rescheduleNotifications(loadedEvents, loadedSettings.location).catch(
          () => {},
        );
      } catch {
        if (mounted) {
          setReady(true);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const updateSettings = useCallback(
    async (
      updater:
        | Partial<AppSettings>
        | ((prev: AppSettings) => AppSettings),
    ) => {
      const prev = settingsRef.current;
      const next: AppSettings =
        typeof updater === 'function'
          ? updater(prev)
          : {
              ...prev,
              ...updater,
              location: updater.location
                ? { ...updater.location }
                : { ...prev.location },
              festivalFilters: updater.festivalFilters
                ? { ...updater.festivalFilters }
                : { ...prev.festivalFilters },
            };

      const locationChanged = !isSameLocation(prev.location, next.location);
      settingsRef.current = next;
      setSettings(next);
      await storage.saveSettings(next);

      if (locationChanged) {
        void rescheduleNotifications(eventsRef.current, next.location).catch(
          () => {},
        );
      }
    },
    [],
  );

  const saveEvent = useCallback(async (event: CalendarEvent) => {
    await storage.upsertEvent(event);
    const updatedList = await storage.listEvents();
    eventsRef.current = updatedList;
    setEvents(updatedList);
    void rescheduleNotifications(
      updatedList,
      settingsRef.current.location,
    ).catch(() => {});
  }, []);

  const removeEvent = useCallback(async (id: string) => {
    await storage.deleteEvent(id);
    const updatedList = await storage.listEvents();
    eventsRef.current = updatedList;
    setEvents(updatedList);
    void rescheduleNotifications(
      updatedList,
      settingsRef.current.location,
    ).catch(() => {});
  }, []);

  const importBackupData = useCallback(
    async (payload: BackupPayloadV1, mode: 'merge' | 'replace') => {
      if (mode === 'replace') {
        await storage.replaceAll(payload.settings, payload.events);
        const [nextSettings, nextEvents] = await Promise.all([
          storage.getSettings(),
          storage.listEvents(),
        ]);
        settingsRef.current = nextSettings;
        eventsRef.current = nextEvents;
        setSettings(nextSettings);
        setEvents(nextEvents);
        void rescheduleNotifications(nextEvents, nextSettings.location).catch(
          () => {},
        );
        return { added: nextEvents.length, updated: 0 };
      }

      const counts = await storage.mergeBackup(payload);
      const nextEvents = await storage.listEvents();
      eventsRef.current = nextEvents;
      setEvents(nextEvents);
      void rescheduleNotifications(
        nextEvents,
        settingsRef.current.location,
      ).catch(() => {});
      return counts;
    },
    [],
  );

  const exportBackupData = useCallback(async () => {
    const payload = createBackupPayload(settingsRef.current, eventsRef.current);
    await exportBackupFile(payload);
  }, []);

  const jumpToCalendarDate = useCallback(
    (iso: string, system?: CalendarSystem) => {
      setSelectedIso(iso);
      setCalendarJumpTick((t) => t + 1);
      if (system && system !== settingsRef.current.activeSystem) {
        void updateSettings({ activeSystem: system });
      }
    },
    [updateSettings],
  );

  const resolvedScheme: 'light' | 'dark' =
    settings.themeMode === 'system'
      ? systemColorScheme === 'dark'
        ? 'dark'
        : 'light'
      : settings.themeMode;

  const theme = useMemo(() => getThemePalette(resolvedScheme), [resolvedScheme]);
  const activeAccent = theme.accents[settings.activeSystem];

  const fonts = useMemo(
    () => ({
      sans: fontFamilySans(),
      devanagari: fontFamilyDevanagari(),
      sc: fontFamilySC(),
    }),
    [],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      settings,
      events,
      resolvedScheme,
      theme,
      activeAccent,
      fonts,
      selectedIso,
      setSelectedIso,
      calendarJumpTick,
      jumpToCalendarDate,
      updateSettings,
      saveEvent,
      removeEvent,
      importBackupData,
      exportBackupData,
    }),
    [
      ready,
      settings,
      events,
      resolvedScheme,
      theme,
      activeAccent,
      fonts,
      selectedIso,
      calendarJumpTick,
      jumpToCalendarDate,
      updateSettings,
      saveEvent,
      removeEvent,
      importBackupData,
      exportBackupData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
