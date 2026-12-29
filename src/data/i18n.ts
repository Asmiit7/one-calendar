import type { CalendarSystem } from '../engine/types';

export type UILanguage = 'en';

export interface UIStrings {
  appName: string;
  navCalendars: string;
  navConvert: string;
  navEvents: string;
  navSettings: string;
  today: string;
  selected: string;
  details: string;
  thisMonth: string;
  noObservances: string;
  equivalentDates: string;
  panchang: string;
  observances: string;
  events: string;
  add: string;
  addEvent: string;
  noEvents: string;
  projected: string;
  projectedDesc: string;
  tithi: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  lunarMonth: string;
  allDay: string;
  switchCalendar: string;
  convertTitle: string;
  convertSub: string;
  viewInCalendar: string;
  eventsTitle: string;
  eventsSub: string;
  searchEvents: string;
  noEventsYet: string;
  festivalsAndSolarTerms: string;
  noFestivalsToday: string;
  weekdaysShort: readonly [string, string, string, string, string, string, string];
  weekdaysFull: readonly [string, string, string, string, string, string, string];
  systemNames: Record<CalendarSystem, { title: string; subtitle: string }>;
}

const EN_STRINGS: UIStrings = {
  appName: 'One Calendar',
  navCalendars: 'Calendars',
  navConvert: 'Convert',
  navEvents: 'Events',
  navSettings: 'Settings',
  today: 'Today',
  selected: 'Selected',
  details: 'Details',
  thisMonth: 'This month',
  noObservances: 'No observances this month.',
  equivalentDates: 'Equivalent dates',
  panchang: 'Panchang',
  observances: 'Observances',
  events: 'Events',
  add: 'Add',
  addEvent: 'Add event',
  noEvents: 'No personal events on this date.',
  projected: 'Projected',
  projectedDesc: 'Projected Bikram Sambat date (2084–2100 BS)',
  tithi: 'Tithi',
  nakshatra: 'Nakshatra',
  yoga: 'Yoga',
  karana: 'Karana',
  lunarMonth: 'Lunar month',
  allDay: 'All day',
  switchCalendar: 'Calendar system',
  convertTitle: '4-Way Date Converter',
  convertSub: 'Convert between English, Nepali BS, Indian Saka / Hindu Tithi, and Chinese Lunisolar (1970–2100 BS).',
  viewInCalendar: 'View in Calendar',
  eventsTitle: 'Events & Reminders',
  eventsSub: 'Offline calendar-anchored events & local notifications',
  searchEvents: 'Search events...',
  noEventsYet: 'No personal events yet',
  festivalsAndSolarTerms: 'FESTIVALS & SOLAR TERMS',
  noFestivalsToday: 'No festivals or solar terms on this date.',
  weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  weekdaysFull: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  systemNames: {
    english: { title: 'English', subtitle: 'Gregorian calendar' },
    nepali: { title: 'Nepali', subtitle: 'Bikram Sambat (BS)' },
    indian: { title: 'Indian', subtitle: 'Saka Samvat & Panchang' },
    chinese: { title: 'Chinese', subtitle: 'Lunisolar (UTC+8)' },
  },
};

export function getStrings(_lang?: string): UIStrings {
  return EN_STRINGS;
}
