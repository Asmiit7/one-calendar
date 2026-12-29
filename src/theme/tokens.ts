import { Platform } from 'react-native';

export type CalendarSystem = 'english' | 'nepali' | 'indian' | 'chinese';

export interface CalendarAccent {
  primary: string;
  tint: string;
  border: string;
  onPrimary: string;
  surfaceTint: string;
}

export interface ThemePalette {
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderSubtle: string;
  solarTerm: string;
  eventDot: string;
  projectedBadgeBg: string;
  projectedBadgeText: string;
  accents: Record<CalendarSystem, CalendarAccent>;
}

export const lightPalette: ThemePalette = {
  mode: 'light',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceElevated: '#F4F4F2',
  surfaceSubtle: '#FAFAFA',
  textPrimary: '#111110',
  textSecondary: '#52524E',
  textMuted: '#8C8C85',
  border: '#E5E5E1',
  borderSubtle: '#EFEFEC',
  solarTerm: '#C2410C',
  eventDot: '#374151',
  projectedBadgeBg: '#FEF3C7',
  projectedBadgeText: '#92400E',
  accents: {
    english: {
      primary: '#2563EB',
      tint: '#EFF6FF',
      border: '#DBEAFE',
      onPrimary: '#FFFFFF',
      surfaceTint: '#F8FAFF',
    },
    nepali: {
      primary: '#DC2626',
      tint: '#FEF2F2',
      border: '#FECACA',
      onPrimary: '#FFFFFF',
      surfaceTint: '#FFFAFA',
    },
    indian: {
      primary: '#B45309',
      tint: '#FFFBEB',
      border: '#FDE68A',
      onPrimary: '#FFFFFF',
      surfaceTint: '#FFFCF5',
    },
    chinese: {
      primary: '#059669',
      tint: '#ECFDF5',
      border: '#A7F3D0',
      onPrimary: '#FFFFFF',
      surfaceTint: '#F7FDFA',
    },
  },
};

export const darkPalette: ThemePalette = {
  mode: 'dark',
  background: '#141414',
  surface: '#191919',
  surfaceElevated: '#242424',
  surfaceSubtle: '#1E1E1E',
  textPrimary: '#F2F2F0',
  textSecondary: '#A8A8A2',
  textMuted: '#6E6E68',
  border: '#2A2A2A',
  borderSubtle: '#222222',
  solarTerm: '#FB923C',
  eventDot: '#D4D4D0',
  projectedBadgeBg: '#3A280A',
  projectedBadgeText: '#FCD34D',
  accents: {
    english: {
      primary: '#60A5FA',
      tint: '#17253B',
      border: '#1E3A5F',
      onPrimary: '#0E1117',
      surfaceTint: '#161B22',
    },
    nepali: {
      primary: '#F87171',
      tint: '#2E1717',
      border: '#4C2020',
      onPrimary: '#141414',
      surfaceTint: '#1C1616',
    },
    indian: {
      primary: '#FBBF24',
      tint: '#2E220D',
      border: '#4D3812',
      onPrimary: '#141414',
      surfaceTint: '#1C1912',
    },
    chinese: {
      primary: '#34D399',
      tint: '#0F2A22',
      border: '#174437',
      onPrimary: '#141414',
      surfaceTint: '#141C1A',
    },
  },
};

export const FONT_NAMES = {
  devanagari: 'NotoSansDevanagari-Subset',
  sc: 'NotoSansSC-Subset',
} as const;

export function fontFamilySans(): string {
  return (
    Platform.select({
      web: '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      ios: 'System',
      android: 'sans-serif',
      default: 'sans-serif',
    }) ?? 'sans-serif'
  );
}

export function fontFamilyDevanagari(): string {
  return (
    Platform.select({
      web: `"${FONT_NAMES.devanagari}", "Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", sans-serif`,
      default: FONT_NAMES.devanagari,
    }) ?? FONT_NAMES.devanagari
  );
}

export function fontFamilySC(): string {
  return (
    Platform.select({
      web: `"${FONT_NAMES.sc}", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`,
      default: FONT_NAMES.sc,
    }) ?? FONT_NAMES.sc
  );
}

export function getThemePalette(scheme: 'light' | 'dark'): ThemePalette {
  return scheme === 'dark' ? darkPalette : lightPalette;
}
