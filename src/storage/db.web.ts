import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BackupPayloadV1,
  type CalendarEvent,
  type StorageAdapter,
} from './types';

const SETTINGS_STORAGE_KEY = 'one_calendar:v1:settings';
const EVENTS_STORAGE_KEY = 'one_calendar:v1:events';

const memoryFallbackStore = new Map<string, string>();

function hasWebLocalStorage(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined' &&
      window.localStorage !== null
    );
  } catch {
    return false;
  }
}

function readRawItem(key: string): string | null {
  if (hasWebLocalStorage()) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryFallbackStore.get(key) ?? null;
    }
  }
  return memoryFallbackStore.get(key) ?? null;
}

function writeRawItem(key: string, value: string): void {
  if (hasWebLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
      return;
    } catch {
      memoryFallbackStore.set(key, value);
      return;
    }
  }
  memoryFallbackStore.set(key, value);
}

function cloneDefaultSettings(): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    location: { ...DEFAULT_SETTINGS.location },
    festivalFilters: { ...DEFAULT_SETTINGS.festivalFilters },
  };
}

function normalizeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  const base = cloneDefaultSettings();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  return {
    activeSystem: raw.activeSystem ?? base.activeSystem,
    lunarSystem: raw.lunarSystem ?? base.lunarSystem,
    location: raw.location && typeof raw.location === 'object'
      ? { ...base.location, ...raw.location }
      : base.location,
    weekStart: raw.weekStart === 1 ? 1 : 0,
    nativeScriptEnabled:
      typeof raw.nativeScriptEnabled === 'boolean'
        ? raw.nativeScriptEnabled
        : base.nativeScriptEnabled,
    themeMode: raw.themeMode ?? base.themeMode,
    festivalFilters:
      raw.festivalFilters && typeof raw.festivalFilters === 'object'
        ? { ...base.festivalFilters, ...raw.festivalFilters }
        : base.festivalFilters,
  };
}

function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort((a, b) => {
    const dateCmp = a.anchorGregorianIso.localeCompare(b.anchorGregorianIso);
    if (dateCmp !== 0) return dateCmp;
    const timeCmp = (a.timeLocal ?? '').localeCompare(b.timeLocal ?? '');
    if (timeCmp !== 0) return timeCmp;
    const createdCmp = a.createdAtIso.localeCompare(b.createdAtIso);
    if (createdCmp !== 0) return createdCmp;
    return a.id.localeCompare(b.id);
  });
}

function isNewerTimestamp(candidateIso: string, existingIso: string): boolean {
  const candidateMs = Date.parse(candidateIso);
  const existingMs = Date.parse(existingIso);
  if (!Number.isNaN(candidateMs) && !Number.isNaN(existingMs)) {
    return candidateMs > existingMs;
  }
  return candidateIso > existingIso;
}

function readEventList(): CalendarEvent[] {
  const raw = readRawItem(EVENTS_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CalendarEvent => Boolean(item && typeof item.id === 'string'),
    );
  } catch {
    return [];
  }
}

function writeEventList(events: CalendarEvent[]): void {
  writeRawItem(EVENTS_STORAGE_KEY, JSON.stringify(sortEvents(events)));
}

export const storage: StorageAdapter = {
  async init(): Promise<void> {
    // No async schema migration needed for localStorage / memory fallback.
  },

  async getSettings(): Promise<AppSettings> {
    const raw = readRawItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return cloneDefaultSettings();
    }
    try {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return normalizeSettings(parsed);
    } catch {
      return cloneDefaultSettings();
    }
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    const normalized = normalizeSettings(settings);
    writeRawItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  },

  async listEvents(): Promise<CalendarEvent[]> {
    return sortEvents(readEventList());
  },

  async upsertEvent(event: CalendarEvent): Promise<void> {
    const events = readEventList();
    const index = events.findIndex((item) => item.id === event.id);
    if (index >= 0) {
      events[index] = event;
    } else {
      events.push(event);
    }
    writeEventList(events);
  },

  async deleteEvent(id: string): Promise<void> {
    const events = readEventList().filter((item) => item.id !== id);
    writeEventList(events);
  },

  async replaceAll(settings: AppSettings, events: CalendarEvent[]): Promise<void> {
    const normalized = normalizeSettings(settings);
    writeRawItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    writeEventList(events);
  },

  async mergeBackup(payload: BackupPayloadV1): Promise<{ added: number; updated: number }> {
    const events = readEventList();
    const indexById = new Map<string, number>();
    events.forEach((ev, idx) => indexById.set(ev.id, idx));

    let added = 0;
    let updated = 0;

    for (const incoming of payload.events) {
      const existingIdx = indexById.get(incoming.id);
      if (existingIdx === undefined) {
        indexById.set(incoming.id, events.length);
        events.push(incoming);
        added += 1;
      } else {
        const existing = events[existingIdx];
        if (isNewerTimestamp(incoming.updatedAtIso, existing.updatedAtIso)) {
          events[existingIdx] = incoming;
          updated += 1;
        }
      }
    }

    writeEventList(events);
    return { added, updated };
  },
};
