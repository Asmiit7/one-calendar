import {
  Check,
  Download,
  Globe,
  MapPin,
  Moon,
  Sun,
  Upload,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { LOCATION_PRESETS } from '../../data/presets';
import type { LocationConfig, LunarSystem, ThemeMode, WeekStart } from '../../engine/types';
import {
  parseBackupJson,
  pickAndReadBackupFile,
} from '../../storage/backup';
import type { FestivalFilterState } from '../../storage/types';

const FESTIVAL_FILTER_ITEMS: readonly {
  key: keyof FestivalFilterState;
  label: string;
  desc: string;
}[] = [
  {
    key: 'global',
    label: 'Global / English Holidays',
    desc: "New Year's, Easter, Mother's & Father's Day, Halloween, Christmas, Boxing Day",
  },
  {
    key: 'nepali',
    label: 'Nepali Festivals',
    desc: 'Dashain, Tihar, Teej, New Year, Buddha Jayanti',
  },
  {
    key: 'indian',
    label: 'Indian Festivals',
    desc: 'Diwali, Holi, Navratri, Ganesh Chaturthi, civic days',
  },
  {
    key: 'chinese',
    label: 'Chinese Festivals',
    desc: 'Spring Festival, Mid-Autumn, Dragon Boat, Qingming',
  },
  {
    key: 'hinduAstronomical',
    label: 'Hindu Astronomical',
    desc: 'Ekadashi, Purnima, Amavasya, Sankranti',
  },
  {
    key: 'solarTerm',
    label: '24 Solar Terms',
    desc: 'Chinese Jieqi markers highlighted in red',
  },
];

const THEME_OPTIONS: readonly { key: ThemeMode; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

export default function SettingsScreen() {
  const {
    settings,
    events,
    theme,
    activeAccent,
    fonts,
    updateSettings,
    importBackupData,
    exportBackupData,
  } = useApp();

  const [customName, setCustomName] = useState(settings.location.name);
  const [customLat, setCustomLat] = useState(String(settings.location.latitude));
  const [customLon, setCustomLon] = useState(
    String(settings.location.longitude),
  );
  const [customElev, setCustomElev] = useState(
    String(settings.location.elevationMeters),
  );
  const [customOffset, setCustomOffset] = useState(
    String(settings.location.utcOffsetMinutes),
  );
  const [showCustomForm, setShowCustomForm] = useState(
    settings.location.id === 'custom',
  );
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setCustomName(settings.location.name);
    setCustomLat(String(settings.location.latitude));
    setCustomLon(String(settings.location.longitude));
    setCustomElev(String(settings.location.elevationMeters));
    setCustomOffset(String(settings.location.utcOffsetMinutes));
    if (settings.location.id === 'custom') {
      setShowCustomForm(true);
    }
  }, [settings.location]);

  const handleSelectLunarSystem = (lunarSystem: LunarSystem) => {
    void updateSettings({ lunarSystem });
  };

  const handleSelectPreset = (preset: LocationConfig) => {
    setShowCustomForm(false);
    setStatusBanner(null);
    void updateSettings({ location: { ...preset } });
  };

  const handleSaveCustomLocation = async () => {
    const lat = Number(customLat);
    const lon = Number(customLon);
    const elev = Number(customElev);
    const offset = Number(customOffset);

    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setStatusBanner({
        kind: 'error',
        text: 'Latitude must be between -90 and 90 degrees.',
      });
      return;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      setStatusBanner({
        kind: 'error',
        text: 'Longitude must be between -180 and 180 degrees.',
      });
      return;
    }
    if (!Number.isFinite(elev)) {
      setStatusBanner({
        kind: 'error',
        text: 'Elevation must be a valid number in meters.',
      });
      return;
    }
    if (!Number.isFinite(offset) || offset < -720 || offset > 840) {
      setStatusBanner({
        kind: 'error',
        text: 'UTC offset must be between -720 and +840 minutes.',
      });
      return;
    }

    const customLoc: LocationConfig = {
      id: 'custom',
      name: customName.trim() || 'Custom Coordinates',
      latitude: lat,
      longitude: lon,
      elevationMeters: elev,
      utcOffsetMinutes: Math.round(offset),
    };

    await updateSettings({ location: customLoc });
    setStatusBanner({
      kind: 'success',
      text: `Updated location to ${customLoc.name} and rescheduled reminders.`,
    });
  };

  const handleToggleFilter = (key: keyof FestivalFilterState, val: boolean) => {
    void updateSettings((prev) => ({
      ...prev,
      festivalFilters: {
        ...prev.festivalFilters,
        [key]: val,
      },
    }));
  };

  const handleSelectWeekStart = (weekStart: WeekStart) => {
    void updateSettings({ weekStart });
  };

  const handleSelectTheme = (themeMode: ThemeMode) => {
    void updateSettings({ themeMode });
  };

  const handleExport = async () => {
    try {
      await exportBackupData();
      setStatusBanner({
        kind: 'success',
        text: `Exported backup (${events.length} event${events.length === 1 ? '' : 's'}).`,
      });
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text:
          err instanceof Error ? err.message : 'Failed to export JSON backup.',
      });
    }
  };

  const handleImport = async (mode: 'merge' | 'replace') => {
    try {
      const rawJson = await pickAndReadBackupFile();
      if (rawJson === null) {
        return;
      }
      const payload = parseBackupJson(rawJson);
      const result = await importBackupData(payload, mode);
      setStatusBanner({
        kind: 'success',
        text:
          mode === 'replace'
            ? `Replaced settings and restored ${result.added} event(s).`
            : `Merged backup: ${result.added} added, ${result.updated} updated.`,
      });
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text:
          err instanceof Error ? err.message : 'Failed to import JSON backup.',
      });
    }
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
        <View style={styles.pageHeader}>
          <Text
            style={[
              styles.pageTitle,
              { color: theme.textPrimary, fontFamily: fonts.sans },
            ]}
          >
            Settings
          </Text>
          <Text
            style={[
              styles.pageSub,
              { color: theme.textSecondary, fontFamily: fonts.sans },
            ]}
          >
            Panchang convention, reference location, scripts, filters & offline backup
          </Text>
        </View>

        {statusBanner && (
          <View
            style={[
              styles.banner,
              {
                backgroundColor:
                  statusBanner.kind === 'error'
                    ? theme.mode === 'dark'
                      ? '#450A0A'
                      : '#FEF2F2'
                    : activeAccent.tint,
                borderColor:
                  statusBanner.kind === 'error'
                    ? theme.solarTerm
                    : activeAccent.border,
              },
            ]}
          >
            <Text
              style={[
                styles.bannerText,
                {
                  color:
                    statusBanner.kind === 'error'
                      ? theme.solarTerm
                      : activeAccent.primary,
                  fontFamily: fonts.sans,
                },
              ]}
            >
              {statusBanner.text}
            </Text>
          </View>
        )}

        {/* Lunar Convention */}
        <Text
          style={[
            styles.sectionLabel,
            { color: theme.textSecondary, fontFamily: fonts.sans },
          ]}
        >
          HINDU LUNAR CONVENTION
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.segmentRow}>
            {(
              [
                {
                  key: 'purnimanta',
                  title: 'Purnimanta',
                  sub: 'Ends on Purnima (North India)',
                },
                {
                  key: 'amanta',
                  title: 'Amanta',
                  sub: 'Ends on Amavasya (South/West)',
                },
              ] as const
            ).map((opt) => {
              const selected = settings.lunarSystem === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectLunarSystem(opt.key)}
                  style={[
                    styles.choiceCard,
                    {
                      backgroundColor: selected
                        ? activeAccent.tint
                        : theme.background,
                      borderColor: selected
                        ? activeAccent.primary
                        : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.choiceTitle,
                      {
                        color: selected
                          ? activeAccent.primary
                          : theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  >
                    {opt.title}
                  </Text>
                  <Text
                    style={[
                      styles.choiceSub,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    {opt.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Reference City & Coordinates */}
        <Text
          style={[
            styles.sectionLabel,
            { color: theme.textSecondary, fontFamily: fonts.sans },
          ]}
        >
          REFERENCE CITY (SUNRISE & PANCHANG)
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {LOCATION_PRESETS.map((preset, idx) => {
            const selected = settings.location.id === preset.id;
            return (
              <Pressable
                key={preset.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => handleSelectPreset(preset)}
                style={[
                  styles.presetRow,
                  idx < LOCATION_PRESETS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.border,
                  },
                ]}
              >
                <View style={styles.presetLeft}>
                  <MapPin
                    size={16}
                    color={selected ? activeAccent.primary : theme.textMuted}
                  />
                  <View style={styles.presetTextCol}>
                    <Text
                      style={[
                        styles.presetName,
                        {
                          color: selected
                            ? activeAccent.primary
                            : theme.textPrimary,
                          fontFamily: fonts.sans,
                        },
                      ]}
                    >
                      {preset.name}
                    </Text>
                    <Text
                      style={[
                        styles.presetCoords,
                        { color: theme.textMuted, fontFamily: fonts.sans },
                      ]}
                    >
                      {preset.latitude.toFixed(2)}°N,{' '}
                      {preset.longitude.toFixed(2)}°E · {preset.elevationMeters}m
                    </Text>
                  </View>
                </View>
                {selected && <Check size={18} color={activeAccent.primary} />}
              </Pressable>
            );
          })}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Custom coordinates"
            onPress={() => setShowCustomForm((v) => !v)}
            style={[
              styles.customToggleBtn,
              {
                borderColor:
                  settings.location.id === 'custom'
                    ? activeAccent.primary
                    : theme.border,
                backgroundColor:
                  settings.location.id === 'custom'
                    ? activeAccent.tint
                    : theme.background,
              },
            ]}
          >
            <Globe
              size={15}
              color={
                settings.location.id === 'custom'
                  ? activeAccent.primary
                  : theme.textSecondary
              }
            />
            <Text
              style={[
                styles.customToggleText,
                {
                  color:
                    settings.location.id === 'custom'
                      ? activeAccent.primary
                      : theme.textPrimary,
                  fontFamily: fonts.sans,
                },
              ]}
            >
              {showCustomForm ? 'Hide Custom Coordinates' : 'Use Custom Coordinates'}
            </Text>
          </Pressable>

          {showCustomForm && (
            <View style={styles.customForm}>
              <View style={styles.fieldGroup}>
                <Text
                  style={[
                    styles.fieldLabel,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  Location Label
                </Text>
                <TextInput
                  accessibilityLabel="Custom location name"
                  value={customName}
                  onChangeText={setCustomName}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                      fontFamily: fonts.sans,
                    },
                  ]}
                />
              </View>

              <View style={styles.coordsGrid}>
                <View style={styles.coordField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Latitude (°N)
                  </Text>
                  <TextInput
                    accessibilityLabel="Custom latitude"
                    keyboardType="numbers-and-punctuation"
                    value={customLat}
                    onChangeText={setCustomLat}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>

                <View style={styles.coordField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Longitude (°E)
                  </Text>
                  <TextInput
                    accessibilityLabel="Custom longitude"
                    keyboardType="numbers-and-punctuation"
                    value={customLon}
                    onChangeText={setCustomLon}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.coordsGrid}>
                <View style={styles.coordField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    Elevation (m)
                  </Text>
                  <TextInput
                    accessibilityLabel="Custom elevation"
                    keyboardType="numbers-and-punctuation"
                    value={customElev}
                    onChangeText={setCustomElev}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>

                <View style={styles.coordField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textSecondary, fontFamily: fonts.sans },
                    ]}
                  >
                    UTC Offset (min)
                  </Text>
                  <TextInput
                    accessibilityLabel="Custom UTC offset in minutes"
                    keyboardType="numbers-and-punctuation"
                    value={customOffset}
                    onChangeText={setCustomOffset}
                    style={[
                      styles.input,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  />
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Apply Custom Location"
                onPress={() => void handleSaveCustomLocation()}
                style={[
                  styles.applyBtn,
                  { backgroundColor: activeAccent.primary },
                ]}
              >
                <Text
                  style={[
                    styles.applyBtnText,
                    { color: activeAccent.onPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  Apply Custom Coordinates
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Display & Typography */}
        <Text
          style={[
            styles.sectionLabel,
            { color: theme.textSecondary, fontFamily: fonts.sans },
          ]}
        >
          DISPLAY & TYPOGRAPHY
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={styles.switchTextBlock}>
              <Text
                style={[
                  styles.rowTitle,
                  { color: theme.textPrimary, fontFamily: fonts.sans },
                ]}
              >
                Native Script Labels
              </Text>
              <Text
                style={[
                  styles.rowSub,
                  { color: theme.textSecondary, fontFamily: fonts.sans },
                ]}
              >
                Show Devanagari & Simplified Hanzi alongside English in headers, detail sheets, and converter
              </Text>
            </View>
            <Switch
              accessibilityLabel="Native Script Labels"
              value={settings.nativeScriptEnabled}
              onValueChange={(val) =>
                void updateSettings({ nativeScriptEnabled: val })
              }
              trackColor={{
                false: theme.border,
                true: activeAccent.primary,
              }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={theme.border}
              {...({ activeThumbColor: '#FFFFFF' } as Record<string, string>)}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <Text
            style={[
              styles.rowTitle,
              { color: theme.textPrimary, fontFamily: fonts.sans },
            ]}
          >
            Week Start Day
          </Text>
          <View style={styles.pillRow}>
            {(
              [
                { value: 0 as WeekStart, label: 'Sunday' },
                { value: 1 as WeekStart, label: 'Monday' },
              ] as const
            ).map((opt) => {
              const selected = settings.weekStart === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectWeekStart(opt.value)}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: selected
                        ? activeAccent.primary
                        : theme.background,
                      borderColor: selected
                        ? activeAccent.primary
                        : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      {
                        color: selected
                          ? activeAccent.onPrimary
                          : theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <Text
            style={[
              styles.rowTitle,
              { color: theme.textPrimary, fontFamily: fonts.sans },
            ]}
          >
            Appearance Theme
          </Text>
          <View style={styles.pillRow}>
            {THEME_OPTIONS.map((opt) => {
              const selected = settings.themeMode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectTheme(opt.key)}
                  style={[
                    styles.pillBtn,
                    {
                      backgroundColor: selected
                        ? activeAccent.primary
                        : theme.background,
                      borderColor: selected
                        ? activeAccent.primary
                        : theme.border,
                    },
                  ]}
                >
                  {opt.key === 'light' && (
                    <Sun
                      size={14}
                      color={selected ? activeAccent.onPrimary : theme.textMuted}
                    />
                  )}
                  {opt.key === 'dark' && (
                    <Moon
                      size={14}
                      color={selected ? activeAccent.onPrimary : theme.textMuted}
                    />
                  )}
                  <Text
                    style={[
                      styles.pillText,
                      {
                        color: selected
                          ? activeAccent.onPrimary
                          : theme.textPrimary,
                        fontFamily: fonts.sans,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Per-Culture Festival Filters */}
        <Text
          style={[
            styles.sectionLabel,
            { color: theme.textSecondary, fontFamily: fonts.sans },
          ]}
        >
          FESTIVAL & ASTRONOMICAL FILTERS
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {FESTIVAL_FILTER_ITEMS.map((item, idx) => (
            <View
              key={item.key}
              style={[
                styles.switchRow,
                styles.filterItemRow,
                idx < FESTIVAL_FILTER_ITEMS.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <View style={styles.switchTextBlock}>
                <Text
                  style={[
                    styles.rowTitle,
                    { color: theme.textPrimary, fontFamily: fonts.sans },
                  ]}
                >
                  {item.label}
                </Text>
                <Text
                  style={[
                    styles.rowSub,
                    { color: theme.textSecondary, fontFamily: fonts.sans },
                  ]}
                >
                  {item.desc}
                </Text>
              </View>
              <Switch
                accessibilityLabel={item.label}
                value={settings.festivalFilters[item.key] ?? true}
                onValueChange={(val) => handleToggleFilter(item.key, val)}
                trackColor={{
                  false: theme.border,
                  true: activeAccent.primary,
                }}
                thumbColor="#FFFFFF"
                ios_backgroundColor={theme.border}
                {...({ activeThumbColor: '#FFFFFF' } as Record<string, string>)}
              />
            </View>
          ))}
        </View>

        {/* JSON Backup & Restore */}
        <Text
          style={[
            styles.sectionLabel,
            { color: theme.textSecondary, fontFamily: fonts.sans },
          ]}
        >
          OFFLINE JSON BACKUP
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Text
            style={[
              styles.rowSub,
              { color: theme.textSecondary, fontFamily: fonts.sans },
            ]}
          >
            Export or restore your settings and {events.length} personal event
            {events.length === 1 ? '' : 's'} as a portable JSON file. No account or cloud required.
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Export JSON Backup"
            onPress={() => void handleExport()}
            style={[
              styles.backupPrimaryBtn,
              { backgroundColor: activeAccent.primary },
            ]}
          >
            <Download size={16} color={activeAccent.onPrimary} />
            <Text
              style={[
                styles.backupPrimaryText,
                { color: activeAccent.onPrimary, fontFamily: fonts.sans },
              ]}
            >
              Export JSON Backup
            </Text>
          </Pressable>

          <View style={styles.pillRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Import JSON Backup (Merge)"
              onPress={() => void handleImport('merge')}
              style={[
                styles.pillBtn,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
            >
              <Upload size={14} color={theme.textPrimary} />
              <Text
                style={[
                  styles.pillText,
                  { color: theme.textPrimary, fontFamily: fonts.sans },
                ]}
              >
                Import (Merge)
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Import JSON Backup (Replace)"
              onPress={() => void handleImport('replace')}
              style={[
                styles.pillBtn,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.solarTerm,
                },
              ]}
            >
              <Upload size={14} color={theme.solarTerm} />
              <Text
                style={[
                  styles.pillText,
                  { color: theme.solarTerm, fontFamily: fonts.sans },
                ]}
              >
                Import (Replace)
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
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
    paddingBottom: 48,
    gap: 10,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  pageHeader: {
    gap: 3,
    marginBottom: 2,
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
  },
  langBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  langBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  banner: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 6,
  },
  card: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 3,
    minHeight: 62,
    justifyContent: 'center',
  },
  choiceTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  choiceSub: {
    fontSize: 11,
    lineHeight: 15,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    minHeight: 48,
    gap: 10,
  },
  presetLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  presetTextCol: {
    flex: 1,
    gap: 1,
  },
  presetName: {
    fontSize: 14,
    fontWeight: '600',
  },
  presetCoords: {
    fontSize: 11,
  },
  customToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
  },
  customToggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  customForm: {
    gap: 10,
    marginTop: 4,
  },
  fieldGroup: {
    gap: 4,
  },
  coordsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  coordField: {
    flex: 1,
    gap: 4,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 14,
  },
  applyBtn: {
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  filterItemRow: {
    paddingVertical: 8,
  },
  switchTextBlock: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 2,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  backupPrimaryBtn: {
    minHeight: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  backupPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
