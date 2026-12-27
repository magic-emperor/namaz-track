/**
 * Local-timezone YYYY-MM-DD helpers.
 * Uses noon local time (`T12:00:00`) when stepping across dates to avoid DST bugs.
 */

export function toLocalISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(isoDay: string): Date {
  return new Date(`${isoDay}T12:00:00`);
}

export function addDays(isoDay: string, delta: number): string {
  const d = parseLocalDate(isoDay);
  d.setDate(d.getDate() + delta);
  return toLocalISO(d);
}

export function formatDate(isoDay: string, options: Intl.DateTimeFormatOptions): string {
  return parseLocalDate(isoDay).toLocaleDateString('en-IN', options);
}

const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Ula',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qi'dah",
  'Dhu al-Hijjah',
] as const;

/**
 * Pure-JS tabular Islamic (Kuwaiti) fallback so mobile Safari / WebViews
 * that mis-format `en-TN-u-ca-islamic-umalqura` (e.g. showing "July 18, 1448 BC")
 * still display the proper Hijri month name and "AH".
 */
function gregorianToHijriFallback(date: Date): { day: number; month: number; year: number } {
  const gYear = date.getFullYear();
  const gMonth = date.getMonth() + 1;
  const gDay = date.getDate();

  let jd: number;
  if (
    gYear > 1582 ||
    (gYear === 1582 && gMonth > 10) ||
    (gYear === 1582 && gMonth === 10 && gDay > 14)
  ) {
    jd =
      Math.floor((1461 * (gYear + 4800 + Math.floor((gMonth - 14) / 12))) / 4) +
      Math.floor((367 * (gMonth - 2 - 12 * Math.floor((gMonth - 14) / 12))) / 12) -
      Math.floor((3 * Math.floor((gYear + 4900 + Math.floor((gMonth - 14) / 12)) / 100)) / 4) +
      gDay -
      32075;
  } else {
    jd =
      367 * gYear -
      Math.floor((7 * (gYear + 5001 + Math.floor((gMonth - 9) / 7))) / 4) +
      Math.floor((275 * gMonth) / 9) +
      gDay +
      1729777;
  }

  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}

export function formatHijriDate(isoDay: string): string {
  const date = parseLocalDate(isoDay);
  const tryFormatters = ['en-u-ca-islamic-umalqura', 'en-u-ca-islamic-civil', 'en-u-ca-islamic'];

  for (const locale of tryFormatters) {
    try {
      const parts = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      }).formatToParts(date);
      const day = Number((parts.find((p) => p.type === 'day')?.value ?? '').replace(/\D/g, ''));
      const month = Number((parts.find((p) => p.type === 'month')?.value ?? '').replace(/\D/g, ''));
      const year = Number((parts.find((p) => p.type === 'year')?.value ?? '').replace(/\D/g, ''));
      if (month >= 1 && month <= 12 && day >= 1 && day <= 30 && year >= 1300 && year <= 1600) {
        return `${HIJRI_MONTHS[month - 1]} ${day}, ${year} AH`;
      }
    } catch {
      // Try next formatter or fallback
    }
  }

  const fb = gregorianToHijriFallback(date);
  const mName = HIJRI_MONTHS[Math.max(0, Math.min(11, fb.month - 1))];
  return `${mName} ${fb.day}, ${fb.year} AH`;
}

export function getWeekDays(anchorIso: string): string[] {
  const date = parseLocalDate(anchorIso);
  // Monday as start of week (0 = Mon, 6 = Sun)
  const offset = (date.getDay() + 6) % 7;
  const monday = addDays(anchorIso, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getMonthDays(yearMonth: string): string[] {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const total = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from({ length: total }, (_, i) => `${yearMonth}-${String(i + 1).padStart(2, '0')}`);
}

export function shiftMonth(yearMonth: string, delta: number): string {
  const [yStr, mStr] = yearMonth.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1, 12, 0, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthTitle(yearMonth: string): string {
  return formatDate(`${yearMonth}-01`, { month: 'long', year: 'numeric' });
}

/**
 * Leading weekday blanks (Monday = 0 ... Sunday = 6) for calendar grid rendering.
 */
export function getMonthLeadingBlanks(yearMonth: string): number {
  const first = parseLocalDate(`${yearMonth}-01`);
  return (first.getDay() + 6) % 7;
}

export function getLastNDays(endIso: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(endIso, i - (n - 1)));
}
