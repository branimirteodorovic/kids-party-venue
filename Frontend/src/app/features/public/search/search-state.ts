import { computed, inject, Injectable, signal } from '@angular/core';
import { Params } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AgeGroup, City } from '../../../core/models';
import { TimeOfDay, TIME_OF_DAY } from '../../../core/domain/availability';
import { formatDayMonth, formatShort, weekday } from '../../../shared/util/dates';

export type SortOrder = 'recommended' | 'price' | 'rating';

export interface SearchCriteria {
  cityId: string;
  date?: string;
  dateTo?: string;
  time: TimeOfDay;
  /** The child's birthday: a weekday birthday lets us suggest cheaper days before the party. */
  birthday?: string;
  /** The typical count of the chosen range (see KIDS_RANGES). */
  kids: number;
  /** Optional; 0 means not entered. Bookings never ask for adults. */
  adults: number;
  districtIds: string[];
}

export interface SearchFilters {
  priceMin?: number;
  priceMax?: number;
  budget?: number;
  ages: AgeGroup[];
  amenities: string[];
  sort: SortOrder;
  /** "Samo ponude": venues with a last-minute or special offer for the searched slots. */
  offersOnly?: boolean;
}

/**
 * Parents pick a range when searching; `kids` holds the range's typical count, used for capacity
 * and price estimates. The booking card starts from it and asks for a number.
 */
export interface KidsRange {
  label: string;
  /** Largest count in the range; the last range has none. */
  max?: number;
  kids: number;
}

export const KIDS_RANGES: KidsRange[] = [
  { label: 'do 15', max: 15, kids: 12 },
  { label: '16–25', max: 25, kids: 20 },
  { label: '26–35', max: 35, kids: 30 },
  { label: '36+', kids: 40 },
];

export function kidsRange(kids: number): KidsRange {
  return KIDS_RANGES.find((r) => r.max != null && kids <= r.max) ?? KIDS_RANGES.at(-1)!;
}

/** "16–25 dece" */
export function kidsRangeLabel(kids: number): string {
  return `${kidsRange(kids).label} dece`;
}

const TIME_TO_URL: Record<TimeOfDay, string> = {
  any: '',
  morning: 'prepodne',
  afternoon: 'popodne',
  evening: 'uvece',
};
const STORAGE_KEY = 'slavljenik-search';

export const EMPTY_FILTERS: SearchFilters = { ages: [], amenities: [], sort: 'recommended' };

function load(): SearchCriteria | undefined {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SearchCriteria) : undefined;
  } catch {
    return undefined;
  }
}

/** The parent's current search. Survives navigation, so the profile and inquiry are prefilled. */
@Injectable({ providedIn: 'root' })
export class SearchState {
  private readonly store = inject(DemoStore);

  readonly criteria = signal<SearchCriteria>(
    load() ?? { cityId: 'novi-sad', time: 'any', kids: 15, adults: 0, districtIds: [] },
  );
  readonly filters = signal<SearchFilters>(EMPTY_FILTERS);

  readonly city = computed<City>(
    () =>
      this.store.cities().find((c) => c.id === this.criteria().cityId) ?? this.store.cities()[0],
  );
  readonly openCities = computed(() => this.store.cities().filter((c) => c.open));

  /** "sub, 14.11. · posle podne" */
  readonly whenLabel = computed(() => describeWhen(this.criteria()));
  /** "Liman" or "Svi kvartovi" */
  readonly whereLabel = computed(() => this.districtLabel(this.criteria().districtIds));

  update(patch: Partial<SearchCriteria>) {
    this.criteria.update((c) => ({ ...c, ...patch }));
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.criteria()));
    } catch {
      // Storage blocked: the search still works for this page.
    }
  }

  districtLabel(ids: string[]): string {
    if (!ids.length) return 'Svi kvartovi';
    const names = this.city()
      .districts.filter((d) => ids.includes(d.id))
      .map((d) => d.name);
    return names.length > 2 ? `${names[0]} + ${names.length - 1}` : names.join(', ');
  }

  toQuery(c = this.criteria(), f = this.filters()): Params {
    const city = this.store.cities().find((x) => x.id === c.cityId);
    const districts =
      city?.districts.filter((d) => c.districtIds.includes(d.id)).map((d) => d.slug) ?? [];
    return {
      grad: city?.slug,
      datum: c.date || undefined,
      do: c.dateTo || undefined,
      rodjendan: c.birthday || undefined,
      vreme: TIME_TO_URL[c.time] || undefined,
      deca: c.kids,
      odrasli: c.adults || undefined,
      kvart: districts.length ? districts.join(',') : undefined,
      'cena-od': f.priceMin,
      'cena-do': f.priceMax,
      budzet: f.budget,
      uzrast: f.ages.length ? f.ages.join(',') : undefined,
      sadrzaj: f.amenities.length ? f.amenities.join(',') : undefined,
      poredak: f.sort === 'recommended' ? undefined : f.sort,
      ponude: f.offersOnly ? 1 : undefined,
    };
  }

  /** Reads the URL back into the state. */
  fromQuery(q: Params) {
    const city = this.store.cities().find((x) => x.slug === q['grad']) ?? this.city();
    const slugs = String(q['kvart'] ?? '')
      .split(',')
      .filter(Boolean);
    const time =
      (Object.keys(TIME_TO_URL) as TimeOfDay[]).find(
        (t) => TIME_TO_URL[t] && TIME_TO_URL[t] === q['vreme'],
      ) ?? 'any';
    this.update({
      cityId: city.id,
      date: q['datum'] || undefined,
      dateTo: q['do'] || undefined,
      birthday: q['rodjendan'] || undefined,
      time,
      kids: Number(q['deca']) || this.criteria().kids,
      adults: q['odrasli'] != null ? Number(q['odrasli']) : this.criteria().adults,
      districtIds: city.districts.filter((d) => slugs.includes(d.slug)).map((d) => d.id),
    });
    const list = (key: string) =>
      String(q[key] ?? '')
        .split(',')
        .filter(Boolean);
    this.filters.set({
      priceMin: q['cena-od'] ? Number(q['cena-od']) : undefined,
      priceMax: q['cena-do'] ? Number(q['cena-do']) : undefined,
      budget: q['budzet'] ? Number(q['budzet']) : undefined,
      ages: list('uzrast') as AgeGroup[],
      amenities: list('sadrzaj'),
      sort: (q['poredak'] as SortOrder) ?? 'recommended',
      offersOnly: q['ponude'] === '1' || undefined,
    });
  }
}

/** "sub, 14.11. · posle podne", "sub 14. – ned 15.11.", or "Izaberite datum". */
export function describeWhen(c: Pick<SearchCriteria, 'date' | 'dateTo' | 'time'>): string {
  if (!c.date) return 'Izaberite datum';
  const time = c.time === 'any' ? '' : ' · ' + TIME_OF_DAY.find((t) => t.id === c.time)!.short;
  if (c.dateTo && c.dateTo !== c.date) {
    return `${formatDayMonth(c.date)}–${formatDayMonth(c.dateTo)}${time}`;
  }
  return formatShort(c.date) + time;
}

export function isSaturday(iso: string): boolean {
  return weekday(iso) === 5;
}
