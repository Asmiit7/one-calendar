export interface LocationPreset {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  elevationMeters: number;
  utcOffsetMinutes: number;
}

export const LOCATION_PRESETS: readonly LocationPreset[] = [
  {
    id: 'new_delhi',
    name: 'New Delhi, India (IST +05:30)',
    latitude: 28.6139,
    longitude: 77.209,
    elevationMeters: 216,
    utcOffsetMinutes: 330,
  },
  {
    id: 'kathmandu',
    name: 'Kathmandu, Nepal (NPT +05:45)',
    latitude: 27.7172,
    longitude: 85.324,
    elevationMeters: 1400,
    utcOffsetMinutes: 345,
  },
  {
    id: 'mumbai',
    name: 'Mumbai, India (IST +05:30)',
    latitude: 19.076,
    longitude: 72.8777,
    elevationMeters: 14,
    utcOffsetMinutes: 330,
  },
  {
    id: 'beijing',
    name: 'Beijing, China (CST +08:00)',
    latitude: 39.9042,
    longitude: 116.4074,
    elevationMeters: 43,
    utcOffsetMinutes: 480,
  },
] as const;

export const DEFAULT_LOCATION: LocationPreset = LOCATION_PRESETS[0];

export function getPresetById(id: string): LocationPreset | undefined {
  return LOCATION_PRESETS.find((preset) => preset.id === id);
}
