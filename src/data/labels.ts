export interface BilingualLabel {
  en: string;
  native: string;
}

export interface WeekdayLabel {
  index: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  en: string;
  enShort: string;
  enMin: string;
  neEn: string;
  ne: string;
  neShort: string;
}

export const GREGORIAN_MONTHS: readonly { en: string; short: string }[] = [
  { en: 'January', short: 'Jan' },
  { en: 'February', short: 'Feb' },
  { en: 'March', short: 'Mar' },
  { en: 'April', short: 'Apr' },
  { en: 'May', short: 'May' },
  { en: 'June', short: 'Jun' },
  { en: 'July', short: 'Jul' },
  { en: 'August', short: 'Aug' },
  { en: 'September', short: 'Sep' },
  { en: 'October', short: 'Oct' },
  { en: 'November', short: 'Nov' },
  { en: 'December', short: 'Dec' },
];

export const WEEKDAYS: readonly WeekdayLabel[] = [
  { index: 0, en: 'Sunday', enShort: 'Sun', enMin: 'Su', neEn: 'Aaitabar', ne: 'आइतबार', neShort: 'आइत' },
  { index: 1, en: 'Monday', enShort: 'Mon', enMin: 'Mo', neEn: 'Sombar', ne: 'सोमबार', neShort: 'सोम' },
  { index: 2, en: 'Tuesday', enShort: 'Tue', enMin: 'Tu', neEn: 'Mangalbar', ne: 'मंगलबार', neShort: 'मंगल' },
  { index: 3, en: 'Wednesday', enShort: 'Wed', enMin: 'We', neEn: 'Budhabar', ne: 'बुधबार', neShort: 'बुध' },
  { index: 4, en: 'Thursday', enShort: 'Thu', enMin: 'Th', neEn: 'Bihibar', ne: 'बिहीबार', neShort: 'बिही' },
  { index: 5, en: 'Friday', enShort: 'Fri', enMin: 'Fr', neEn: 'Shukrabar', ne: 'शुक्रबार', neShort: 'शुक्र' },
  { index: 6, en: 'Saturday', enShort: 'Sat', enMin: 'Sa', neEn: 'Shanibar', ne: 'शनिबार', neShort: 'शनि' },
];

export const NEPALI_MONTHS: readonly { index: number; en: string; ne: string }[] = [
  { index: 1, en: 'Baisakh', ne: 'वैशाख' },
  { index: 2, en: 'Jestha', ne: 'जेठ' },
  { index: 3, en: 'Ashadh', ne: 'असार' },
  { index: 4, en: 'Shrawan', ne: 'साउन' },
  { index: 5, en: 'Bhadra', ne: 'भदौ' },
  { index: 6, en: 'Ashwin', ne: 'असोज' },
  { index: 7, en: 'Kartik', ne: 'कात्तिक' },
  { index: 8, en: 'Mangsir', ne: 'मंसिर' },
  { index: 9, en: 'Poush', ne: 'पुष' },
  { index: 10, en: 'Magh', ne: 'माघ' },
  { index: 11, en: 'Falgun', ne: 'फागुन' },
  { index: 12, en: 'Chaitra', ne: 'चैत' },
];

export const SAKA_MONTHS: readonly { index: number; en: string; hi: string }[] = [
  { index: 1, en: 'Chaitra', hi: 'चैत्र' },
  { index: 2, en: 'Vaisakha', hi: 'वैशाख' },
  { index: 3, en: 'Jyaistha', hi: 'ज्येष्ठ' },
  { index: 4, en: 'Asadha', hi: 'आषाढ' },
  { index: 5, en: 'Sravana', hi: 'श्रावण' },
  { index: 6, en: 'Bhadra', hi: 'भाद्रपद' },
  { index: 7, en: 'Asvina', hi: 'आश्विन' },
  { index: 8, en: 'Kartika', hi: 'कार्तिक' },
  { index: 9, en: 'Agrahayana', hi: 'अग्रहायण' },
  { index: 10, en: 'Pausa', hi: 'पौष' },
  { index: 11, en: 'Magha', hi: 'माघ' },
  { index: 12, en: 'Phalguna', hi: 'फाल्गुन' },
];

export const HINDU_LUNAR_MONTHS: readonly { index: number; en: string; hi: string }[] = [
  { index: 1, en: 'Chaitra', hi: 'चैत्र' },
  { index: 2, en: 'Vaishakha', hi: 'वैशाख' },
  { index: 3, en: 'Jyeshtha', hi: 'ज्येष्ठ' },
  { index: 4, en: 'Ashadha', hi: 'आषाढ' },
  { index: 5, en: 'Shravana', hi: 'श्रावण' },
  { index: 6, en: 'Bhadrapada', hi: 'भाद्रपद' },
  { index: 7, en: 'Ashwin', hi: 'आश्विन' },
  { index: 8, en: 'Kartika', hi: 'कार्तिक' },
  { index: 9, en: 'Margashirsha', hi: 'मार्गशीर्ष' },
  { index: 10, en: 'Pausha', hi: 'पौष' },
  { index: 11, en: 'Magha', hi: 'माघ' },
  { index: 12, en: 'Phalguna', hi: 'फाल्गुन' },
];

export const PAKSHA_LABELS = {
  Shukla: { id: 'Shukla' as const, en: 'Shukla Paksha', shortEn: 'Shukla', hi: 'शुक्ल पक्ष', shortHi: 'शुक्ल' },
  Krishna: { id: 'Krishna' as const, en: 'Krishna Paksha', shortEn: 'Krishna', hi: 'कृष्ण पक्ष', shortHi: 'कृष्ण' },
};

export const ADHIK_MAAS_LABEL = { en: 'Adhik', hi: 'अधिक' };
export const KSHAYA_MAAS_LABEL = { en: 'Kshaya', hi: 'क्षय' };

export const TITHI_NAMES_15: readonly { tithiInPaksha: number; en: string; hi: string }[] = [
  { tithiInPaksha: 1, en: 'Pratipada', hi: 'प्रतिपदा' },
  { tithiInPaksha: 2, en: 'Dwitiya', hi: 'द्वितीया' },
  { tithiInPaksha: 3, en: 'Tritiya', hi: 'तृतीया' },
  { tithiInPaksha: 4, en: 'Chaturthi', hi: 'चतुर्थी' },
  { tithiInPaksha: 5, en: 'Panchami', hi: 'पञ्चमी' },
  { tithiInPaksha: 6, en: 'Shashthi', hi: 'षष्ठी' },
  { tithiInPaksha: 7, en: 'Saptami', hi: 'सप्तमी' },
  { tithiInPaksha: 8, en: 'Ashtami', hi: 'अष्टमी' },
  { tithiInPaksha: 9, en: 'Navami', hi: 'नवमी' },
  { tithiInPaksha: 10, en: 'Dashami', hi: 'दशमी' },
  { tithiInPaksha: 11, en: 'Ekadashi', hi: 'एकादशी' },
  { tithiInPaksha: 12, en: 'Dwadashi', hi: 'द्वादशी' },
  { tithiInPaksha: 13, en: 'Trayodashi', hi: 'त्रयोदशी' },
  { tithiInPaksha: 14, en: 'Chaturdashi', hi: 'चतुर्दशी' },
  { tithiInPaksha: 15, en: 'Purnima', hi: 'पूर्णिमा' },
];

export const TITHIS_30: readonly {
  index: number;
  paksha: 'Shukla' | 'Krishna';
  tithiInPaksha: number;
  en: string;
  hi: string;
}[] = Array.from({ length: 30 }, (_, i) => {
  const index = i + 1;
  const paksha = index <= 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = ((index - 1) % 15) + 1;
  if (index === 30) {
    return { index, paksha, tithiInPaksha, en: 'Amavasya', hi: 'अमावस्या' };
  }
  const base = TITHI_NAMES_15[tithiInPaksha - 1];
  return { index, paksha, tithiInPaksha, en: base.en, hi: base.hi };
});

export function getTithiLabel(index1to30: number): { en: string; hi: string } {
  const entry = TITHIS_30[index1to30 - 1];
  return entry ? { en: entry.en, hi: entry.hi } : { en: 'Pratipada', hi: 'प्रतिपदा' };
}

export const NAKSHATRAS_27: readonly { index: number; en: string; hi: string }[] = [
  { index: 1, en: 'Ashwini', hi: 'अश्विनी' },
  { index: 2, en: 'Bharani', hi: 'भरणी' },
  { index: 3, en: 'Krittika', hi: 'कृत्तिका' },
  { index: 4, en: 'Rohini', hi: 'रोहिणी' },
  { index: 5, en: 'Mrigashirsha', hi: 'मृगशिरा' },
  { index: 6, en: 'Ardra', hi: 'आर्द्रा' },
  { index: 7, en: 'Punarvasu', hi: 'पुनर्वसु' },
  { index: 8, en: 'Pushya', hi: 'पुष्य' },
  { index: 9, en: 'Ashlesha', hi: 'आश्लेषा' },
  { index: 10, en: 'Magha', hi: 'मघा' },
  { index: 11, en: 'Purva Phalguni', hi: 'पूर्व फाल्गुनी' },
  { index: 12, en: 'Uttara Phalguni', hi: 'उत्तर फाल्गुनी' },
  { index: 13, en: 'Hasta', hi: 'हस्त' },
  { index: 14, en: 'Chitra', hi: 'चित्रा' },
  { index: 15, en: 'Swati', hi: 'स्वाति' },
  { index: 16, en: 'Vishakha', hi: 'विशाखा' },
  { index: 17, en: 'Anuradha', hi: 'अनुराधा' },
  { index: 18, en: 'Jyeshtha', hi: 'ज्येष्ठा' },
  { index: 19, en: 'Mula', hi: 'मूल' },
  { index: 20, en: 'Purva Ashadha', hi: 'पूर्वाषाढा' },
  { index: 21, en: 'Uttara Ashadha', hi: 'उत्तराषाढा' },
  { index: 22, en: 'Shravana', hi: 'श्रवण' },
  { index: 23, en: 'Dhanishta', hi: 'धनिष्ठा' },
  { index: 24, en: 'Shatabhisha', hi: 'शतभिषा' },
  { index: 25, en: 'Purva Bhadrapada', hi: 'पूर्वभाद्रपदा' },
  { index: 26, en: 'Uttara Bhadrapada', hi: 'उत्तरभाद्रपदा' },
  { index: 27, en: 'Revati', hi: 'रेवती' },
];

export const YOGAS_27: readonly { index: number; en: string; hi: string }[] = [
  { index: 1, en: 'Vishkumbha', hi: 'विष्कुम्भ' },
  { index: 2, en: 'Priti', hi: 'प्रीति' },
  { index: 3, en: 'Ayushman', hi: 'आयुष्मान्' },
  { index: 4, en: 'Saubhagya', hi: 'सौभाग्य' },
  { index: 5, en: 'Shobhana', hi: 'शोभन' },
  { index: 6, en: 'Atiganda', hi: 'अतिगण्ड' },
  { index: 7, en: 'Sukarma', hi: 'सुकर्मा' },
  { index: 8, en: 'Dhriti', hi: 'धृति' },
  { index: 9, en: 'Shula', hi: 'शूल' },
  { index: 10, en: 'Ganda', hi: 'गण्ड' },
  { index: 11, en: 'Vriddhi', hi: 'वृद्धि' },
  { index: 12, en: 'Dhruva', hi: 'ध्रुव' },
  { index: 13, en: 'Vyaghata', hi: 'व्याघात' },
  { index: 14, en: 'Harshana', hi: 'हर्षण' },
  { index: 15, en: 'Vajra', hi: 'वज्र' },
  { index: 16, en: 'Siddhi', hi: 'सिद्धि' },
  { index: 17, en: 'Vyatipata', hi: 'व्यतीपात' },
  { index: 18, en: 'Variyan', hi: 'वरीयान्' },
  { index: 19, en: 'Parigha', hi: 'परिघ' },
  { index: 20, en: 'Shiva', hi: 'शिव' },
  { index: 21, en: 'Siddha', hi: 'सिद्ध' },
  { index: 22, en: 'Sadhya', hi: 'साध्य' },
  { index: 23, en: 'Shubha', hi: 'शुभ' },
  { index: 24, en: 'Shukla', hi: 'शुक्ल' },
  { index: 25, en: 'Brahma', hi: 'ब्रह्म' },
  { index: 26, en: 'Indra', hi: 'इन्द्र' },
  { index: 27, en: 'Vaidhriti', hi: 'वैधृति' },
];

export const KARANA_MOVABLE: readonly { en: string; hi: string }[] = [
  { en: 'Bava', hi: 'बव' },
  { en: 'Balava', hi: 'बालव' },
  { en: 'Kaulava', hi: 'कौलव' },
  { en: 'Taitila', hi: 'तैतिल' },
  { en: 'Gara', hi: 'गर' },
  { en: 'Vanija', hi: 'वणिज' },
  { en: 'Vishti', hi: 'विष्टि' },
];

export const KARANA_FIXED = {
  kimstughna: { en: 'Kimstughna', hi: 'किंस्तुघ्न' },
  shakuni: { en: 'Shakuni', hi: 'शकुनि' },
  chatushpada: { en: 'Chatushpada', hi: 'चतुष्पद' },
  nagava: { en: 'Nagava', hi: 'नाग' },
} as const;

export function getKaranaLabel(index1to60: number): { en: string; hi: string } {
  if (index1to60 <= 1) return KARANA_FIXED.kimstughna;
  if (index1to60 === 58) return KARANA_FIXED.shakuni;
  if (index1to60 === 59) return KARANA_FIXED.chatushpada;
  if (index1to60 >= 60) return KARANA_FIXED.nagava;
  return KARANA_MOVABLE[(index1to60 - 2) % 7];
}

export const CHINESE_MONTHS: readonly {
  index: number;
  en: string;
  pinyin: string;
  hanzi: string;
}[] = [
  { index: 1, en: 'Month 1', pinyin: 'Zhēngyuè', hanzi: '正月' },
  { index: 2, en: 'Month 2', pinyin: 'Èryuè', hanzi: '二月' },
  { index: 3, en: 'Month 3', pinyin: 'Sānyuè', hanzi: '三月' },
  { index: 4, en: 'Month 4', pinyin: 'Sìyuè', hanzi: '四月' },
  { index: 5, en: 'Month 5', pinyin: 'Wǔyuè', hanzi: '五月' },
  { index: 6, en: 'Month 6', pinyin: 'Liùyuè', hanzi: '六月' },
  { index: 7, en: 'Month 7', pinyin: 'Qīyuè', hanzi: '七月' },
  { index: 8, en: 'Month 8', pinyin: 'Bāyuè', hanzi: '八月' },
  { index: 9, en: 'Month 9', pinyin: 'Jiǔyuè', hanzi: '九月' },
  { index: 10, en: 'Month 10', pinyin: 'Shíyuè', hanzi: '十月' },
  { index: 11, en: 'Month 11', pinyin: 'Dōngyuè', hanzi: '冬月' },
  { index: 12, en: 'Month 12', pinyin: 'Làyuè', hanzi: '腊月' },
];

export const CHINESE_LEAP_PREFIX = {
  en: 'Leap ',
  pinyin: 'Rùn ',
  hanzi: '闰',
} as const;

export const CHINESE_DAYS: readonly {
  day: number;
  en: string;
  pinyin: string;
  hanzi: string;
}[] = [
  { day: 1, en: 'Day 1', pinyin: 'Chūyī', hanzi: '初一' },
  { day: 2, en: 'Day 2', pinyin: 'Chūèr', hanzi: '初二' },
  { day: 3, en: 'Day 3', pinyin: 'Chūsān', hanzi: '初三' },
  { day: 4, en: 'Day 4', pinyin: 'Chūsì', hanzi: '初四' },
  { day: 5, en: 'Day 5', pinyin: 'Chūwǔ', hanzi: '初五' },
  { day: 6, en: 'Day 6', pinyin: 'Chūliù', hanzi: '初六' },
  { day: 7, en: 'Day 7', pinyin: 'Chūqī', hanzi: '初七' },
  { day: 8, en: 'Day 8', pinyin: 'Chūbā', hanzi: '初八' },
  { day: 9, en: 'Day 9', pinyin: 'Chūjiǔ', hanzi: '初九' },
  { day: 10, en: 'Day 10', pinyin: 'Chūshí', hanzi: '初十' },
  { day: 11, en: 'Day 11', pinyin: 'Shíyī', hanzi: '十一' },
  { day: 12, en: 'Day 12', pinyin: 'Shíèr', hanzi: '十二' },
  { day: 13, en: 'Day 13', pinyin: 'Shísān', hanzi: '十三' },
  { day: 14, en: 'Day 14', pinyin: 'Shísì', hanzi: '十四' },
  { day: 15, en: 'Day 15', pinyin: 'Shíwǔ', hanzi: '十五' },
  { day: 16, en: 'Day 16', pinyin: 'Shíliù', hanzi: '十六' },
  { day: 17, en: 'Day 17', pinyin: 'Shíqī', hanzi: '十七' },
  { day: 18, en: 'Day 18', pinyin: 'Shíbā', hanzi: '十八' },
  { day: 19, en: 'Day 19', pinyin: 'Shíjiǔ', hanzi: '十九' },
  { day: 20, en: 'Day 20', pinyin: 'Èrshí', hanzi: '二十' },
  { day: 21, en: 'Day 21', pinyin: 'Niànyī', hanzi: '廿一' },
  { day: 22, en: 'Day 22', pinyin: 'Niànèr', hanzi: '廿二' },
  { day: 23, en: 'Day 23', pinyin: 'Niànsān', hanzi: '廿三' },
  { day: 24, en: 'Day 24', pinyin: 'Niànsì', hanzi: '廿四' },
  { day: 25, en: 'Day 25', pinyin: 'Niànwǔ', hanzi: '廿五' },
  { day: 26, en: 'Day 26', pinyin: 'Niànliù', hanzi: '廿六' },
  { day: 27, en: 'Day 27', pinyin: 'Niànqī', hanzi: '廿七' },
  { day: 28, en: 'Day 28', pinyin: 'Niànbā', hanzi: '廿八' },
  { day: 29, en: 'Day 29', pinyin: 'Niànjiǔ', hanzi: '廿九' },
  { day: 30, en: 'Day 30', pinyin: 'Sānshí', hanzi: '三十' },
];

export const HEAVENLY_STEMS: readonly {
  index: number;
  hanzi: string;
  pinyin: string;
  elementEn: string;
}[] = [
  { index: 0, hanzi: '甲', pinyin: 'Jiǎ', elementEn: 'Wood' },
  { index: 1, hanzi: '乙', pinyin: 'Yǐ', elementEn: 'Wood' },
  { index: 2, hanzi: '丙', pinyin: 'Bǐng', elementEn: 'Fire' },
  { index: 3, hanzi: '丁', pinyin: 'Dīng', elementEn: 'Fire' },
  { index: 4, hanzi: '戊', pinyin: 'Wù', elementEn: 'Earth' },
  { index: 5, hanzi: '己', pinyin: 'Jǐ', elementEn: 'Earth' },
  { index: 6, hanzi: '庚', pinyin: 'Gēng', elementEn: 'Metal' },
  { index: 7, hanzi: '辛', pinyin: 'Xīn', elementEn: 'Metal' },
  { index: 8, hanzi: '壬', pinyin: 'Rén', elementEn: 'Water' },
  { index: 9, hanzi: '癸', pinyin: 'Guǐ', elementEn: 'Water' },
];

export const EARTHLY_BRANCHES: readonly {
  index: number;
  hanzi: string;
  pinyin: string;
  zodiacEn: string;
}[] = [
  { index: 0, hanzi: '子', pinyin: 'Zǐ', zodiacEn: 'Rat' },
  { index: 1, hanzi: '丑', pinyin: 'Chǒu', zodiacEn: 'Ox' },
  { index: 2, hanzi: '寅', pinyin: 'Yín', zodiacEn: 'Tiger' },
  { index: 3, hanzi: '卯', pinyin: 'Mǎo', zodiacEn: 'Rabbit' },
  { index: 4, hanzi: '辰', pinyin: 'Chén', zodiacEn: 'Dragon' },
  { index: 5, hanzi: '巳', pinyin: 'Sì', zodiacEn: 'Snake' },
  { index: 6, hanzi: '午', pinyin: 'Wǔ', zodiacEn: 'Horse' },
  { index: 7, hanzi: '未', pinyin: 'Wèi', zodiacEn: 'Goat' },
  { index: 8, hanzi: '申', pinyin: 'Shēn', zodiacEn: 'Monkey' },
  { index: 9, hanzi: '酉', pinyin: 'Yǒu', zodiacEn: 'Rooster' },
  { index: 10, hanzi: '戌', pinyin: 'Xū', zodiacEn: 'Dog' },
  { index: 11, hanzi: '亥', pinyin: 'Hài', zodiacEn: 'Pig' },
];

export const GANZHI_60: readonly {
  index: number;
  hanzi: string;
  pinyin: string;
}[] = Array.from({ length: 60 }, (_, i) => {
  const stem = HEAVENLY_STEMS[i % 10];
  const branch = EARTHLY_BRANCHES[i % 12];
  return {
    index: i,
    hanzi: `${stem.hanzi}${branch.hanzi}`,
    pinyin: `${stem.pinyin}${branch.pinyin.toLowerCase()}`,
  };
});

export function ganZhiToPinyin(ganZhiHanzi: string): string {
  const found = GANZHI_60.find((item) => item.hanzi === ganZhiHanzi);
  if (found) return found.pinyin;
  if (ganZhiHanzi.length >= 2) {
    const stem = HEAVENLY_STEMS.find((s) => s.hanzi === ganZhiHanzi[0]);
    const branch = EARTHLY_BRANCHES.find((b) => b.hanzi === ganZhiHanzi[1]);
    if (stem && branch) {
      return `${stem.pinyin}${branch.pinyin.toLowerCase()}`;
    }
  }
  return ganZhiHanzi;
}

export const CHINESE_ZODIAC: readonly {
  index: number;
  en: string;
  pinyin: string;
  hanzi: string;
}[] = [
  { index: 0, en: 'Rat', pinyin: 'Shǔ', hanzi: '鼠' },
  { index: 1, en: 'Ox', pinyin: 'Niú', hanzi: '牛' },
  { index: 2, en: 'Tiger', pinyin: 'Hǔ', hanzi: '虎' },
  { index: 3, en: 'Rabbit', pinyin: 'Tù', hanzi: '兔' },
  { index: 4, en: 'Dragon', pinyin: 'Lóng', hanzi: '龙' },
  { index: 5, en: 'Snake', pinyin: 'Shé', hanzi: '蛇' },
  { index: 6, en: 'Horse', pinyin: 'Mǎ', hanzi: '马' },
  { index: 7, en: 'Goat', pinyin: 'Yáng', hanzi: '羊' },
  { index: 8, en: 'Monkey', pinyin: 'Hóu', hanzi: '猴' },
  { index: 9, en: 'Rooster', pinyin: 'Jī', hanzi: '鸡' },
  { index: 10, en: 'Dog', pinyin: 'Gǒu', hanzi: '狗' },
  { index: 11, en: 'Pig', pinyin: 'Zhū', hanzi: '猪' },
];

export const ZODIAC_TRAD_TO_SIMP: Record<string, string> = {
  龍: '龙',
  馬: '马',
  猴: '猴',
  雞: '鸡',
  豬: '猪',
};

export function lookupZodiacByHanzi(hanzi: string): {
  en: string;
  pinyin: string;
  hanzi: string;
} {
  const normalized = ZODIAC_TRAD_TO_SIMP[hanzi] ?? hanzi;
  return (
    CHINESE_ZODIAC.find((z) => z.hanzi === normalized) ?? {
      en: hanzi,
      pinyin: hanzi,
      hanzi: normalized,
    }
  );
}

export interface SolarTermLabel {
  index: number;
  en: string;
  pinyin: string;
  hanzi: string;
}

export const SOLAR_TERMS_24: readonly SolarTermLabel[] = [
  { index: 0, en: 'Start of Spring', pinyin: 'Lìchūn', hanzi: '立春' },
  { index: 1, en: 'Rain Water', pinyin: 'Yǔshuǐ', hanzi: '雨水' },
  { index: 2, en: 'Awakening of Insects', pinyin: 'Jīngzhé', hanzi: '惊蛰' },
  { index: 3, en: 'Spring Equinox', pinyin: 'Chūnfēn', hanzi: '春分' },
  { index: 4, en: 'Pure Brightness', pinyin: 'Qīngmíng', hanzi: '清明' },
  { index: 5, en: 'Grain Rain', pinyin: 'Gǔyǔ', hanzi: '谷雨' },
  { index: 6, en: 'Start of Summer', pinyin: 'Lìxià', hanzi: '立夏' },
  { index: 7, en: 'Grain Buds', pinyin: 'Xiǎomǎn', hanzi: '小满' },
  { index: 8, en: 'Grain in Ear', pinyin: 'Mángzhòng', hanzi: '芒种' },
  { index: 9, en: 'Summer Solstice', pinyin: 'Xiàzhì', hanzi: '夏至' },
  { index: 10, en: 'Minor Heat', pinyin: 'Xiǎoshǔ', hanzi: '小暑' },
  { index: 11, en: 'Major Heat', pinyin: 'Dàshǔ', hanzi: '大暑' },
  { index: 12, en: 'Start of Autumn', pinyin: 'Lìqiū', hanzi: '立秋' },
  { index: 13, en: 'End of Heat', pinyin: 'Chǔshǔ', hanzi: '处暑' },
  { index: 14, en: 'White Dew', pinyin: 'Báilù', hanzi: '白露' },
  { index: 15, en: 'Autumn Equinox', pinyin: 'Qiūfēn', hanzi: '秋分' },
  { index: 16, en: 'Cold Dew', pinyin: 'Hánlù', hanzi: '寒露' },
  { index: 17, en: "Frost's Descent", pinyin: 'Shuāngjiàng', hanzi: '霜降' },
  { index: 18, en: 'Start of Winter', pinyin: 'Lìdōng', hanzi: '立冬' },
  { index: 19, en: 'Minor Snow', pinyin: 'Xiǎoxuě', hanzi: '小雪' },
  { index: 20, en: 'Major Snow', pinyin: 'Dàxuě', hanzi: '大雪' },
  { index: 21, en: 'Winter Solstice', pinyin: 'Dōngzhì', hanzi: '冬至' },
  { index: 22, en: 'Minor Cold', pinyin: 'Xiǎohán', hanzi: '小寒' },
  { index: 23, en: 'Major Cold', pinyin: 'Dàhán', hanzi: '大寒' },
];

export const SOLAR_TERM_ALIAS_TO_INDEX: Record<string, number> = {
  立春: 0,
  雨水: 1,
  惊蛰: 2,
  驚蟄: 2,
  春分: 3,
  清明: 4,
  谷雨: 5,
  穀雨: 5,
  立夏: 6,
  小满: 7,
  小滿: 7,
  芒种: 8,
  芒種: 8,
  夏至: 9,
  小暑: 10,
  大暑: 11,
  立秋: 12,
  处暑: 13,
  處暑: 13,
  白露: 14,
  秋分: 15,
  寒露: 16,
  霜降: 17,
  立冬: 18,
  小雪: 19,
  大雪: 20,
  冬至: 21,
  小寒: 22,
  大寒: 23,
};

export function lookupSolarTerm(rawName: string): SolarTermLabel | undefined {
  const idx = SOLAR_TERM_ALIAS_TO_INDEX[rawName];
  if (idx !== undefined) {
    return SOLAR_TERMS_24[idx];
  }
  return SOLAR_TERMS_24.find(
    (t) => t.hanzi === rawName || t.pinyin === rawName || t.en === rawName
  );
}
