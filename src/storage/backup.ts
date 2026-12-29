import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { z } from 'zod';
import type { AppSettings, BackupPayloadV1, CalendarEvent } from './types';

export const BACKUP_APP_ID = 'io.github.onecalendar.app' as const;

const CalendarSystemSchema = z.enum(['english', 'nepali', 'indian', 'chinese']);
const LunarSystemSchema = z.enum(['amanta', 'purnimanta']);
const ThemeModeSchema = z.enum(['light', 'dark', 'system']);

const LocationConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  elevationMeters: z.number().finite(),
  utcOffsetMinutes: z.number().finite().min(-720).max(840),
});

const FestivalFilterStateSchema = z.object({
  nepali: z.boolean(),
  indian: z.boolean(),
  chinese: z.boolean(),
  hinduAstronomical: z.boolean(),
  solarTerm: z.boolean(),
});

const AppSettingsSchema = z.object({
  activeSystem: CalendarSystemSchema,
  lunarSystem: LunarSystemSchema,
  location: LocationConfigSchema,
  weekStart: z.union([z.literal(0), z.literal(1)]),
  nativeScriptEnabled: z.boolean(),
  themeMode: ThemeModeSchema,
  festivalFilters: FestivalFilterStateSchema,
});

const RecurrenceRuleSchema = z.object({
  anchor: z.enum(['gregorian', 'bikram_sambat', 'chinese_lunar', 'hindu_tithi']),
  frequency: z.enum(['none', 'yearly', 'monthly']),
  gregorianMonth: z.number().int().min(1).max(12).optional(),
  gregorianDay: z.number().int().min(1).max(31).optional(),
  bsMonth: z.number().int().min(1).max(12).optional(),
  bsDay: z.number().int().min(1).max(32).optional(),
  chineseMonth: z.number().int().min(1).max(12).optional(),
  chineseDay: z.number().int().min(1).max(30).optional(),
  chineseIsLeapMonth: z.boolean().optional(),
  hinduLunarMonth: z.number().int().min(1).max(12).optional(),
  hinduPaksha: z.enum(['Shukla', 'Krishna']).optional(),
  hinduTithiNumber: z.number().int().min(1).max(15).optional(),
  hinduLunarSystem: LunarSystemSchema.optional(),
  adhikMaasPolicy: z.enum(['skip', 'regular_only', 'include_adhik']),
  leapMonthPolicy: z.enum(['skip', 'regular_month', 'leap_only']),
  clampMissingDay: z.boolean(),
});

const CalendarEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  notes: z.string().optional(),
  anchorGregorianIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
  timeLocal: z.string().regex(/^\d{2}:\d{2}$/, 'Expected HH:MM').optional(),
  reminderMinutesBefore: z.number().int().min(0).nullable(),
  colorTag: CalendarSystemSchema.optional(),
  recurrence: RecurrenceRuleSchema,
  createdAtIso: z.string().min(1),
  updatedAtIso: z.string().min(1),
});

export const BackupPayloadV1Schema: z.ZodType<BackupPayloadV1> = z.object({
  schemaVersion: z.literal(1),
  exportedAtIso: z.string().min(1),
  appId: z.literal(BACKUP_APP_ID),
  settings: AppSettingsSchema,
  events: z.array(CalendarEventSchema),
});

export function createBackupPayload(
  settings: AppSettings,
  events: CalendarEvent[],
): BackupPayloadV1 {
  return {
    schemaVersion: 1,
    exportedAtIso: new Date().toISOString(),
    appId: BACKUP_APP_ID,
    settings: {
      ...settings,
      location: { ...settings.location },
      festivalFilters: { ...settings.festivalFilters },
    },
    events: events.map((ev) => ({
      ...ev,
      recurrence: { ...ev.recurrence },
    })),
  };
}

export function parseBackupJson(rawJson: string): BackupPayloadV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid backup JSON syntax: ${detail}`);
  }

  const result = BackupPayloadV1Schema.safeParse(parsed);
  if (!result.success) {
    const issueSummary = result.error.issues
      .slice(0, 5)
      .map((issue) => {
        const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
        return `${path}: ${issue.message}`;
      })
      .join('; ');
    throw new Error(`Invalid One Calendar backup schema: ${issueSummary}`);
  }

  return result.data;
}

function formatBackupDateStamp(exportedAtIso: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(exportedAtIso);
  if (match) {
    return match[1];
  }
  return new Date().toISOString().slice(0, 10);
}

export async function exportBackupFile(payload: BackupPayloadV1): Promise<void> {
  const validated = BackupPayloadV1Schema.parse(payload);
  const json = JSON.stringify(validated, null, 2);
  const dateStamp = formatBackupDateStamp(validated.exportedAtIso);
  const filename = `one-calendar-backup-${dateStamp}.json`;

  if (Platform.OS === 'web') {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') {
      throw new Error('Browser file download is unavailable in this environment.');
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    try {
      anchor.click();
    } finally {
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return;
  }

  const baseDir = FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('Native document directory is unavailable for exporting backup.');
  }
  const fileUri = `${baseDir.endsWith('/') ? baseDir : `${baseDir}/`}${filename}`;
  await FileSystem.writeAsStringAsync(fileUri, json, { encoding: 'utf8' });

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (!sharingAvailable) {
    throw new Error(`Backup saved to ${fileUri}, but sharing is unavailable on this device.`);
  }
  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/json',
    dialogTitle: 'Export One Calendar Backup',
    UTI: 'public.json',
  });
}

function readWebFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read selected file.'));
    reader.readAsText(file);
  });
}

export async function pickAndReadBackupFile(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') {
      throw new Error('Browser file picker is unavailable in this environment.');
    }
    return new Promise<string | null>((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json,.json';
      input.style.display = 'none';

      let settled = false;
      const cleanup = () => {
        if (input.parentNode) {
          input.parentNode.removeChild(input);
        }
        if (typeof window !== 'undefined') {
          window.removeEventListener('focus', onWindowFocus);
        }
      };

      const finish = (value: string | null, err?: unknown) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (err !== undefined) {
          reject(err);
        } else {
          resolve(value);
        }
      };

      const onWindowFocus = () => {
        setTimeout(() => {
          if (!settled && (!input.files || input.files.length === 0)) {
            finish(null);
          }
        }, 300);
      };

      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) {
          finish(null);
          return;
        }
        try {
          const text = await readWebFileAsText(file);
          finish(text);
        } catch (err) {
          finish(null, err);
        }
      });

      input.addEventListener('cancel', () => {
        finish(null);
      });

      document.body.appendChild(input);
      if (typeof window !== 'undefined') {
        window.addEventListener('focus', onWindowFocus, { once: true });
      }
      input.click();
    });
  }

  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets || picked.assets.length === 0) {
    return null;
  }

  const asset = picked.assets[0];
  if (!asset?.uri) {
    return null;
  }
  return FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
}
