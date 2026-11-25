import { NgTemplateOutlet } from '@angular/common';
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
import { DomSanitizer } from '@angular/platform-browser';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { SearchState } from '../search/search-state';
import { Gallery } from '../../../shared/ui/media/gallery';
import { VenueMap, MapMarker } from '../../../shared/ui/media/venue-map';
import { Icon } from '../../../shared/ui/icon/icon';
import { Rating } from '../../../shared/ui/feedback/display';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Counter } from '../../../shared/ui/form/counter';
import { MonthCalendar, DayAvailability } from '../../../shared/ui/form/month-calendar';
import { SlotOption, SlotPicker } from '../../../shared/ui/form/slot-picker';
import { ToastService } from '../../../shared/ui/feedback/toast';
import {
  availabilityMap,
  nextFreeDay,
  slotId as makeSlotId,
  slotsFor,
} from '../../../core/domain/availability';
import { packageOf, packagePrice, priceFrom, packageRules } from '../../../core/domain/pricing';
import { faqItems } from '../../../core/domain/faq';
import { OffersApi } from '../../../core/api/offers-api';
import {
  benefitLabel,
  benefitText,
  covers,
  offerPackagePrice,
  periodText,
  quoteWithOffers,
  scopeText,
  slotOffer,
} from '../../../core/domain/offers';
import { Offer, OfferSlot, PackageOption } from '../../../core/models';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { formatDin, formatTimeRange, pluralSr } from '../../../shared/util/format';
import {
  addDays,
  formatDayMonth,
  formatDayMonthGenitive,
  formatOn,
  formatShort,
  formatUntilOpen,
  formatWeekdayDayMonth,
  todayIso,
  weekday,
  weekdayShort,
} from '../../../shared/util/dates';
import { CATEGORY_META } from '../../../core/models';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ProviderReviews } from './provider-reviews';
import { AddToPlan } from '../plan/add-to-plan';
import { WeekdaySuggestion, weekdaySuggestion } from '../../../core/domain/birthday';

const REVIEW_FORMS = { one: 'ocena', few: 'ocene', other: 'ocena' };

/** /prostor/:slug — everything a parent needs to decide, and the inquiry one tap away. */
/** "Ponude" shows offers this many days before or after the chosen day. */
const OFFER_NEAR_DAYS = 3;
/** Days in the "Slobodni termini" strip. */
const STRIP_DAYS = 14;

@Component({
  selector: 'app-venue-profile',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    Gallery,
    VenueMap,
    Icon,
    Rating,
    Sheet,
    Counter,
    MonthCalendar,
    SlotPicker,
    EmptyState,
    ProviderReviews,
    AddToPlan,
    OfferBadge,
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
  private readonly offers = inject(OffersApi);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly tourOpen = signal(false);
  /** Only https links get through the wizard, so the owner's tour can be framed as is. */
  protected readonly tourSrc = computed(() => {
    const url = this.provider()?.tourUrl;
    return url?.startsWith('https://')
      ? this.sanitizer.bypassSecurityTrustResourceUrl(url)
      : undefined;
  });

  /** A profile the admin hid is gone from its public address too. */
  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.slug === this.slug() && p.status !== 'paused'),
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
  /** The day picked in the calendar sheet; the page moves to it only on "Prikaži termine". */
  protected readonly calendarDraft = linkedSignal(() => this.date());
  protected readonly birthday = computed(() => this.search.criteria().birthday);

  // ── Booking choices ────────────────────────────────────────────────────
  protected readonly date = linkedSignal<string>(() => {
    const p = this.provider();
    const wanted = this.datum() ?? this.search.criteria().date;
    if (wanted && wanted >= todayIso()) return wanted;
    // A month ahead by default: parents book that far out, and they change it here.
    const monthAhead = addDays(todayIso(), 30);
    return (p && nextFreeDay(p, monthAhead, this.store.availability(), 60)) ?? monthAhead;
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
  protected readonly extras = signal<string[]>([]);

  /** First day of the strip: stays put while the chosen day is on it, moves only to show a day off it. */
  private readonly stripStart = linkedSignal<string, string>({
    source: this.date,
    computation: (date, previous) => {
      if (previous && date >= previous.value && date < addDays(previous.value, STRIP_DAYS)) {
        return previous.value;
      }
      return date < addDays(todayIso(), 3) ? todayIso() : addDays(date, -2);
    },
  });

  protected readonly days = computed(() => {
    const p = this.provider();
    if (!p) return [];
    const start = this.stripStart();
    return Array.from({ length: STRIP_DAYS }, (_, i) => {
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

  /** Offers parents can use now: shown in "Ponude", on slots, packages and in the total. */
  protected readonly liveOffers = computed(() => {
    const p = this.provider();
    return p ? this.offers.liveFor(p.id) : [];
  });

  protected readonly offerCards = computed(() => {
    const p = this.provider();
    if (!p) return [];
    const today = todayIso();
    // Only offers a few days around the chosen day: a parent planning for 17.12. doesn't need 23.11.
    const from = addDays(this.date(), -OFFER_NEAR_DAYS);
    const to = addDays(this.date(), OFFER_NEAR_DAYS);
    const near = (d: string) => d >= from && d <= to;
    const nearby = this.liveOffers().filter((o) =>
      o.kind === 'lastMinute'
        ? o.slots?.some((s) => near(s.date))
        : (!o.from || o.from <= to) && (!o.to || o.to >= from),
    );
    const cards = nearby.map((o) => ({
      offer: o,
      label: benefitLabel(o.benefit),
      title: o.kind === 'lastMinute' ? 'Slobodni termini ove nedelje' : o.title,
      text:
        o.kind === 'lastMinute'
          ? `${benefitText(o.benefit, p)}, samo za ove termine`
          : benefitText(o.benefit, p),
      scope: o.kind === 'special' ? `${scopeText(o, p)} · ${periodText(o, today)}` : '',
      slots: (o.slots ?? [])
        .filter((s) => near(s.date))
        .map((s) => ({
          ...s,
          end: p.schedule[weekday(s.date)]?.find((t) => t.start === s.start)?.end,
        })),
    }));
    // Last-minute offers with the same discount read as one offer to a parent: one card, all slots.
    const merged: typeof cards = [];
    for (const c of cards) {
      const same = merged.find(
        (m) =>
          c.offer.kind === 'lastMinute' && m.offer.kind === 'lastMinute' && m.label === c.label,
      );
      if (!same) merged.push({ ...c, slots: [...c.slots] });
      else
        same.slots = [...same.slots, ...c.slots].sort((a, b) =>
          (a.date + a.start).localeCompare(b.date + b.start),
        );
    }
    return merged;
  });

  protected readonly slots = computed<SlotOption[]>(() => {
    const p = this.provider();
    if (!p) return [];
    const offers = this.liveOffers();
    return slotsFor(p, this.date(), this.store.availability()).map((s) => ({
      id: s.id,
      start: s.start,
      end: s.end,
      offer: s.status === 'free' ? this.label(slotOffer(offers, p.id, s.date, s.start)) : undefined,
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

  /** "U četvrtak isti paket 4.000 din jeftinije": only for a weekday birthday before the party. */
  protected readonly suggestion = computed(() => {
    const p = this.provider();
    return p
      ? weekdaySuggestion({
          provider: p,
          packageId: this.packageId(),
          kids: this.kids(),
          extraIds: this.extras(),
          offers: this.liveOffers(),
          data: this.store.availability(),
          birthday: this.birthday(),
          date: this.date(),
          start: this.selectedSlot()?.start,
        })
      : undefined;
  });

  protected readonly calendarAvailability = computed<Record<string, DayAvailability>>(() => {
    const p = this.provider();
    return p ? availabilityMap(p, todayIso(), 90, this.store.availability()) : {};
  });

  protected readonly pkg = computed(() => {
    const p = this.provider();
    return p ? packageOf(p, this.packageId()) : undefined;
  });
  /** With the best offer for the chosen day, slot and package. */
  protected readonly quote = computed(() => {
    const p = this.provider();
    return p
      ? quoteWithOffers(
          p,
          this.packageId(),
          this.kids(),
          this.extras(),
          this.liveOffers(),
          this.date(),
          this.selectedSlot()?.start,
        )
      : undefined;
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
      changeKids: formatUntilOpen(addDays(d, -p.deposit.changeKidsDays)),
      rest: (this.quote()?.total ?? 0) - p.deposit.amount,
    };
  });

  protected readonly marker = computed<MapMarker[]>(() => {
    const p = this.provider();
    return p ? [{ id: p.id, lat: p.lat, lng: p.lng, label: p.name, state: 'free' }] : [];
  });

  protected readonly faq = computed(() => {
    const p = this.provider();
    return p ? faqItems(p) : [];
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
      untracked(() => this.search.update({ kids }));
    });
  }

  protected din = formatDin;
  protected range = formatTimeRange;
  protected short = formatShort;
  protected on = formatOn;
  protected weekdayShort = weekdayShort;
  /** "U četvrtak 26.11." */
  protected onDay(iso: string) {
    const text = formatOn(iso).replace(',', '');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  protected dayMonth = formatDayMonth;
  protected reviewLabel(n: number) {
    return pluralSr(n, REVIEW_FORMS);
  }
  protected dayMonthGenitive = formatDayMonthGenitive;
  protected tel(phone: string) {
    return 'tel:' + phone.replace(/\s/g, '');
  }

  protected label(o: Offer | undefined): string | undefined {
    return o ? benefitLabel(o.benefit) : undefined;
  }

  /** A package-wide special offer on the chosen day: "−15%", and the price per child. */
  protected rulesOf = packageRules;

  /** The price on the chosen day (weekday when no day is chosen). */
  protected dayPrice(pk: PackageOption) {
    return packagePrice(pk, this.date());
  }

  /** "vikendom 18.000 din", or "radnim danima 15.000 din" when a weekend day is chosen. */
  protected otherDayPrice(pk: PackageOption) {
    if (!pk.weekendPrice || pk.weekendPrice === pk.price) return undefined;
    const unit = pk.pricing === 'perChild' ? ' po detetu' : '';
    return this.dayPrice(pk) === pk.weekendPrice
      ? `radnim danima ${formatDin(pk.price)}${unit}`
      : `vikendom ${formatDin(pk.weekendPrice)}${unit}`;
  }

  protected packageDeal(packageId: string) {
    const o = this.liveOffers().find(
      (x) =>
        x.kind === 'special' &&
        x.packageId === packageId &&
        covers(x, this.date(), undefined, packageId),
    );
    if (!o) return undefined;
    const pkg = this.provider()?.packages.find((x) => x.id === packageId);
    return {
      label: benefitLabel(o.benefit),
      price:
        pkg && o.benefit.type === 'percent'
          ? offerPackagePrice(packagePrice(pkg, this.date()), o.benefit)
          : undefined,
    };
  }

  /** A last-minute slot from "Ponude": pick that day and slot. */
  protected pickOfferSlot(s: OfferSlot) {
    const p = this.provider();
    if (!p) return;
    this.date.set(s.date);
    this.slotId.set(makeSlotId(p.id, s.date, s.start));
    document.getElementById('termini')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected useOffer(o: Offer) {
    if (o.packageId) this.packageId.set(o.packageId);
    document.getElementById('termini')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected pickSuggestion(s: WeekdaySuggestion) {
    this.pickOfferSlot({ date: s.date, start: s.start });
  }

  protected pickDay(iso: string) {
    this.date.set(iso);
    this.slotId.set(undefined);
  }

  protected openCalendar() {
    this.calendarDraft.set(this.date());
    this.calendarOpen.set(true);
  }

  protected showCalendarDay() {
    if (this.calendarDraft() !== this.date()) this.pickDay(this.calendarDraft());
    this.calendarOpen.set(false);
  }

  protected toggleExtra(id: string) {
    this.extras.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  protected choosePackage(id: string) {
    this.packageId.set(id);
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
        dodaci: this.extras().join(',') || undefined,
      },
    });
  }
}
