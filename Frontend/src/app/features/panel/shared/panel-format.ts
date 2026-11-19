import { Inquiry } from '../../../core/models';
import { formatTimeRange } from '../../../shared/util/format';
import {
  dateOf,
  daysBetween,
  formatClock,
  formatShort,
  todayIso,
  weekdayShort,
  formatDayMonth,
} from '../../../shared/util/dates';

/** "danas u 18:00", "sutra u 9:20", "pon, 9.11. u 9:00" */
export function dueText(ts: string, today = todayIso()): string {
  const d = dateOf(ts);
  const diff = daysBetween(today, d);
  const day = diff === 0 ? 'danas' : diff === 1 ? 'sutra' : diff === -1 ? 'juče' : formatShort(d);
  return `${day} u ${formatClock(ts)}`;
}

/** "sub, 7.11. · 17:00–19:00" */
export function slotLine(q: Pick<Inquiry, 'date' | 'start' | 'end'>): string {
  return `${formatShort(q.date)} · ${formatTimeRange(q.start, q.end)}`;
}

/** "Luka puni 6" */
export function childLine(q: Pick<Inquiry, 'childName' | 'childAge'>): string {
  return `${q.childName} puni ${q.childAge}`;
}

/** "SUTRA", "DANAS", "NED 8." for the upcoming list. */
export function dayTag(date: string, today = todayIso()): string {
  const diff = daysBetween(today, date);
  if (diff === 0) return 'DANAS';
  if (diff === 1) return 'SUTRA';
  return `${weekdayShort(date).toUpperCase()} ${formatDayMonth(date).split('.')[0]}.`;
}

/** First name in the vocative-free form used in buttons: "Jelena Marković" → "Jelena". */
export function firstName(full: string): string {
  return full.split(' ')[0];
}

/** "Jelene" (genitive) for "Prihvatate upit Jelene?" — good enough for common names. */
export function genitive(name: string): string {
  const first = firstName(name);
  if (/a$/.test(first)) return first.slice(0, -1) + 'e';
  return first + 'a';
}

/** "Jelenu" (accusative) for "Termin je zadržan za Jelenu". */
export function accusative(name: string): string {
  const first = firstName(name);
  if (/a$/.test(first)) return first.slice(0, -1) + 'u';
  if (/o$/.test(first)) return first.slice(0, -1) + 'a';
  return first + 'a';
}

/** "Milici" (dative) for "Pošalji poruku Milici". */
export function dative(name: string): string {
  const first = firstName(name);
  if (/ca$/.test(first)) return first.slice(0, -1) + 'i';
  if (/a$/.test(first)) return first.slice(0, -1) + 'i';
  return first + 'u';
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  return h < 11 ? 'Dobro jutro' : h < 18 ? 'Dobar dan' : 'Dobro veče';
}
