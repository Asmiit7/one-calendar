import type { CalendarSystem } from '../engine/types';

export type UILanguage = 'en' | 'ne' | 'hi' | 'zh';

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
  languageLabel: string;
  languageSub: string;
  // Convert screen
  convertTitle: string;
  convertSub: string;
  viewInCalendar: string;
  // Events screen
  eventsTitle: string;
  eventsSub: string;
  searchEvents: string;
  noEventsYet: string;
  // Settings sections
  settingsLunarConvention: string;
  settingsReferenceCity: string;
  settingsWeekStart: string;
  settingsScripts: string;
  settingsFilters: string;
  settingsTheme: string;
  settingsBackup: string;
  // DayDetailSheet
  festivalsAndSolarTerms: string;
  noFestivalsToday: string;
  weekdaysShort: readonly [string, string, string, string, string, string, string]; // Sun..Sat
  weekdaysFull: readonly [string, string, string, string, string, string, string]; // Sun..Sat
  systemNames: Record<CalendarSystem, { title: string; subtitle: string }>;
}

export const LANGUAGE_OPTIONS: readonly { key: UILanguage; label: string; native: string }[] = [
  { key: 'en', label: 'English', native: 'English' },
  { key: 'ne', label: 'Nepali', native: 'नेपाली' },
  { key: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { key: 'zh', label: 'Chinese', native: '中文' },
];

const STRINGS: Record<UILanguage, UIStrings> = {
  en: {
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
    languageLabel: 'Language',
    languageSub: 'App navigation, weekdays & section headings',
    convertTitle: '4-Way Date Converter',
    convertSub: 'Convert between English, Nepali BS, Indian Saka / Hindu Tithi, and Chinese Lunisolar (1970–2100 BS).',
    viewInCalendar: 'View in Calendar',
    eventsTitle: 'Events & Reminders',
    eventsSub: 'Offline calendar-anchored events & local notifications',
    searchEvents: 'Search events...',
    noEventsYet: 'No personal events yet',
    settingsLunarConvention: 'HINDU LUNAR CONVENTION',
    settingsReferenceCity: 'REFERENCE CITY (SUNRISE & PANCHANG)',
    settingsWeekStart: 'WEEK START DAY',
    settingsScripts: 'SCRIPTS & DISPLAY',
    settingsFilters: 'FESTIVAL & OBSERVANCE FILTERS',
    settingsTheme: 'APPEARANCE',
    settingsBackup: 'OFFLINE BACKUP & RESTORE',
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
  },
  ne: {
    appName: 'One Calendar',
    navCalendars: 'पात्रो',
    navConvert: 'रूपान्तरण',
    navEvents: 'कार्यक्रम',
    navSettings: 'सेटिङ',
    today: 'आज',
    selected: 'छानिएको',
    details: 'विवरण',
    thisMonth: 'यो महिनामा',
    noObservances: 'यो महिनामा कुनै पर्व छैन।',
    equivalentDates: 'सबै मितिहरू',
    panchang: 'पञ्चाङ्ग',
    observances: 'पर्व तथा तिथि',
    events: 'कार्यक्रमहरू',
    add: 'थप्नुहोस्',
    addEvent: 'कार्यक्रम थप्नुहोस्',
    noEvents: 'यस मितिमा कुनै व्यक्तिगत कार्यक्रम छैन।',
    projected: 'अनुमानित',
    projectedDesc: 'अनुमानित विक्रम संवत् मिति (२०८४–२१०० वि.सं.)',
    tithi: 'तिथि',
    nakshatra: 'नक्षत्र',
    yoga: 'योग',
    karana: 'करण',
    lunarMonth: 'चन्द्र महिना',
    allDay: 'दिनभर',
    switchCalendar: 'पात्रो छान्नुहोस्',
    languageLabel: 'भाषा',
    languageSub: 'एप मेनु, बार तथा शीर्षकहरू',
    convertTitle: '४-तर्फी मिति रूपान्तरण',
    convertSub: 'अंग्रेजी, नेपाली वि.सं., भारतीय शक/तिथि र चिनियाँ पात्रोबीच रूपान्तरण (१९७०–२१०० वि.सं.)।',
    viewInCalendar: 'पात्रोमा हेर्नुहोस्',
    eventsTitle: 'कार्यक्रम र रिमाइन्डर',
    eventsSub: 'अफलाइन पात्रो-आधारित कार्यक्रम तथा सूचनाहरू',
    searchEvents: 'कार्यक्रम खोज्नुहोस्...',
    noEventsYet: 'अहिलेसम्म कुनै व्यक्तिगत कार्यक्रम छैन',
    settingsLunarConvention: 'हिन्दू चन्द्र पात्रो प्रणाली',
    settingsReferenceCity: 'सन्दर्भ शहर (सूर्योदय व पञ्चाङ्ग)',
    settingsWeekStart: 'साताको पहिलो दिन',
    settingsScripts: 'लिपि तथा प्रदर्शन',
    settingsFilters: 'पर्व तथा तिथि फिल्टर',
    settingsTheme: 'रङ रूप (थीम)',
    settingsBackup: 'अफलाइन ब्याकअप तथा पुनर्स्थापना',
    festivalsAndSolarTerms: 'पर्व तथा सौर्य अवधि',
    noFestivalsToday: 'यस मितिमा कुनै पर्व वा सौर्य अवधि छैन।',
    weekdaysShort: ['आइतबार', 'सोमबार', 'मंगलबार', 'बुधबार', 'बिहीबार', 'शुक्रबार', 'शनिबार'],
    weekdaysFull: ['आइतबार', 'सोमबार', 'मंगलबार', 'बुधबार', 'बिहीबार', 'शुक्रबार', 'शनिबार'],
    systemNames: {
      english: { title: 'English', subtitle: 'ग्रेगोरियन पात्रो' },
      nepali: { title: 'नेपाली', subtitle: 'विक्रम संवत् (BS)' },
      indian: { title: 'भारतीय', subtitle: 'शक संवत् व पञ्चाङ्ग' },
      chinese: { title: 'चिनियाँ', subtitle: 'चन्द्र-सौर्य पात्रो (UTC+8)' },
    },
  },
  hi: {
    appName: 'One Calendar',
    navCalendars: 'कैलेंडर',
    navConvert: 'रूपांतरण',
    navEvents: 'कार्यक्रम',
    navSettings: 'सेटिंग्स',
    today: 'आज',
    selected: 'चयनित',
    details: 'विवरण',
    thisMonth: 'इस माह',
    noObservances: 'इस माह कोई प्रमुख पर्व नहीं है।',
    equivalentDates: 'सभी तिथियाँ',
    panchang: 'पञ्चाङ्ग',
    observances: 'पर्व व तिथि',
    events: 'कार्यक्रम',
    add: 'जोड़ें',
    addEvent: 'कार्यक्रम जोड़ें',
    noEvents: 'इस तिथि पर कोई व्यक्तिगत कार्यक्रम नहीं है।',
    projected: 'अनुमानित',
    projectedDesc: 'अनुमानित विक्रम संवत् तिथि (2084–2100 BS)',
    tithi: 'तिथि',
    nakshatra: 'नक्षत्र',
    yoga: 'योग',
    karana: 'करण',
    lunarMonth: 'चन्द्र मास',
    allDay: 'पूरे दिन',
    switchCalendar: 'कैलेंडर चुनें',
    languageLabel: 'भाषा',
    languageSub: 'मेनू, वार व शीर्षक',
    convertTitle: '4-तरफ़ा तिथि रूपांतरण',
    convertSub: 'अंग्रेज़ी, नेपाली वि.सं., भारतीय शक/तिथि और चीनी कैलेंडर के बीच बदलें (1970–2100 BS)।',
    viewInCalendar: 'कैलेंडर में देखें',
    eventsTitle: 'कार्यक्रम व रिमाइंडर',
    eventsSub: 'ऑफ़लाइन कैलेंडर-आधारित कार्यक्रम व सूचनाएँ',
    searchEvents: 'कार्यक्रम खोजें...',
    noEventsYet: 'अभी तक कोई व्यक्तिगत कार्यक्रम नहीं',
    settingsLunarConvention: 'हिन्दू चन्द्र मास पद्धति',
    settingsReferenceCity: 'संदर्भ शहर (सूर्योदय व पञ्चाङ्ग)',
    settingsWeekStart: 'सप्ताह का पहला दिन',
    settingsScripts: 'लिपि और प्रदर्शन',
    settingsFilters: 'पर्व व तिथि फ़िल्टर',
    settingsTheme: 'थीम (दिखावट)',
    settingsBackup: 'ऑफ़लाइन बैकअप व रीस्टोर',
    festivalsAndSolarTerms: 'पर्व व सौर अवधि',
    noFestivalsToday: 'इस तिथि पर कोई पर्व या सौर अवधि नहीं है।',
    weekdaysShort: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
    weekdaysFull: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
    systemNames: {
      english: { title: 'English', subtitle: 'ग्रेगोरियन कैलेंडर' },
      nepali: { title: 'नेपाली', subtitle: 'विक्रम संवत् (BS)' },
      indian: { title: 'भारतीय', subtitle: 'शक संवत् व पञ्चाङ्ग' },
      chinese: { title: 'चीनी', subtitle: 'चन्द्र-सौर कैलेंडर (UTC+8)' },
    },
  },
  zh: {
    appName: 'One Calendar',
    navCalendars: '日历',
    navConvert: '换算',
    navEvents: '日程',
    navSettings: '设置',
    today: '今天',
    selected: '已选',
    details: '详情',
    thisMonth: '本月',
    noObservances: '本月无节气或节日。',
    equivalentDates: '四历对照',
    panchang: '印度历法',
    observances: '节日与节气',
    events: '个人日程',
    add: '添加',
    addEvent: '添加日程',
    noEvents: '当天暂无个人日程。',
    projected: '推算',
    projectedDesc: '推算的尼泊尔历日期（2084–2100 BS）',
    tithi: '太阴日',
    nakshatra: '星宿',
    yoga: '瑜珈',
    karana: '半日',
    lunarMonth: '阴历月',
    allDay: '全天',
    switchCalendar: '切换历法',
    languageLabel: '语言',
    languageSub: '导航、星期与界面标题',
    convertTitle: '四历日期换算',
    convertSub: '在公历、尼泊尔历、印度塞迦历/太阴日与中国农历之间互转（1970–2100 BS）。',
    viewInCalendar: '在日历中查看',
    eventsTitle: '日程与提醒',
    eventsSub: '离线历法锚定日程与本地通知',
    searchEvents: '搜索日程...',
    noEventsYet: '暂无个人日程',
    settingsLunarConvention: '印度阴历月规则',
    settingsReferenceCity: '参考城市（日出与历书）',
    settingsWeekStart: '每周起始日',
    settingsScripts: '文字与显示',
    settingsFilters: '节日与节气筛选',
    settingsTheme: '外观主题',
    settingsBackup: '离线备份与恢复',
    festivalsAndSolarTerms: '节日与二十四节气',
    noFestivalsToday: '当天暂无节日或节气。',
    weekdaysShort: ['日', '一', '二', '三', '四', '五', '六'],
    weekdaysFull: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
    systemNames: {
      english: { title: 'English', subtitle: '公历 (Gregorian)' },
      nepali: { title: '尼泊尔历', subtitle: '维克拉姆历 (BS)' },
      indian: { title: '印度历', subtitle: '塞迦历与历书' },
      chinese: { title: '农历', subtitle: '中国阴阳历 (UTC+8)' },
    },
  },
};

export function getStrings(_lang?: UILanguage): UIStrings {
  return STRINGS.en;
}

export function defaultLanguageForSystem(system: CalendarSystem): UILanguage {
  if (system === 'nepali') return 'ne';
  if (system === 'indian') return 'hi';
  if (system === 'chinese') return 'zh';
  return 'en';
}
