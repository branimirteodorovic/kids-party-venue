import { Offer, Provider } from '../models';
import { AvailabilityData, freeSlots } from './availability';
import { quoteWithOffers } from './offers';
import { addDays, daysInMonth, isWeekend, todayIso } from '../../shared/util/dates';

/** A birthday up to two weeks ago still counts: the party is often the weekend after. */
const PAST_DAYS = 14;
/** Weekday suggestions look this far past the birthday at most. */
const MAX_DAYS = 14;

/** The child's birthday (day 1–31, month 1–12) on the date closest to this year's parties. */
export function birthdayFrom(day: number, month: number, today = todayIso()): string {
  const earliest = addDays(today, -PAST_DAYS);
  let year = Number(earliest.slice(0, 4));
  for (;;) {
    const first = `${year}-${String(month).padStart(2, '0')}-01`;
    const d = Math.min(day, daysInMonth(first));
    const iso = `${first.slice(0, 8)}${String(d).padStart(2, '0')}`;
    if (iso >= earliest) return iso;
    year++;
  }
}

/** The party date a birthday suggests: the day itself, or today if it has passed. */
export function partyDateFor(birthday: string, today = todayIso()): string {
  return birthday < today ? today : birthday;
}

export interface WeekdaySuggestion {
  date: string;
  start: string;
  total: number;
  /** How much less than on the chosen day. */
  saving: number;
}

export interface SuggestionInput {
  provider: Provider;
  packageId: string;
  kids: number;
  adults: number;
  extraIds: string[];
  /** Live offers of the provider. */
  offers: Offer[];
  data: AvailabilityData;
  birthday?: string;
  /** The day the parent chose, and the slot if there is one. */
  date: string;
  start?: string;
  today?: string;
}

/**
 * A cheaper free weekday slot between the birthday and the chosen day, same package.
 * Only when the birthday falls on a weekday: nobody celebrates before the birthday,
 * so a Saturday birthday gets no suggestion.
 */
export function weekdaySuggestion(i: SuggestionInput): WeekdaySuggestion | undefined {
  const today = i.today ?? todayIso();
  if (!i.birthday || isWeekend(i.birthday) || i.birthday >= i.date) return undefined;
  const quote = (date: string, start?: string) =>
    quoteWithOffers(i.provider, i.packageId, i.kids, i.adults, i.extraIds, i.offers, date, start)
      .total;
  const chosen = quote(i.date, i.start);
  const last = addDays(i.birthday, MAX_DAYS);
  let best: WeekdaySuggestion | undefined;
  for (
    let d = i.birthday < today ? today : i.birthday;
    d < i.date && d <= last;
    d = addDays(d, 1)
  ) {
    if (isWeekend(d)) continue;
    for (const s of freeSlots(i.provider, d, i.data)) {
      const total = quote(d, s.start);
      if (total < chosen && (!best || total < best.total)) {
        best = { date: d, start: s.start, total, saving: chosen - total };
      }
    }
  }
  return best;
}
