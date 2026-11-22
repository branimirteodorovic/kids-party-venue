import { AGE_GROUPS, Offer, Provider } from '../models';
import { cardOffer } from './offers';
import {
  AvailabilityData,
  freeSlots,
  matchesTime,
  nextFreeDay,
  ProviderSlot,
} from './availability';
import { estimate, priceFrom } from './pricing';
import { hasFeature } from './faq';
import { addDays, daysBetween, todayIso } from '../../shared/util/dates';
import type { SearchCriteria, SearchFilters } from '../../features/public/search/search-state';

export interface DaySlots {
  date: string;
  slots: ProviderSlot[];
}

export interface SearchResult {
  provider: Provider;
  /** Days in the searched range that have free slots matching the time of day. */
  days: DaySlots[];
  available: boolean;
  /** When not available: the closest day with a free slot. */
  nextFree?: string;
  estimate: number;
  /** Price per child used by the price filter (flat packages are divided by the children). */
  perChild: number;
  /** In one of the chosen districts, or just nearby. */
  inArea: boolean;
  distanceKm?: number;
}

export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = (a.lat - b.lat) * 111;
  const dLng = (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

function datesOf(c: SearchCriteria): string[] {
  if (!c.date) return [];
  const end = c.dateTo && c.dateTo > c.date ? c.dateTo : c.date;
  const n = Math.min(daysBetween(c.date, end), 13) + 1;
  return Array.from({ length: n }, (_, i) => addDays(c.date!, i));
}

/** Published venues in the city that match the search, best first. `offers` must be live. */
export function searchVenues(
  providers: Provider[],
  data: AvailabilityData,
  criteria: SearchCriteria,
  filters: SearchFilters,
  offers: Offer[] = [],
  category: Provider['category'] = 'venue',
): SearchResult[] {
  const today = todayIso();
  const inCity = providers.filter(
    (p) => p.category === category && p.status === 'published' && p.cityId === criteria.cityId,
  );
  const chosen = inCity.filter((p) => criteria.districtIds.includes(p.districtId));
  const center = chosen.length
    ? {
        lat: chosen.reduce((s, p) => s + p.lat, 0) / chosen.length,
        lng: chosen.reduce((s, p) => s + p.lng, 0) / chosen.length,
      }
    : undefined;
  const dates = datesOf(criteria);

  const results: SearchResult[] = [];
  for (const p of inCity) {
    if (
      category === 'venue' &&
      (p.kidsCapacity < criteria.kids || p.adultsCapacity < criteria.adults)
    )
      continue;
    const inArea = !criteria.districtIds.length || criteria.districtIds.includes(p.districtId);
    const dist = center ? distanceKm(center, p) : undefined;
    if (!inArea && (dist ?? 99) > 2.6) continue;

    const price = priceFrom(p);
    const perChild =
      price.unit === 'po detetu'
        ? price.amount
        : Math.round(price.amount / Math.max(criteria.kids, 1));
    if (filters.priceMin != null && perChild < filters.priceMin) continue;
    if (filters.priceMax != null && perChild > filters.priceMax) continue;
    const est = estimate(p, criteria.kids, criteria.date || undefined);
    if (filters.budget != null && est > filters.budget) continue;
    if (filters.ages.length) {
      const fits = filters.ages.some((id) => {
        const g = AGE_GROUPS.find((a) => a.id === id)!;
        return p.minAge <= g.max && p.maxAge >= g.min;
      });
      if (!fits) continue;
    }
    if (filters.amenities.some((a) => !hasFeature(p, a))) continue;

    const days = dates
      .map((date) => ({
        date,
        slots: freeSlots(p, date, data).filter((s) => matchesTime(s.start, criteria.time)),
      }))
      .filter((d) => d.slots.length);
    const available = !dates.length || days.length > 0;
    // "Samo ponude": an offer on one of the free slots shown (any offer when no date is chosen).
    if (
      filters.offersOnly &&
      ((dates.length && !days.length) || !cardOffer(p, offers, criteria.kids, days, today))
    )
      continue;
    results.push({
      provider: p,
      days,
      available,
      nextFree:
        available || !criteria.date
          ? undefined
          : nextFreeDay(p, addDays(criteria.date, 1), data, 21),
      estimate: est,
      perChild,
      inArea,
      distanceKm: dist,
    });
  }

  const score = (r: SearchResult) =>
    (r.available ? 1000 : 0) +
    (r.inArea ? 100 : 0) +
    r.provider.rating * 10 +
    Math.min(r.provider.reviewCount, 60) / 10;
  switch (filters.sort) {
    case 'price':
      results.sort((a, b) => Number(b.available) - Number(a.available) || a.perChild - b.perChild);
      break;
    case 'rating':
      results.sort(
        (a, b) =>
          Number(b.available) - Number(a.available) || b.provider.rating - a.provider.rating,
      );
      break;
    default: {
      results.sort((a, b) => score(b) - score(a));
      // One sponsored card on top, never more than 1 in 6.
      const sponsoredIndex = results.findIndex((r) => r.provider.sponsored && r.available);
      if (sponsoredIndex > 1) {
        const [s] = results.splice(sponsoredIndex, 1);
        results.splice(1, 0, s);
      }
    }
  }
  return results;
}
