export interface NaflPrayerInfo {
  id:
    | 'tahajjud'
    | 'istikharah'
    | 'ishraq'
    | 'duha'
    | 'awwabin'
    | 'hajah'
    | 'tawbah';
  name: string;
  arabic: string;
  when: string;
  virtue: string;
  isPrimary?: boolean;
}

/**
 * Authentic names & brief heart-easing explanations for voluntary prayers.
 * Note: For Tahajjud, Ishraq, Duha (Chasht), Istikharah, and Salat at-Tawbah,
 * specific merits come from authentic collections (Bukhari, Muslim, Tirmidhi, Abu Dawud, Nasa'i).
 * For general voluntary prayers between Maghrib & Isha (commonly called Awwabin) and
 * turning to Allah in need (commonly called Salat al-Hajah), we describe the general
 * established practice honestly without attributing unverified specific formulas.
 */
export const NAFL_PRAYERS: NaflPrayerInfo[] = [
  {
    id: 'tahajjud',
    name: 'Tahajjud',
    arabic: 'تَهَجُّد',
    when: 'Last third of the night',
    virtue:
      'The best voluntary prayer after Fard — a quiet hour when Allah draws near and answers heartfelt Duas.',
    isPrimary: true,
  },
  {
    id: 'istikharah',
    name: 'Salat al-Istikharah',
    arabic: 'اِسْتِخَارَة',
    when: 'Any decision in life',
    virtue:
      'Entrust your choices to Allah’s wisdom so He brings ease in what is best for your heart and akhirah.',
  },
  {
    id: 'ishraq',
    name: 'Salat al-Ishraq',
    arabic: 'إِشْرَاق',
    when: '~15 min after sunrise',
    virtue:
      'Praying 2 rak’ahs after sitting in remembrance from Fajr until sunrise carries the reward of a complete Hajj and Umrah.',
  },
  {
    id: 'duha',
    name: 'Salat ad-Duha (Chasht)',
    arabic: 'ضُحَى',
    when: 'Forenoon before Dhuhr',
    virtue:
      'Just 2 rak’ahs fulfill the daily charity of gratitude owed by every joint in your body.',
  },
  {
    id: 'awwabin',
    name: 'Voluntary Prayer (Awwabin)',
    arabic: 'أَوَّابِين',
    when: 'Between Maghrib & Isha',
    virtue:
      'A gentle pause between evening and night to remember Allah and soften the heart.',
  },
  {
    id: 'hajah',
    name: 'Prayer of Need (Hajah)',
    arabic: 'حَاجَة',
    when: 'Whenever facing hardship',
    virtue:
      'Make wudu, pray 2 sincere voluntary rak’ahs, and pour your heart out directly to Allah with hope.',
  },
  {
    id: 'tawbah',
    name: 'Salat at-Tawbah',
    arabic: 'تَوْبَة',
    when: 'Anytime seeking forgiveness',
    virtue:
      'Stand with wudu, pray 2 rak’ahs, and ask sincerely — Allah promises mercy and a fresh, light start.',
  },
];
