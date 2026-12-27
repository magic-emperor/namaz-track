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
  {
    key: 'v-3-139',
    arabic: 'وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ',
    translation: 'Do not weaken and do not grieve, and you will be superior if you are believers.',
    reference: 'Surah Ali Imran · 3:139',
    theme: 'Strength',
  },
  {
    key: 'v-29-69',
    arabic: 'وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا',
    translation: 'And those who strive for Us — We will surely guide them to Our ways.',
    reference: 'Surah Al-Ankabut · 29:69',
    theme: 'Guidance',
  },
  {
    key: 'v-50-16',
    arabic: 'وَنَحْنُ أَقْرَبُ إِلَيْهِ مِنْ حَبْلِ الْوَرِيدِ',
    translation: 'And We are closer to him than his jugular vein.',
    reference: 'Surah Qaf · 50:16',
    theme: 'Closeness',
  },
  {
    key: 'v-2-153',
    arabic: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    translation: 'O you who believe, seek help through patience and prayer. Indeed, Allah is with the patient.',
    reference: 'Surah Al-Baqarah · 2:153',
    theme: 'Salah',
  },
  {
    key: 'v-2-45',
    arabic: 'وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ وَإِنَّهَا لَكَبِيرَةٌ إِلَّا عَلَى الْخَاشِعِينَ',
    translation: 'Seek help through patience and prayer, and indeed it is difficult except for the humbly submissive.',
    reference: 'Surah Al-Baqarah · 2:45',
    theme: 'Salah',
  },
  {
    key: 'v-16-97',
    arabic: 'مَنْ عَمِلَ صَالِحًا مِّن ذَكَرٍ أَوْ أُنثَىٰ وَهُوَ مُؤْمِنٌ فَلَنُحْيِيَنَّهُ حَيَاةً طَيِّبَةً',
    translation: 'Whoever does righteousness, whether male or female, while a believer — We will surely cause them to live a good life.',
    reference: 'Surah An-Nahl · 16:97',
    theme: 'Peace',
  },
  {
    key: 'v-25-74',
    arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ',
    translation: 'Our Lord, grant us from among our spouses and offspring comfort to our eyes.',
    reference: 'Surah Al-Furqan · 25:74',
    theme: 'Dua',
  },
  {
    key: 'v-3-8',
    arabic: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً',
    translation: 'Our Lord, let not our hearts deviate after You have guided us and grant us from Yourself mercy.',
    reference: 'Surah Ali Imran · 3:8',
    theme: 'Guidance',
  },
  {
    key: 'v-40-60',
    arabic: 'وَقَالَ رَبُّكُمُ ادْعُونِي أَسْتَجِبْ لَكُمْ',
    translation: 'And your Lord says, “Call upon Me; I will respond to you.”',
    reference: 'Surah Ghafir · 40:60',
    theme: 'Dua',
  },
  {
    key: 'v-17-79',
    arabic: 'وَمِنَ اللَّيْلِ فَتَهَجَّدْ بِهِ نَافِلَةً لَّكَ عَسَىٰ أَن يَبْعَثَكَ رَبُّكَ مَقَامًا مَّحْمُودًا',
    translation: 'And from part of the night, pray with it as additional worship; it is expected that your Lord will resurrect you to a praised station.',
    reference: 'Surah Al-Isra · 17:79',
    theme: 'Tahajjud',
  },
  {
    key: 'v-2-274',
    arabic: 'الَّذِينَ يُنفِقُونَ أَمْوَالَهُم بِاللَّيْلِ وَالنَّهَارِ سِرًّا وَعَلَانِيَةً فَلَهُمْ أَجْرُهُمْ عِندَ رَبِّهِمْ',
    translation: 'Those who spend their wealth by night and by day, secretly and publicly — they will have their reward with their Lord.',
    reference: 'Surah Al-Baqarah · 2:274',
    theme: 'Sadqah',
  },
  {
    key: 'v-28-24',
    arabic: 'رَبِّ إِنِّي لِمَا أَنزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ',
    translation: 'My Lord, indeed I am, for whatever good You would send down to me, in need.',
    reference: 'Surah Al-Qasas · 28:24',
    theme: 'Dua',
  },
  {
    key: 'v-21-87',
    arabic: 'لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ',
    translation: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.',
    reference: 'Surah Al-Anbiya · 21:87',
    theme: 'Forgiveness',
  },
  {
    key: 'v-11-88',
    arabic: 'وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ ۚ عَلَيْهِ تَوَكَّلْتُ وَإِلَيْهِ أُنِيبُ',
    translation: 'And my success is not but through Allah. Upon Him I have relied, and to Him I return.',
    reference: 'Surah Hud · 11:88',
    theme: 'Trust',
  },
  {
    key: 'v-67-2',
    arabic: 'الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا',
    translation: 'He who created death and life to test you as to which of you is best in deed.',
    reference: 'Surah Al-Mulk · 67:2',
    theme: 'Purpose',
  },
  {
    key: 'v-99-7',
    arabic: 'فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ',
    translation: 'So whoever does an atom’s weight of good will see it.',
    reference: 'Surah Az-Zalzalah · 99:7',
    theme: 'Consistency',
  },
  {
    key: 'v-7-156',
    arabic: 'وَرَحْمَتِي وَسِعَتْ كُلَّ شَيْءٍ',
    translation: 'And My mercy encompasses all things.',
    reference: 'Surah Al-A’raf · 7:156',
    theme: 'Mercy',
  },
  {
    key: 'v-24-35',
    arabic: 'اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ',
    translation: 'Allah is the Light of the heavens and the earth.',
    reference: 'Surah An-Nur · 24:35',
    theme: 'Light',
  },
  {
    key: 'v-3-173',
    arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
    translation: 'Sufficient for us is Allah, and He is the best Disposer of affairs.',
    reference: 'Surah Ali Imran · 3:173',
    theme: 'Trust',
  },
  {
    key: 'v-55-13',
    arabic: 'فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ',
    translation: 'So which of the favors of your Lord would you deny?',
    reference: 'Surah Ar-Rahman · 55:13',
    theme: 'Gratitude',
  },
];

const HEARTWARMING_KEYS = new Set([
  'v-94-5-6',
  'v-2-152',
  'v-13-28',
  'v-93-3-5',
  'v-65-3',
  'v-39-53',
  'v-2-186',
  'v-14-7',
  'v-50-16',
  'v-16-97',
  'v-40-60',
  'v-99-7',
  'v-7-156',
  'v-24-35',
  'v-3-173',
  'v-55-13',
]);

export function getRandomHeartwarmingVerse(excludeKey?: string): CuratedVerse {
  const pool = BEST_QURAN_VERSES.filter((v) => HEARTWARMING_KEYS.has(v.key));
  const candidates = excludeKey && pool.length > 1 ? pool.filter((v) => v.key !== excludeKey) : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? BEST_QURAN_VERSES[0];
}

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
  {
    key: 'q-quran-companion',
    text: 'The Quran is a letter from your Lord. Even five calm ayahs a day softens a tired heart.',
    source: 'Daily reminder',
    theme: 'Quran',
  },
  {
    key: 'q-tahajjud-arrow',
    text: 'The dua made in Tahajjud is like an arrow that does not miss its mark.',
    source: 'Imam ash-Shafi’i',
    theme: 'Tahajjud',
  },
  {
    key: 'q-ibn-qayyim-hearts',
    text: 'In the heart there is a loneliness that nothing can remove except being close to Allah.',
    source: 'Ibn al-Qayyim',
    theme: 'Closeness',
  },
  {
    key: 'q-smile-charity',
    text: 'Your smile in the face of your brother is charity.',
    source: 'Prophet Muhammad ﷺ · Jami’ at-Tirmidhi',
    theme: 'Kindness',
  },
  {
    key: 'q-good-word',
    text: 'A kind word is a form of charity.',
    source: 'Prophet Muhammad ﷺ · Sahih al-Bukhari',
    theme: 'Kindness',
  },
  {
    key: 'q-make-ease',
    text: 'Make things easy and do not make them difficult; give glad tidings and do not drive people away.',
    source: 'Prophet Muhammad ﷺ · Sahih al-Bukhari',
    theme: 'Mercy',
  },
  {
    key: 'q-istighfar',
    text: 'Whoever keeps up seeking forgiveness, Allah will make a way out of every hardship and provide from where they never expected.',
    source: 'Inspired by Sunan Abi Dawud',
    theme: 'Forgiveness',
  },
  {
    key: 'q-small-steps',
    text: 'Do not belittle any good deed, even meeting your companion with a cheerful face.',
    source: 'Prophet Muhammad ﷺ · Sahih Muslim',
    theme: 'Consistency',
  },
  {
    key: 'q-sujood-closest',
    text: 'The closest a servant is to his Lord is while he is in prostration (sujood), so increase your dua then.',
    source: 'Prophet Muhammad ﷺ · Sahih Muslim',
    theme: 'Salah',
  },
  {
    key: 'q-night-mercy',
    text: 'Our Lord descends every night during the last third of the night and asks: Who is calling upon Me that I may answer?',
    source: 'Prophet Muhammad ﷺ · Sahih al-Bukhari',
    theme: 'Tahajjud',
  },
  {
    key: 'q-gratitude-calm',
    text: 'Count your blessings before you count your worries, and notice how fast your heart grows quiet.',
    source: 'Daily reminder',
    theme: 'Gratitude',
  },
  {
    key: 'q-allah-timing',
    text: 'Sometimes a delay from Allah is protection you cannot see yet. Keep walking forward with good expectations.',
    source: 'Daily reminder',
    theme: 'Trust',
  },
  {
    key: 'q-gentle-return',
    text: 'Every missed prayer is not a door closing — the very next Adhan is Allah inviting you back again.',
    source: 'Daily reminder',
    theme: 'Hope',
  },
  {
    key: 'q-ali-patience',
    text: 'Patience is of two kinds: patience over what pains you, and patience against what you covet.',
    source: 'Ali ibn Abi Talib (RA)',
    theme: 'Patience',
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

export function getRandomCombinedQuote(excludeKey?: string): {
  key: string;
  arabic?: string;
  text: string;
  source: string;
  theme: string;
  kind: 'quote' | 'verse';
} {
  const pool = [
    ...BEST_QURAN_VERSES.map((v) => ({
      key: v.key,
      arabic: v.arabic,
      text: v.translation,
      source: v.reference,
      theme: v.theme,
      kind: 'verse' as const,
    })),
    ...CURATED_QUOTES.map((q) => ({
      key: q.key,
      text: q.text,
      source: q.source,
      theme: q.theme,
      kind: 'quote' as const,
    })),
  ];
  const filtered = excludeKey ? pool.filter((p) => p.key !== excludeKey) : pool;
  return filtered[Math.floor(Math.random() * filtered.length)] ?? pool[0];
}
