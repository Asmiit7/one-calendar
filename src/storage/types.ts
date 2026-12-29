import { DEFAULT_LOCATION } from '../data/presets';
import type { UILanguage } from '../data/i18n';
import type { CalendarSystem, LocationConfig } from '../engine/types';

export type RecurrenceAnchor =
  | 'gregorian'
  | 'bikram_sambat'
  | 'chinese_lunar'
  | 'hindu_tithi';

export type RecurrenceFrequency = 'none' | 'yearly' | 'monthly';

export interface RecurrenceRule {
  anchor: RecurrenceAnchor;
  frequency: RecurrenceFrequency;
  // Anchor fields (populated based on anchor)
  gregorianMonth?: number; // 1..12
  gregorianDay?: number;   // 1..31
  bsMonth?: number;        // 1..12
  bsDay?: number;          // 1..32
  chineseMonth?: number;   // 1..12
  chineseDay?: number;     // 1..30
  chineseIsLeapMonth?: boolean;
  hinduLunarMonth?: number; // 1..12
  hinduPaksha?: 'Shukla' | 'Krishna';
  hinduTithiNumber?: number; // 1..15 (15 = Purnima in Shukla, Amavasya in Krishna)
  hinduLunarSystem?: 'amanta' | 'purnimanta';
  // Edge policies
  adhikMaasPolicy: 'skip' | 'regular_only' | 'include_adhik';
  leapMonthPolicy: 'skip' | 'regular_month' | 'leap_only';
  clampMissingDay: boolean; // e.g. Feb 29->28, BS 32->31, CN 30->29
}

export interface CalendarEvent {
  id: string;               // UUID v4
  title: string;
  notes?: string;
  anchorGregorianIso: string; // Initial occurrence "YYYY-MM-DD"
  timeLocal?: string;         // Optional "HH:MM" (24h); undefined = all-day (fires 09:00)
  reminderMinutesBefore: number | null; // null = no notification; 0, 15, 60, 1440
  colorTag?: CalendarSystem;
  recurrence: RecurrenceRule;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface FestivalFilterState {
  nepali: boolean;
  indian: boolean;
  chinese: boolean;
  hinduAstronomical: boolean;
  solarTerm: boolean;
  global?: boolean;
}

export interface AppSettings {
  activeSystem: CalendarSystem;
  lunarSystem: 'amanta' | 'purnimanta'; // Default: 'purnimanta'
  location: LocationConfig;             // Default: New Delhi (+05:30)
  weekStart: 0 | 1;                     // Default: 0 (Sunday)
  nativeScriptEnabled: boolean;         // Default: false
  uiLanguage?: UILanguage;              // Default: 'en'
  themeMode: 'light' | 'dark' | 'system'; // Default: 'system'
  festivalFilters: FestivalFilterState; // All true by default
}

export interface BackupPayloadV1 {
  schemaVersion: 1;
  exportedAtIso: string;
  appId: 'io.github.onecalendar.app';
  settings: AppSettings;
  events: CalendarEvent[];
}

export interface StorageAdapter {
  init(): Promise<void>;
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  listEvents(): Promise<CalendarEvent[]>;
  upsertEvent(event: CalendarEvent): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  replaceAll(settings: AppSettings, events: CalendarEvent[]): Promise<void>;
  mergeBackup(payload: BackupPayloadV1): Promise<{ added: number; updated: number }>;
}

export const DEFAULT_SETTINGS: AppSettings = {
  activeSystem: 'english',
  lunarSystem: 'purnimanta',
  location: { ...DEFAULT_LOCATION },
  weekStart: 0,
  nativeScriptEnabled: false,
  themeMode: 'system',
  festivalFilters: {
    nepali: true,
    indian: true,
    chinese: true,
    hinduAstronomical: true,
    solarTerm: true,
    global: true,
  },
};
