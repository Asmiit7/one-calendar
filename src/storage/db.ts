import * as SQLite from 'expo-sqlite';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BackupPayloadV1,
  type CalendarEvent,
  type StorageAdapter,
} from './types';

const DB_NAME = 'one_calendar.db';
const SETTINGS_KEY = 'app_settings';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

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

async function ensureDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  if (!initPromise) {
    initPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS settings_json (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS events (
          id TEXT PRIMARY KEY NOT NULL,
          payload_json TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      dbInstance = db;
      return db;
    })().catch((err) => {
      initPromise = null;
      dbInstance = null;
      throw err;
    });
  }
  return initPromise;
}

export const storage: StorageAdapter = {
  async init(): Promise<void> {
    await ensureDb();
  },

  async getSettings(): Promise<AppSettings> {
    const db = await ensureDb();
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM settings_json WHERE key = ?;',
      SETTINGS_KEY,
    );
    if (!row?.value) {
      return cloneDefaultSettings();
    }
    try {
      const parsed = JSON.parse(row.value) as Partial<AppSettings>;
      return normalizeSettings(parsed);
    } catch {
      return cloneDefaultSettings();
    }
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await ensureDb();
    const normalized = normalizeSettings(settings);
    await db.runAsync(
      'INSERT OR REPLACE INTO settings_json (key, value) VALUES (?, ?);',
      SETTINGS_KEY,
      JSON.stringify(normalized),
    );
  },

  async listEvents(): Promise<CalendarEvent[]> {
    const db = await ensureDb();
    const rows = await db.getAllAsync<{ id: string; payload_json: string }>(
      'SELECT id, payload_json FROM events;',
    );
    const events: CalendarEvent[] = [];
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.payload_json) as CalendarEvent;
        if (parsed && typeof parsed.id === 'string') {
          events.push(parsed);
        }
      } catch {
        // Ignore malformed event rows rather than crashing the event list
      }
    }
    return sortEvents(events);
  },

  async upsertEvent(event: CalendarEvent): Promise<void> {
    const db = await ensureDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO events (id, payload_json, updated_at) VALUES (?, ?, ?);',
      event.id,
      JSON.stringify(event),
      event.updatedAtIso,
    );
  },

  async deleteEvent(id: string): Promise<void> {
    const db = await ensureDb();
    await db.runAsync('DELETE FROM events WHERE id = ?;', id);
  },

  async replaceAll(settings: AppSettings, events: CalendarEvent[]): Promise<void> {
    const db = await ensureDb();
    const normalized = normalizeSettings(settings);
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'INSERT OR REPLACE INTO settings_json (key, value) VALUES (?, ?);',
        SETTINGS_KEY,
        JSON.stringify(normalized),
      );
      await db.runAsync('DELETE FROM events;');
      for (const event of events) {
        await db.runAsync(
          'INSERT OR REPLACE INTO events (id, payload_json, updated_at) VALUES (?, ?, ?);',
          event.id,
          JSON.stringify(event),
          event.updatedAtIso,
        );
      }
    });
  },

  async mergeBackup(payload: BackupPayloadV1): Promise<{ added: number; updated: number }> {
    const db = await ensureDb();
    let added = 0;
    let updated = 0;

    await db.withTransactionAsync(async () => {
      const existingRows = await db.getAllAsync<{ id: string; payload_json: string; updated_at: string }>(
        'SELECT id, payload_json, updated_at FROM events;',
      );
      const existingMap = new Map<string, CalendarEvent>();
      for (const row of existingRows) {
        try {
          const parsed = JSON.parse(row.payload_json) as CalendarEvent;
          if (parsed && typeof parsed.id === 'string') {
            existingMap.set(parsed.id, parsed);
          }
        } catch {
          // Ignore malformed row
        }
      }

      for (const incoming of payload.events) {
        const existing = existingMap.get(incoming.id);
        if (!existing) {
          await db.runAsync(
            'INSERT OR REPLACE INTO events (id, payload_json, updated_at) VALUES (?, ?, ?);',
            incoming.id,
            JSON.stringify(incoming),
            incoming.updatedAtIso,
          );
          existingMap.set(incoming.id, incoming);
          added += 1;
        } else if (isNewerTimestamp(incoming.updatedAtIso, existing.updatedAtIso)) {
          await db.runAsync(
            'INSERT OR REPLACE INTO events (id, payload_json, updated_at) VALUES (?, ?, ?);',
            incoming.id,
            JSON.stringify(incoming),
            incoming.updatedAtIso,
          );
          existingMap.set(incoming.id, incoming);
          updated += 1;
        }
      }
    });

    return { added, updated };
  },
};
