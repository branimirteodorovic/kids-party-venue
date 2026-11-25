import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { DemoStore } from '../../../demo/demo-store';
import { OffersApi } from '../../../core/api/offers-api';
import { cardOffer, offerFromPrice } from '../../../core/domain/offers';
import { FAQ_FILTERS } from '../../../core/domain/faq';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import {
  SearchCriteria,
  SearchFilters,
  SearchState,
  SortOrder,
  EMPTY_FILTERS,
  kidsRangeLabel,
} from '../search/search-state';
import { SearchForm } from '../search/search-form';
import { searchVenues, SearchResult } from '../../../core/domain/search';
import { VenueCard } from '../shared/venue-card';
import { ResultsFilters } from './results-filters';
import { Logo } from '../../../shared/ui/logo/logo';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip, RemovableChip } from '../../../shared/ui/chip/chip';
import { Select, SelectOption } from '../../../shared/ui/form/select';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Skeleton } from '../../../shared/ui/feedback/display';
import { Illustration } from '../../../shared/ui/feedback/illustration';
import { MapMarker, VenueMap } from '../../../shared/ui/media/venue-map';
import { Photo } from '../../../shared/ui/media/photo';
import { SessionService } from '../../../core/session';
import { CompareBar } from '../compare/compare-bar';
import { PlanPill } from '../plan/plan-pill';
import { priceFrom } from '../../../core/domain/pricing';
import { AGE_GROUPS } from '../../../core/models';
import { formatDin, formatTimeRange, pluralSr } from '../../../shared/util/format';
import { addDays, formatDayLong, formatShort, todayIso } from '../../../shared/util/dates';
import { TIME_OF_DAY } from '../../../core/domain/availability';

const FREE_FORMS = {
  one: 'slobodna rođendaonica',
  few: 'slobodne rođendaonice',
  other: 'slobodnih rođendaonica',
};
const RESULT_FORMS = { one: 'rezultat', few: 'rezultata', other: 'rezultata' };

/** /pretraga — free venues for the date, as a list with filters and a map. */
@Component({
  selector: 'app-results',
  imports: [
    RouterLink,
    SearchForm,
    VenueCard,
    ResultsFilters,
    Logo,
    Icon,
    Chip,
    RemovableChip,
    Select,
    Sheet,
    Skeleton,
    Illustration,
    VenueMap,
    Photo,
    CompareBar,
    PlanPill,
    OfferBadge,
  ],
  templateUrl: './results.html',
})
export class Results {
  protected readonly state = inject(SearchState);
  protected readonly session = inject(SessionService);
  private readonly store = inject(DemoStore);
  private readonly offers = inject(OffersApi);
  private readonly router = inject(Router);
  private readonly query = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });

  protected readonly view = signal<'list' | 'map'>('list');
  private readonly map = viewChild<VenueMap>('map');
  protected readonly editOpen = signal(false);
  protected readonly filtersOpen = signal(false);
  protected readonly loading = signal(true);
  protected readonly limit = signal(6);
  protected readonly hoverId = signal<string | undefined>(undefined);
  protected readonly selectedId = signal<string | undefined>(undefined);

  /** The filter sheet edits a draft; "Prikaži N rezultata" applies it. */
  protected readonly draft = signal<SearchFilters>(EMPTY_FILTERS);
  protected readonly draftKids = signal(15);
  protected readonly draftAdults = signal(10);

  protected readonly sortOptions: SelectOption<SortOrder>[] = [
    { value: 'recommended', label: 'Preporučeno' },
    { value: 'price', label: 'Najniža cena' },
    { value: 'rating', label: 'Najbolja ocena' },
  ];

  protected readonly criteria = this.state.criteria;
  protected readonly kidsLabel = computed(() => kidsRangeLabel(this.criteria().kids));
  protected readonly filters = this.state.filters;

  protected readonly results = computed(() =>
    searchVenues(
      this.store.providers(),
      this.store.availability(),
      this.criteria(),
      this.filters(),
      this.offers.live(),
    ),
  );
  protected readonly available = computed(() => this.results().filter((r) => r.available));
  protected readonly visible = computed(() => this.results().slice(0, this.limit()));
  protected readonly draftCount = computed(
    () =>
      searchVenues(
        this.store.providers(),
        this.store.availability(),
        { ...this.criteria(), kids: this.draftKids(), adults: this.draftAdults() },
        this.draft(),
        this.offers.live(),
      ).filter((r) => r.available).length,
  );

  protected readonly heading = computed(() => pluralSr(this.available().length, FREE_FORMS));
  protected readonly subheading = computed(() => {
    const c = this.criteria();
    const where = c.districtIds.length
      ? `${this.state
          .city()
          .districts.filter((d) => c.districtIds.includes(d.id))
          .map((d) => d.locative)
          .join(', ')} i u blizini`
      : this.state.city().locative;
    const time = c.time === 'any' ? '' : ', ' + TIME_OF_DAY.find((t) => t.id === c.time)!.short;
    const when = c.date
      ? c.dateTo && c.dateTo !== c.date
        ? `${formatShort(c.date)} – ${formatShort(c.dateTo)}`
        : formatDayLong(c.date)
      : '';
    return { where, full: [where, when + time].filter(Boolean).join(' · ') };
  });
  protected readonly summary = computed(() => {
    const c = this.criteria();
    return `${this.state.city().name} · ${this.state.whenLabel()} · ${kidsRangeLabel(c.kids)} · ${this.state.whereLabel()}`;
  });

  protected readonly activeFilters = computed(() => {
    const f = this.filters();
    const chips: { label: string; remove: () => void }[] = [];
    if (f.offersOnly) {
      chips.push({
        label: 'Samo ponude',
        remove: () => this.patchFilters({ offersOnly: undefined }),
      });
    }
    for (const id of f.amenities) {
      const a = this.store.amenities().find((x) => x.id === id);
      chips.push({
        label: a?.label ?? FAQ_FILTERS.find((x) => x.id === id)?.label ?? id,
        remove: () => this.patchFilters({ amenities: f.amenities.filter((x) => x !== id) }),
      });
    }
    for (const id of f.ages) {
      chips.push({
        label: AGE_GROUPS.find((g) => g.id === id)!.label,
        remove: () => this.patchFilters({ ages: f.ages.filter((x) => x !== id) }),
      });
    }
    if (f.priceMin != null || f.priceMax != null) {
      chips.push({
        label: `${f.priceMin != null ? formatDin(f.priceMin).replace(' din', '') : '0'}–${f.priceMax != null ? formatDin(f.priceMax) : '…'}`,
        remove: () => this.patchFilters({ priceMin: undefined, priceMax: undefined }),
      });
    }
    if (f.budget != null) {
      chips.push({
        label: `do ${formatDin(f.budget)}`,
        remove: () => this.patchFilters({ budget: undefined }),
      });
    }
    return chips;
  });

  /** Quick amenity chips in the phone filter row. */
  protected readonly quickAmenities = computed(() =>
    this.store.amenities().filter((a) => ['parking', 'ac', 'yard'].includes(a.id)),
  );

  /** The offer each free venue shows on its card, and its lower "from" price. */
  private readonly deals = computed(() => {
    const live = this.offers.live();
    const today = todayIso();
    const map = new Map<string, { label: string; price?: { regular: number; offer: number } }>();
    for (const r of this.results()) {
      if (!r.available) continue;
      const deal = cardOffer(r.provider, live, this.criteria().kids, r.days, today);
      if (deal)
        map.set(r.provider.id, { label: deal.label, price: offerFromPrice(r.provider, deal) });
    }
    return map;
  });

  protected readonly markers = computed<MapMarker[]>(() =>
    this.results().map((r) => {
      const deal = this.deals().get(r.provider.id);
      return {
        id: r.provider.id,
        lat: r.provider.lat,
        lng: r.provider.lng,
        label: formatDin(deal?.price?.offer ?? priceFrom(r.provider).amount),
        state: r.available ? 'free' : 'full',
        offer: !!deal,
      };
    }),
  );
  protected readonly mapSelected = computed(() => this.hoverId() ?? this.selectedId());
  protected readonly selectedResult = computed(() =>
    this.results().find((r) => r.provider.id === this.selectedId()),
  );

  /** Suggestions when nothing is free. */
  protected readonly suggestions = computed(() => {
    const c = this.criteria();
    const f = this.filters();
    const list: { title: string; note: string; apply: () => void }[] = [];
    if (c.date) {
      const next = addDays(c.dateTo ?? c.date, 1);
      const n = this.countFor({ ...c, date: next, dateTo: undefined }, f);
      if (n)
        list.push({
          title: 'Probaj drugi datum',
          note: `${formatShort(next)} — ${n} slobodnih`,
          apply: () => this.go({ ...c, date: next, dateTo: undefined }, f),
        });
    }
    if (
      f.amenities.length ||
      f.ages.length ||
      f.priceMax != null ||
      f.budget != null ||
      f.offersOnly
    ) {
      const n = this.countFor(c, EMPTY_FILTERS);
      if (n)
        list.push({
          title: 'Ukloni filtere',
          note: `+ ${n} slobodna prostora`,
          apply: () => this.go(c, { ...EMPTY_FILTERS, sort: f.sort }),
        });
    }
    if (c.districtIds.length) {
      const n = this.countFor({ ...c, districtIds: [] }, f);
      if (n)
        list.push({
          title: 'Pogledaj sve kvartove',
          note: `+ ${n} slobodnih`,
          apply: () => this.go({ ...c, districtIds: [] }, f),
        });
    }
    if (c.time !== 'any') {
      const n = this.countFor({ ...c, time: 'any' }, f);
      if (n)
        list.push({
          title: 'Bilo koje doba dana',
          note: `${n} slobodnih`,
          apply: () => this.go({ ...c, time: 'any' }, f),
        });
    }
    return list;
  });

  constructor() {
    // URL → state, on every change of the query string.
    effect(() => {
      const q = this.query();
      untracked(() => {
        this.state.fromQuery(q);
        this.limit.set(6);
        this.loading.set(true);
        setTimeout(() => this.loading.set(false), 450);
      });
    });
  }

  protected range = formatTimeRange;
  protected din = formatDin;
  protected resultsLabel(n: number) {
    return pluralSr(n, RESULT_FORMS);
  }
  protected priceOf(r: SearchResult) {
    return priceFrom(r.provider);
  }
  protected dealOf(r: SearchResult) {
    return this.deals().get(r.provider.id);
  }

  protected setSort(sort: SortOrder | undefined) {
    this.patchFilters({ sort: sort ?? 'recommended' });
  }

  protected toggleOffers() {
    this.patchFilters({ offersOnly: this.filters().offersOnly ? undefined : true });
  }

  protected toggleQuick(id: string) {
    const list = this.filters().amenities;
    this.patchFilters({
      amenities: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    });
  }

  protected openFilters() {
    this.draft.set(this.filters());
    this.draftKids.set(this.criteria().kids);
    this.draftAdults.set(this.criteria().adults);
    this.filtersOpen.set(true);
  }

  protected applyDraft() {
    this.go(
      { ...this.criteria(), kids: this.draftKids(), adults: this.draftAdults() },
      this.draft(),
    );
    this.filtersOpen.set(false);
  }

  /** Desktop sidebar applies at once. */
  protected applyLive(filters: SearchFilters) {
    this.go(this.criteria(), filters);
  }

  protected setKidsLive(kids: number) {
    this.go({ ...this.criteria(), kids }, this.filters());
  }

  protected setAdultsLive(adults: number) {
    this.go({ ...this.criteria(), adults }, this.filters());
  }

  protected resetFilters() {
    this.go(this.criteria(), { ...EMPTY_FILTERS, sort: this.filters().sort });
  }

  protected afterEdit() {
    this.editOpen.set(false);
    this.go(this.criteria(), this.filters());
  }

  protected showMap() {
    this.view.set('map');
    this.map()?.invalidate();
    if (!this.selectedId()) this.selectedId.set(this.available()[0]?.provider.id);
  }

  private patchFilters(patch: Partial<SearchFilters>) {
    this.go(this.criteria(), { ...this.filters(), ...patch });
  }

  private go(criteria: SearchCriteria, filters: SearchFilters) {
    this.router.navigate([], {
      queryParams: this.state.toQuery(criteria, filters),
      replaceUrl: true,
    });
  }

  private countFor(criteria: SearchCriteria, filters: SearchFilters): number {
    return searchVenues(
      this.store.providers(),
      this.store.availability(),
      criteria,
      filters,
      this.offers.live(),
    ).filter((r) => r.available).length;
  }
}
