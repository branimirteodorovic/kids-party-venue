import { AppLocale } from './locale';

/** The Intl locale behind each language. English uses British order: "14 November". */
const INTL_LOCALE: Record<AppLocale, string> = { 'sr-Latn': 'sr-Latn', en: 'en-GB', ru: 'ru' };
const DIN_UNIT: Record<AppLocale, string> = { 'sr-Latn': 'din', en: 'RSD', ru: 'дин.' };

/** One formatter per locale, created on first use (creating Intl formatters is slow). */
function perLocale<T>(create: (locale: AppLocale) => T): (locale: AppLocale) => T {
  const cache = new Map<AppLocale, T>();
  return (locale) => {
    let value = cache.get(locale);
    if (value === undefined) {
      value = create(locale);
      cache.set(locale, value);
    }
    return value;
  };
}

const dinFormatter = perLocale(
  (locale) => new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 0 }),
);

const longDateFormatter = perLocale(
  (locale) =>
    new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC', // parseIsoDate gives midnight UTC, so format in UTC too
    }),
);

const shortDateFormatter = perLocale(
  (locale) =>
    new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      weekday: 'short',
      day: 'numeric',
      month: locale === 'en' ? 'short' : 'numeric', // "Nov" in English, "11" in Serbian and Russian
      timeZone: 'UTC', // parseIsoDate gives midnight UTC, so format in UTC too
    }),
);

const pluralRules = perLocale((locale) => new Intl.PluralRules(INTL_LOCALE[locale]));

/** 30000 → "30.000 din" · "30,000 RSD" · "30 000 дин." */
export function formatDin(amount: number, locale: AppLocale = 'sr-Latn'): string {
  return `${dinFormatter(locale).format(amount)} ${DIN_UNIT[locale]}`;
}

/** "2026-11-14" → "subota, 14. novembar 2026." */
export function formatLongDate(date: string, locale: AppLocale = 'sr-Latn'): string {
  return longDateFormatter(locale).format(parseIsoDate(date));
}

/** "2026-11-14" → a Date at midnight UTC. Calendar dates are always handled in UTC. */
export function parseIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)); // months are 0-based in JavaScript: November is 10
}

/** "2026-11-14" → "sub, 14.11." · "Sat 14 Nov" · "сб, 14.11" */
export function formatShortDate(date: string, locale: AppLocale = 'sr-Latn'): string {
  const parsed = parseIsoDate(date);

  if (locale === 'en') {
    return shortDateFormatter(locale).format(parsed); // Intl's own English output is already right
  }

  const parts = shortDateFormatter(locale).formatToParts(parsed);

  return parts
    .map((part, i) => {
      const previous = parts[i - 1];
      const insideDate =
        part.type === 'literal' && (previous?.type === 'day' || previous?.type === 'month');
      return insideDate ? part.value.replace(/\s/g, '') : part.value;
    })
    .join('');
}

/** ("17:00:00", "19:00:00") → "17:00–19:00" */
export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)}–${formatTime(end)}`;
}

/** "17:00:00" → "17:00" */
export function formatTime(time: string): string {
  return time.slice(0, 5);
}

/** (5, forms) → "5 slobodnih termina" · (5, forms, 'ru') → "5 свободных мест" */
export function plural(count: number, forms: PluralForms, locale: AppLocale = 'sr-Latn'): string {
  const category = pluralRules(locale).select(count);
  const form = forms[category] ?? forms.other; // fallback to "other" if the category is not defined

  return `${count} ${form}`;
}

export interface PluralForms {
  zero?: string;
  one: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}
