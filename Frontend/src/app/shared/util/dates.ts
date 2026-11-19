/** Calendar dates are ISO strings ("2026-11-14") handled in UTC, so time zones never shift a day. */
import { parseIsoDate } from './format';

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today in the browser's time zone, as an ISO date. */
export function todayIso(): string {
  const now = new Date();
  return toIsoDate(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDate(d);
}

export function addMonths(iso: string, months: number): string {
  const d = parseIsoDate(iso);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  return toIsoDate(d);
}

/** 0 = Monday … 6 = Sunday. */
export function weekday(iso: string): number {
  return (parseIsoDate(iso).getUTCDay() + 6) % 7;
}

export function isWeekend(iso: string): boolean {
  return weekday(iso) >= 5;
}

export function startOfMonth(iso: string): string {
  return iso.slice(0, 8) + '01';
}

export function startOfWeek(iso: string): string {
  return addDays(iso, -weekday(iso));
}

export function daysInMonth(iso: string): number {
  const d = parseIsoDate(startOfMonth(iso));
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime()) / 86_400_000);
}

/** The next given weekday on or after `fromIso` (0 = Monday … 6 = Sunday). */
export function nextWeekday(fromIso: string, day: number, includeToday = true): string {
  let diff = (day - weekday(fromIso) + 7) % 7;
  if (diff === 0 && !includeToday) diff = 7;
  return addDays(fromIso, diff);
}

export function range(fromIso: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(fromIso, i));
}

const MONTHS = [
  'januar',
  'februar',
  'mart',
  'april',
  'maj',
  'jun',
  'jul',
  'avgust',
  'septembar',
  'oktobar',
  'novembar',
  'decembar',
];
const MONTHS_GENITIVE = [
  'januara',
  'februara',
  'marta',
  'aprila',
  'maja',
  'juna',
  'jula',
  'avgusta',
  'septembra',
  'oktobra',
  'novembra',
  'decembra',
];
export const WEEKDAYS_SHORT = ['pon', 'uto', 'sre', 'čet', 'pet', 'sub', 'ned'];
const WEEKDAYS = ['ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota', 'nedelja'];
/** "do subote", "u subotu" */
const WEEKDAYS_GENITIVE = [
  'ponedeljka',
  'utorka',
  'srede',
  'četvrtka',
  'petka',
  'subote',
  'nedelje',
];
const WEEKDAYS_ACCUSATIVE = [
  'ponedeljak',
  'utorak',
  'sredu',
  'četvrtak',
  'petak',
  'subotu',
  'nedelju',
];

function parts(iso: string) {
  const d = parseIsoDate(iso);
  return {
    day: d.getUTCDate(),
    month: d.getUTCMonth(),
    year: d.getUTCFullYear(),
    wd: weekday(iso),
  };
}

/** "Novembar 2026." */
export function formatMonthYear(iso: string): string {
  const { month, year } = parts(iso);
  const name = MONTHS[month];
  return `${name[0].toUpperCase()}${name.slice(1)} ${year}.`;
}

/** "14.11." */
export function formatDayMonth(iso: string): string {
  const { day, month } = parts(iso);
  return `${day}.${month + 1}.`;
}

/** "sub, 14.11." */
export function formatShort(iso: string): string {
  return `${WEEKDAYS_SHORT[parts(iso).wd]}, ${formatDayMonth(iso)}`;
}

/** "subota, 14. novembar" */
export function formatDayLong(iso: string): string {
  const { day, month, wd } = parts(iso);
  return `${WEEKDAYS[wd]}, ${day}. ${MONTHS[month]}`;
}

/** "subota, 14.11." */
export function formatWeekdayDayMonth(iso: string): string {
  return `${WEEKDAYS[parts(iso).wd]}, ${formatDayMonth(iso)}`;
}

/** "subota, 14. novembar 2026." */
export function formatFull(iso: string): string {
  return `${formatDayLong(iso)} ${parts(iso).year}.`;
}

/** "14. novembra" */
export function formatDayMonthGenitive(iso: string): string {
  const { day, month } = parts(iso);
  return `${day}. ${MONTHS_GENITIVE[month]}`;
}

/** "do petka, 23. oktobra" */
export function formatUntil(iso: string): string {
  const { wd } = parts(iso);
  return `do ${WEEKDAYS_GENITIVE[wd]}, ${formatDayMonthGenitive(iso)}`;
}

/** Like formatUntil, but undefined once the day is over (a deadline that has already passed). */
export function formatUntilOpen(iso: string, today = todayIso()): string | undefined {
  return iso < today ? undefined : formatUntil(iso);
}

/** "u subotu, 14.11." */
export function formatOn(iso: string): string {
  return `u ${WEEKDAYS_ACCUSATIVE[parts(iso).wd]}, ${formatDayMonth(iso)}`;
}

export function weekdayName(iso: string): string {
  return WEEKDAYS[parts(iso).wd];
}

export function weekdayShort(iso: string): string {
  return WEEKDAYS_SHORT[parts(iso).wd];
}

/** "danas", "sutra", "juče", or "sub, 14.11." */
export function formatRelativeDay(iso: string, today = todayIso()): string {
  const diff = daysBetween(today, iso);
  if (diff === 0) return 'danas';
  if (diff === 1) return 'sutra';
  if (diff === -1) return 'juče';
  return formatShort(iso);
}

/** "pre 15 min", "pre 2 sata", "juče", "pre 3 dana" from an ISO timestamp. */
export function formatAgo(timestamp: string, now = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(timestamp).getTime()) / 60_000));
  if (minutes < 1) return 'upravo';
  if (minutes < 60) return `pre ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `pre ${hours} ${hours === 1 ? 'sat' : hours < 5 ? 'sata' : 'sati'}`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'juče';
  return `pre ${days} dana`;
}

/** An ISO timestamp `days` from now at a given hour, e.g. at(-1, 9, 20). */
export function timestampAt(isoDate: string, hour: number, minute = 0): string {
  const d = parseIsoDate(isoDate);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, minute).toISOString();
}

/** "9:20" from an ISO timestamp, local time. */
export function formatClock(timestamp: string): string {
  const d = new Date(timestamp);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Local ISO date of a timestamp. */
export function dateOf(timestamp: string): string {
  const d = new Date(timestamp);
  return toIsoDate(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
}
