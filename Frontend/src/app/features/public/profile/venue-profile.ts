import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { SearchState } from '../search/search-state';
import { Gallery } from '../../../shared/ui/media/gallery';
import { Photo } from '../../../shared/ui/media/photo';
import { VenueMap, MapMarker } from '../../../shared/ui/media/venue-map';
import { Icon } from '../../../shared/ui/icon/icon';
import { Rating } from '../../../shared/ui/feedback/display';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Select, SelectOption } from '../../../shared/ui/form/select';
import { Counter } from '../../../shared/ui/form/counter';
import { Chip } from '../../../shared/ui/chip/chip';
import { MonthCalendar, DayAvailability } from '../../../shared/ui/form/month-calendar';
import { SlotOption, SlotPicker } from '../../../shared/ui/form/slot-picker';
import { ToastService } from '../../../shared/ui/feedback/toast';
import {
  availabilityMap,
  freeSlots,
  nextFreeDay,
  slotsFor,
} from '../../../core/domain/availability';
import { packageOf, priceFrom, quote } from '../../../core/domain/pricing';
import { distanceKm } from '../../../core/domain/search';
import { formatDin, formatTimeRange, pluralSr } from '../../../shared/util/format';
import {
  addDays,
  formatDayMonth,
  formatDayMonthGenitive,
  formatOn,
  formatShort,
  formatUntil,
  formatWeekdayDayMonth,
  todayIso,
  weekdayShort,
} from '../../../shared/util/dates';
import { CATEGORY_META } from '../../../core/models';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';

const REVIEW_FORMS = { one: 'ocena', few: 'ocene', other: 'ocena' };
const MONTHS = [
  'januaru',
  'februaru',
  'martu',
  'aprilu',
  'maju',
  'junu',
  'julu',
  'avgustu',
  'septembru',
  'oktobru',
  'novembru',
  'decembru',
];

/** /prostor/:slug — everything a parent needs to decide, and the inquiry one tap away. */
@Component({
  selector: 'app-venue-profile',
  imports: [
    RouterLink,
    Gallery,
    Photo,
    VenueMap,
    Icon,
    Rating,
    Sheet,
    Select,
    Counter,
    Chip,
    MonthCalendar,
    SlotPicker,
    EmptyState,
  ],
  templateUrl: './venue-profile.html',
})
export class VenueProfile {
  readonly slug = input.required<string>();
  readonly datum = input<string>();
  readonly termin = input<string>();
  readonly deca = input<string>();

  private readonly store = inject(DemoStore);
  protected readonly session = inject(SessionService);
  private readonly search = inject(SearchState);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.slug === this.slug()),
  );
  protected readonly district = computed(() => {
    const p = this.provider();
    return this.store
      .cities()
      .find((c) => c.id === p?.cityId)
      ?.districts.find((d) => d.id === p?.districtId);
  });
  protected readonly city = computed(() =>
    this.store.cities().find((c) => c.id === this.provider()?.cityId),
  );
  protected readonly favorite = computed(() =>
    this.session.favorites().includes(this.provider()?.id ?? ''),
  );
  protected readonly calendarOpen = signal(false);

  // ── Booking choices ────────────────────────────────────────────────────
  protected readonly date = linkedSignal<string>(() => {
    const p = this.provider();
    const wanted = this.datum() ?? this.search.criteria().date;
    if (wanted && wanted >= todayIso()) return wanted;
    return (p && nextFreeDay(p, todayIso(), this.store.availability(), 60)) ?? todayIso();
  });
  protected readonly slotId = linkedSignal<string | undefined>(() => {
    const p = this.provider();
    const start = this.termin();
    if (!p || !start) return undefined;
    const slot = slotsFor(p, this.date(), this.store.availability()).find(
      (s) => s.start === start && s.status === 'free',
    );
    return slot?.id;
  });
  protected readonly packageId = linkedSignal(() => {
    const p = this.provider();
    return (p?.packages.find((x) => x.popular) ?? p?.packages[0])?.id ?? '';
  });
  protected readonly kids = linkedSignal(() => Number(this.deca()) || this.search.criteria().kids);
  protected readonly adults = linkedSignal(() => this.search.criteria().adults);
  protected readonly extras = signal<string[]>([]);

  protected readonly days = computed(() => {
    const p = this.provider();
    if (!p) return [];
    const start = this.date() < addDays(todayIso(), 3) ? todayIso() : addDays(this.date(), -2);
    return Array.from({ length: 14 }, (_, i) => {
      const iso = addDays(start, i);
      const slots = slotsFor(p, iso, this.store.availability());
      const free = slots.filter((s) => s.status === 'free').length;
      return {
        iso,
        weekday: weekdayShort(iso),
        label: formatDayMonth(iso),
        free,
        closed: !slots.length || slots.every((s) => s.status === 'closed'),
      };
    });
  });

  protected readonly slots = computed<SlotOption[]>(() => {
    const p = this.provider();
    if (!p) return [];
    return slotsFor(p, this.date(), this.store.availability()).map((s) => ({
      id: s.id,
      start: s.start,
      end: s.end,
      state:
        s.status === 'free'
          ? 'free'
          : s.status === 'pending'
            ? 'pending'
            : s.status === 'closed'
              ? 'closed'
              : 'booked',
    }));
  });
  protected readonly selectedSlot = computed(() =>
    this.slots().find((s) => s.id === this.slotId()),
  );

  protected readonly calendarAvailability = computed<Record<string, DayAvailability>>(() => {
    const p = this.provider();
    return p ? availabilityMap(p, todayIso(), 90, this.store.availability()) : {};
  });

  protected readonly pkg = computed(() => {
    const p = this.provider();
    return p ? packageOf(p, this.packageId()) : undefined;
  });
  protected readonly packageOptions = computed<SelectOption[]>(
    () => this.provider()?.packages.map((p) => ({ value: p.id, label: p.name })) ?? [],
  );
  protected readonly quote = computed(() => {
    const p = this.provider();
    return p ? quote(p, this.packageId(), this.kids(), this.adults(), this.extras()) : undefined;
  });
  protected readonly belowMinimum = computed(() => {
    const pkg = this.pkg();
    return pkg && pkg.pricing === 'perChild' && this.kids() < pkg.minKids ? pkg.minKids : undefined;
  });
  protected readonly price = computed(() =>
    this.provider() ? priceFrom(this.provider()!) : undefined,
  );

  /** Dates for the deposit block, counted from the chosen day. */
  protected readonly terms = computed(() => {
    const p = this.provider();
    if (!p) return undefined;
    const d = this.date();
    const slot = this.selectedSlot();
    return {
      forWhat: `${formatWeekdayDayMonth(d)}${slot ? ', ' + slot.start : ''}`,
      freeCancel: formatUntil(addDays(d, -p.deposit.freeCancelDays)),
      changeKids: formatUntil(addDays(d, -p.deposit.changeKidsDays)),
      rest: (this.quote()?.total ?? 0) - p.deposit.amount,
    };
  });

  protected readonly reviews = computed(() =>
    this.store
      .reviews()
      .filter((r) => r.providerId === this.provider()?.id && r.status === 'published')
      .slice(0, 2),
  );
  protected readonly distribution = computed(() => {
    const r = this.provider()?.rating ?? 0;
    const five = Math.min(0.95, Math.max(0.3, (r - 4) * 1.04));
    const rest = 1 - five;
    return [five, rest * 0.65, rest * 0.18, rest * 0.17, 0].map((x, i) => ({
      stars: 5 - i,
      pct: Math.round(x * 100),
    }));
  });

  protected readonly similar = computed(() => {
    const p = this.provider();
    if (!p) return [];
    const data = this.store.availability();
    return this.store
      .providers()
      .filter(
        (x) =>
          x.id !== p.id &&
          x.category === p.category &&
          x.status === 'published' &&
          x.cityId === p.cityId,
      )
      .map((x) => ({ provider: x, km: distanceKm(p, x), free: freeSlots(x, this.date(), data)[0] }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 4);
  });

  protected readonly marker = computed<MapMarker[]>(() => {
    const p = this.provider();
    return p ? [{ id: p.id, lat: p.lat, lng: p.lng, label: p.name, state: 'free' }] : [];
  });

  protected readonly amenityFacts = computed(() => {
    const p = this.provider();
    if (!p) return [];
    if (p.facts.length) return p.facts;
    const facts = [
      { icon: 'users', title: `do ${p.kidsCapacity} dece`, note: `i ${p.adultsCapacity} odraslih` },
      { icon: 'baby', title: `${p.minAge}–${p.maxAge} god.`, note: 'uzrast' },
      { icon: 'clock', title: `${p.packages[0].durationHours} sata`, note: 'trajanje termina' },
    ];
    for (const a of this.store
      .amenities()
      .filter((x) => p.amenityIds.includes(x.id))
      .slice(0, 5)) {
      facts.push({ icon: a.icon, title: a.label, note: '' });
    }
    return facts;
  });

  protected readonly categoryLabel = computed(
    () => CATEGORY_META[this.provider()?.category ?? 'venue'].plural,
  );

  constructor() {
    // Keep the parent's search in step with what they choose here.
    effect(() => {
      const kids = this.kids();
      const adults = this.adults();
      untracked(() => this.search.update({ kids, adults }));
    });
  }

  protected din = formatDin;
  protected range = formatTimeRange;
  protected short = formatShort;
  protected on = formatOn;
  protected reviewLabel(n: number) {
    return pluralSr(n, REVIEW_FORMS);
  }
  protected reviewDate(iso: string) {
    const d = new Date(iso);
    return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}.`;
  }
  protected initials(name: string) {
    return name
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
  protected dayMonthGenitive = formatDayMonthGenitive;
  protected distance(km: number) {
    return km < 1 ? `${Math.round(km * 10) * 100} m` : `${km.toFixed(1).replace('.', ',')} km`;
  }
  protected tel(phone: string) {
    return 'tel:' + phone.replace(/\s/g, '');
  }

  protected pickDay(iso: string) {
    this.date.set(iso);
    this.slotId.set(undefined);
  }

  protected pickFromCalendar(iso: string | undefined) {
    if (iso) this.pickDay(iso);
  }

  protected toggleExtra(id: string) {
    this.extras.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  protected choosePackage(id: string) {
    this.packageId.set(id);
    document.getElementById('kalkulator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected share() {
    navigator.clipboard?.writeText(location.href).catch(() => undefined);
    this.toast.show('Link je kopiran.');
  }

  protected send() {
    const p = this.provider();
    const slot = this.selectedSlot();
    if (!p) return;
    if (!slot) {
      document.getElementById('termini')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.toast.show('Prvo izaberite termin.', { tone: 'warning' });
      return;
    }
    this.router.navigate(['/upit', p.slug], {
      queryParams: {
        datum: this.date(),
        termin: slot.start,
        paket: this.packageId(),
        deca: this.kids(),
        odrasli: this.adults(),
        dodaci: this.extras().join(',') || undefined,
      },
    });
  }
}
