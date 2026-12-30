export const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
export type PrayerName = (typeof PRAYERS)[number];

export const PRAYER_ARABIC: Record<PrayerName, string> = {
  Fajr: 'الفجر',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

export const PRAYER_TIMES_HINT: Record<PrayerName, string> = {
  Fajr: 'Dawn',
  Dhuhr: 'Midday',
  Asr: 'Afternoon',
  Maghrib: 'Sunset',
  Isha: 'Night',
};

/**
 * Matches the JSONB shape stored in `public.entries.data`.
 * Kept compact and 100% compatible with the original prototype.
 */
export interface DayEntry {
  /** 5-element array matching PRAYERS order: 1 = prayed, 0 = not prayed */
  p?: number[];
  /** Optional 5-element array storing the HH:MM time when each prayer was marked Done */
  pt?: Array<string | null>;
  /** Excused day (e.g., period): neutral for streak, exempt from Sadqah */
  x?: boolean;
  /** Tahajjud for the night leading into this morning: true = prayed, false = missed, null/undefined = unset */
  t?: boolean | null;
  /** Voluntary (Sunnah / Nafl) prayers completed this day */
  nafl?: Record<string, boolean>;
  /** Reflection: grateful for */
  grateful?: string;
  /** Reflection: a dua I am making */
  dua?: string;
  /** Reflection: connection rating (1-5) */
  r?: number;
  /** Reflection: intention for tomorrow */
  intention?: string;
  /** Reflection: something I learned today */
  learned?: string;
}

export type EntriesMap = Record<string, DayEntry>;

export interface Payment {
  id: string;
  user_id?: string;
  amount: number;
  paid_on: string;
  note?: string | null;
  created_at?: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserSettings {
  sadqah_enabled: boolean;
  sadqah_rate: number;
  currency_symbol: string;
  currency_code: string;
  start_date: string;
  show_hijri: boolean;
  theme: ThemePreference;
  partner_name?: string | null;
}

export type CurrencyOption = {
  code: string;
  symbol: string;
  label: string;
};

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'SAR', symbol: '﷼', label: 'Saudi Riyal (﷼)' },
  { code: 'AED', symbol: 'AED ', label: 'UAE Dirham' },
  { code: 'PKR', symbol: 'Rs ', label: 'Pakistani Rupee (Rs)' },
  { code: 'BDT', symbol: '৳', label: 'Bangladeshi Taka (৳)' },
];

export type TabId =
  | 'today'
  | 'progress'
  | 'quran'
  | 'chat'
  | 'more'
  | 'reflect'
  | 'sadqah'
  | 'quotes'
  | 'duas'
  | 'tasbih'
  | 'notifications'
  | 'settings';

export type NotifAccent = 'gold' | 'sage' | 'forest' | 'cream' | 'rose';
export type NotifStyle = 'compact' | 'detailed';
export type NotifSound = 'chime' | 'bell' | 'breeze';

export interface NotificationPrefs {
  prayerTimes: boolean;
  dailyAlarms: boolean;
  chatMessages: boolean;
  deenQuestions: boolean;
  newQuotes: boolean;
  partnerUpdates: boolean;
  showPreview: boolean;
  soundEnabled: boolean;
  soundTone: NotifSound;
  accent: NotifAccent;
  style: NotifStyle;
  durationSec: 3 | 5 | 8;
}

export type DuaKind = 'text' | 'photo' | 'video';

export interface DuaItem {
  id: string;
  author_id?: string;
  author_name: string;
  kind: DuaKind;
  title?: string | null;
  arabic?: string | null;
  body: string;
  category: string;
  media_path?: string | null;
  media_mime?: string | null;
  media_size?: number | null;
  is_pinned: boolean;
  ameen_count: number;
  created_at: string;
}

export type ActivityKind =
  | 'prayer'
  | 'all_prayers'
  | 'tahajjud'
  | 'plan'
  | 'plan_new'
  | 'dua'
  | 'quran'
  | 'schedule'
  | 'reaction';

export interface ActivityNotification {
  id: string;
  actor_id?: string;
  actor_name: string;
  kind: ActivityKind;
  title: string;
  body: string;
  created_at: string;
}

export interface SharedDailyNote {
  id: string;
  day: string;
  author_id?: string;
  author_name: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export type DeenSubTab = 'quran' | 'quotes' | 'discuss';

export interface PrayerSchedule {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  city?: string | null;
  country?: string | null;
}

export type PlanCategory = 'prayer' | 'quran' | 'work' | 'personal';

export interface DailyPlan {
  id: string;
  user_id?: string;
  day: string;
  title: string;
  category: PlanCategory;
  alarm_time?: string | null;
  alarm_enabled: boolean;
  completed: boolean;
  created_at?: string;
}

export interface QuranProgress {
  last_surah: number;
  last_ayah: number;
  reciter: string;
  last_page?: number;
  read_lang?: 'arabic' | 'english' | 'both' | 'urdu' | 'hindi';
  audio_mode?: 'arabic' | 'english' | 'ar-en' | 'urdu' | 'ar-ur';
}

export interface SharedQuote {
  id: string;
  author_id?: string;
  author_name: string;
  kind: 'quote' | 'verse';
  arabic?: string | null;
  text: string;
  source: string;
  theme: string;
  created_at: string;
}

export type ChatKind = 'text' | 'photo' | 'video' | 'voice' | 'question' | 'sticker';

export interface VideoRelayMeta {
  relayId: string;
  prefix: string;
  chunks: string[];
  chunkCount: number;
  chunkSize: number;
  totalSize: number;
  mime: string;
  thumbPath?: string | null;
  status: 'available' | 'purged';
  downloadedBy?: string[];
  purgedAt?: string | null;
}

export interface ChatMessage {
  id: string;
  sender_id?: string;
  sender_name: string;
  kind: ChatKind;
  body: string;
  media_path?: string | null;
  media_mime?: string | null;
  media_size?: number | null;
  duration_sec?: number | null;
  reply_to_id?: string | null;
  reactions?: Record<string, string[]>;
  seen_by?: string[];
  is_pinned?: boolean;
  pinned_at?: string | null;
  starred_by?: string[];
  edited_at?: string | null;
  video_relay?: VideoRelayMeta | null;
  created_at: string;
}

export const MEDIA_LIMITS = {
  photoBytes: 5 * 1024 * 1024, // 5 MB (auto-compressed client-side to ~400 KB, kept permanently)
  videoBytes: 50 * 1024 * 1024, // 50 MB (direct permanent upload for Duas)
  relayVideoBytes: 250 * 1024 * 1024, // 250 MB (Chat chunked temporary relay, auto-deleted after download)
  voiceBytes: 5 * 1024 * 1024, // 5 MB (~8-10 min compressed audio, kept permanently)
} as const;

export interface QuranLog {
  id: string;
  user_id?: string;
  day: string;
  surah: string;
  ayah_range?: string | null;
  pages?: number | null;
  minutes?: number | null;
  note?: string | null;
  created_at?: string;
}

export interface SavedQuote {
  id: string;
  user_id?: string;
  ref_key?: string | null;
  kind: 'quote' | 'verse';
  arabic?: string | null;
  text: string;
  source: string;
  created_at?: string;
}

export type DiscussionCategory = 'question' | 'discussion' | 'reminder';

export interface Discussion {
  id: string;
  author_id?: string;
  author_name: string;
  category: DiscussionCategory;
  title: string;
  body: string;
  is_resolved: boolean;
  created_at: string;
}

export interface DiscussionMessage {
  id: string;
  discussion_id: string;
  author_id?: string;
  author_name: string;
  body: string;
  created_at: string;
}

export type SyncState = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export interface StreakStats {
  current: number;
  best: number;
}

export interface SadqahSummary {
  missedNights: number;
  missedDays: string[];
  totalOwed: number;
  given: number;
  due: number;
  credit: number;
  rate: number;
}

export interface PrayerConsistency {
  name: PrayerName;
  count: number;
  totalEligibleDays: number;
  percent: number;
}
