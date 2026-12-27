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

export function formatHijriDate(isoDay: string): string {
  const date = parseLocalDate(isoDay);
  try {
    return new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    try {
      return new Intl.DateTimeFormat('en-u-ca-islamic', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch {
      return '';
    }
  }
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
