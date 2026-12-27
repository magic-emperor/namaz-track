export interface CuratedVerse {
  key: string;
  arabic: string;
  translation: string;
  reference: string;
  theme: string;
}

export interface CuratedQuote {
  key: string;
  text: string;
  source: string;
  theme: string;
}

export const POPULAR_SURAHS = [
  'Al-Fatihah',
  'Al-Baqarah',
  'Ali Imran',
  'An-Nisa',
  'Al-Kahf',
  'Maryam',
  'Ta-Ha',
  'Ya-Sin',
  'Ar-Rahman',
  'Al-Waqiah',
  'Al-Mulk',
  'Al-Muzzammil',
  'Ad-Duha',
  'Ash-Sharh',
  'Al-Ikhlas',
  'Al-Falaq',
  'An-Nas',
];

export const BEST_QURAN_VERSES: CuratedVerse[] = [
  {
    key: 'v-94-5-6',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    translation: 'For indeed, with hardship comes ease. Indeed, with hardship comes ease.',
    reference: 'Surah Ash-Sharh · 94:5–6',
    theme: 'Hope',
  },
  {
    key: 'v-2-152',
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    translation: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    reference: 'Surah Al-Baqarah · 2:152',
    theme: 'Remembrance',
  },
  {
    key: 'v-13-28',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    translation: 'Unquestionably, by the remembrance of Allah hearts find rest.',
    reference: 'Surah Ar-Ra’d · 13:28',
    theme: 'Peace',
  },
  {
    key: 'v-2-286',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    translation: 'Allah does not burden a soul beyond that it can bear.',
    reference: 'Surah Al-Baqarah · 2:286',
    theme: 'Mercy',
  },
  {
    key: 'v-93-3-5',
    arabic: 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ ۝ وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ',
    translation: 'Your Lord has not forsaken you, nor is He displeased. And soon your Lord will give you, and you will be satisfied.',
    reference: 'Surah Ad-Duha · 93:3–5',
    theme: 'Comfort',
  },
  {
    key: 'v-65-3',
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    translation: 'And whoever relies upon Allah — then He is sufficient for him.',
    reference: 'Surah At-Talaq · 65:3',
    theme: 'Trust',
  },
  {
    key: 'v-39-53',
    arabic: 'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا',
    translation: 'Do not despair of the mercy of Allah. Indeed, Allah forgives all sins.',
    reference: 'Surah Az-Zumar · 39:53',
    theme: 'Forgiveness',
  },
  {
    key: 'v-2-186',
    arabic: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ',
    translation: 'When My servants ask you concerning Me — indeed I am near. I respond to the invocation of the supplicant when he calls upon Me.',
    reference: 'Surah Al-Baqarah · 2:186',
    theme: 'Dua',
  },
  {
    key: 'v-14-7',
    arabic: 'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ',
    translation: 'If you are grateful, I will surely increase you in favor.',
    reference: 'Surah Ibrahim · 14:7',
    theme: 'Gratitude',
  },
  {
    key: 'v-20-25-26',
    arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي',
    translation: 'My Lord, expand for me my chest and ease for me my task.',
    reference: 'Surah Ta-Ha · 20:25–26',
    theme: 'Dua',
  },
];

export const CURATED_QUOTES: CuratedQuote[] = [
  {
    key: 'q-bukhari-consistency',
    text: 'The most beloved of deeds to Allah are those that are most consistent, even if they are small.',
    source: 'Prophet Muhammad ﷺ · Sahih al-Bukhari',
    theme: 'Consistency',
  },
  {
    key: 'q-muslim-ease',
    text: 'When you make a mistake, follow it up with a good deed — never let shame keep you from returning to Allah.',
    source: 'Inspired by Jami’ at-Tirmidhi 1987',
    theme: 'Mercy',
  },
  {
    key: 'q-ibn-qayyim-prayer',
    text: 'Prayer brings sustenance, preserves health, wards off harm, gives light to the heart, and brings cheer to the soul.',
    source: 'Ibn al-Qayyim',
    theme: 'Salah',
  },
  {
    key: 'q-umar-salah',
    text: 'Whoever guards his prayer has guarded his faith; whoever neglects it will neglect everything else.',
    source: 'Umar ibn al-Khattab (RA)',
    theme: 'Salah',
  },
  {
    key: 'q-sadqah-shade',
    text: 'Charity does not decrease wealth; rather, it protects it and brings barakah where you least expect it.',
    source: 'Prophet Muhammad ﷺ · Sahih Muslim',
    theme: 'Sadqah',
  },
  {
    key: 'q-tawakkul',
    text: 'Tie your camel first, then put your trust in Allah.',
    source: 'Prophet Muhammad ﷺ · Jami’ at-Tirmidhi',
    theme: 'Trust',
  },
  {
    key: 'q-hasan-basri',
    text: 'O son of Adam, you are nothing but a number of days; whenever a day passes, a part of you goes with it.',
    source: 'Hasan al-Basri',
    theme: 'Reflection',
  },
  {
    key: 'q-salah-heart',
    text: 'Speak to Allah in sujood about what you cannot explain to anyone else; He understands even your silence.',
    source: 'Daily reminder',
    theme: 'Dua',
  },
  {
    key: 'q-patience',
    text: 'What is written for you will reach you even if it lies beneath two mountains. Rest your heart.',
    source: 'Islamic wisdom',
    theme: 'Peace',
  },
  {
    key: 'q-fajr-light',
    text: 'Give Allah the first quiet moments of your morning, and watch how the rest of the day unfolds with barakah.',
    source: 'Daily reminder',
    theme: 'Fajr',
  },
];

export function getQuoteOfTheDay(isoDay: string): CuratedQuote {
  const parts = isoDay.split('-').map(Number);
  const seed = (parts[0] || 2026) * 372 + (parts[1] || 1) * 31 + (parts[2] || 1);
  return CURATED_QUOTES[seed % CURATED_QUOTES.length];
}

export function getVerseOfTheDay(isoDay: string): CuratedVerse {
  const parts = isoDay.split('-').map(Number);
  const seed = (parts[0] || 2026) * 365 + (parts[1] || 1) * 29 + (parts[2] || 1);
  return BEST_QURAN_VERSES[seed % BEST_QURAN_VERSES.length];
}
