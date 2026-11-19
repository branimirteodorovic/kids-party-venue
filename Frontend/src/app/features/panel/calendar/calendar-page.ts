import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { OwnerApi } from '../../../core/api/owner-api';
import { OffersApi } from '../../../core/api/offers-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Chip } from '../../../shared/ui/chip/chip';
import { Checkbox } from '../../../shared/ui/form/checkbox';
import { MonthCalendar, DayAvailability } from '../../../shared/ui/form/month-calendar';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatTimeRange, pluralSr } from '../../../shared/util/format';
import {
  addDays,
  formatDayLong,
  formatDayMonth,
  formatShort,
  formatMonthYear,
  startOfWeek,
  todayIso,
  weekdayShort,
} from '../../../shared/util/dates';
import { OwnerSlot, ownerSlots, SLOT_LOOK } from './owner-slots';
import { availabilityMap } from '../../../core/domain/availability';
import {
  benefitLabel,
  slotOffer,
  isSlotOpen,
  lastMinuteDates,
  thisWeekend,
} from '../../../core/domain/offers';
import { Offer } from '../../../core/models';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { LastMinuteSheet, PickedSlot } from '../offers/last-minute-sheet';
import { OfferLock } from '../offers/offer-lock';

type View = 'day' | 'week';

const FREE_FORMS = { one: 'slobodan', few: 'slobodna', other: 'slobodnih' };
const SLOT_FORMS = { one: 'termin', few: 'termina', other: 'termina' };
const PERIOD_REASONS = ['Praznici', 'Godišnji odmor', 'Renoviranje', 'Drugo'];

/** /panel/kalendar — every slot with who's in it. Free slots are booked or closed with one tap, with Undo. */
@Component({
  selector: 'app-calendar-page',
  imports: [
    RouterLink,
    NgTemplateOutlet,
    Icon,
    Sheet,
    Chip,
    Checkbox,
    MonthCalendar,
    OfferBadge,
    LastMinuteSheet,
    OfferLock,
  ],
  templateUrl: './calendar-page.html',
})
export class CalendarPage {
  readonly zauzmi = input<string>();
  /** From the dashboard: "vikend" starts with this weekend's free slots picked. */
  readonly lastminute = input<string>();

  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(OwnerApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly offers = inject(OffersApi);

  protected readonly provider = this.session.activeProvider;
  protected readonly today = todayIso();
  protected readonly view = signal<View>('day');
  protected readonly date = signal(todayIso());
  protected readonly looks = SLOT_LOOK;
  protected readonly legend = Object.entries(SLOT_LOOK).map(([kind, look]) => ({ kind, ...look }));

  // Slot sheet
  protected readonly slotOpen = signal(false);
  protected readonly slot = signal<OwnerSlot | undefined>(undefined);
  protected readonly note = signal('');

  // Book sheet ("Zauzmi termin" from the dashboard)
  protected readonly bookOpen = signal(false);
  protected readonly bookDate = signal(todayIso());

  // Close period sheet
  protected readonly periodOpen = signal(false);
  protected readonly periodFrom = signal<string | undefined>(undefined);
  protected readonly periodTo = signal<string | undefined>(undefined);
  protected readonly periodReason = signal<string | undefined>('Praznici');
  protected readonly declinePending = signal(true);

  protected readonly week = computed(() => {
    const start = startOfWeek(this.date());
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  });
  protected readonly weekLabel = computed(() => {
    const w = this.week();
    const a = formatMonthYear(w[0]).split(' ')[0].toLowerCase();
    const b = formatMonthYear(w[6]).toLowerCase();
    return a === b.split(' ')[0] ? b : `${a} – ${b}`;
  });

  private data = computed(() => this.store.availability());

  protected readonly days = computed(() =>
    this.week().map((d) => {
      const slots = ownerSlots(this.provider(), d, this.data());
      return {
        date: d,
        slots,
        free: slots.filter((s) => s.kind === 'free').length,
        closed: !slots.length || slots.every((s) => s.kind === 'closed'),
      };
    }),
  );
  protected readonly daySlots = computed(() =>
    ownerSlots(this.provider(), this.date(), this.data()),
  );
  protected readonly dayFree = computed(
    () => this.daySlots().filter((s) => s.kind === 'free').length,
  );

  protected readonly monthAvailability = computed<Record<string, DayAvailability>>(() =>
    availabilityMap(this.provider(), addDays(this.today, -40), 160, this.data()),
  );

  protected readonly bookSlots = computed(() =>
    ownerSlots(this.provider(), this.bookDate(), this.data()),
  );

  protected readonly periodSummary = computed(() => {
    const from = this.periodFrom();
    const to = this.periodTo() ?? from;
    if (!from || !to) return undefined;
    const all: OwnerSlot[] = [];
    for (let d = from; d <= to; d = addDays(d, 1))
      all.push(...ownerSlots(this.provider(), d, this.data()));
    return {
      total: all.length,
      free: all.filter((s) => s.kind === 'free').length,
      pending: all.filter((s) => s.kind === 'inquiry'),
      confirmed: all.filter((s) => s.kind === 'booked' || s.kind === 'held'),
    };
  });

  // Last minute: pick open slots of the next 7 days, then set the discount.
  protected readonly canOffer = computed(() => this.offers.canUse(this.provider().id));
  protected readonly selecting = signal(false);
  protected readonly picked = signal<string[]>([]);
  protected readonly lmOpen = signal(false);
  /** Coming from the panel home's weekend card: only this weekend's days are listed at first. */
  protected readonly weekendOnly = signal(false);
  protected readonly lmSlots = signal<PickedSlot[]>([]);
  protected readonly lockOpen = signal(false);

  private readonly liveOffers = computed(() => this.offers.liveFor(this.provider().id));
  private readonly lastDay = addDays(this.today, lastMinuteDates(this.today).length - 1);

  /** Open slots from now to 6 days ahead, by day. */
  protected readonly windowDays = computed(() => {
    const now = new Date().toISOString();
    return lastMinuteDates(this.today)
      .map((date) => ({
        date,
        slots: ownerSlots(this.provider(), date, this.data()).filter(
          (s) => s.kind === 'free' && isSlotOpen(this.provider(), s, this.data(), now),
        ),
      }))
      .filter((d) => d.slots.length);
  });
  protected readonly shownDays = computed(() => {
    if (!this.weekendOnly()) return this.windowDays();
    const weekend = thisWeekend(this.today);
    return this.windowDays().filter((d) => weekend.includes(d.date));
  });
  protected readonly pickedLabel = computed(() => this.slotLabel(this.picked().length));
  protected readonly windowLabel = computed(() => this.short(this.lastDay));

  constructor() {
    effect(() => {
      const mode = this.lastminute();
      if (mode) {
        untracked(() => {
          const weekend = thisWeekend(this.today);
          this.startLastMinute(
            mode === 'vikend'
              ? this.windowDays()
                  .filter((d) => weekend.includes(d.date))
                  .flatMap((d) =>
                    d.slots.filter((s) => this.offerOf(s)?.kind !== 'lastMinute').map((s) => s.id),
                  )
              : [],
            mode === 'vikend',
          );
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
        });
      }
    });
    effect(() => {
      if (this.zauzmi()) {
        untracked(() => {
          this.bookDate.set(this.date());
          this.bookOpen.set(true);
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
        });
      }
    });
  }

  protected range = formatTimeRange;
  protected short = formatShort;
  protected long = formatDayLong;
  protected dm = formatDayMonth;
  protected wd = weekdayShort;
  protected freeLabel(n: number) {
    return pluralSr(n, FREE_FORMS);
  }
  protected slotLabel(n: number) {
    return pluralSr(n, SLOT_FORMS);
  }
  protected readonly reasons = PERIOD_REASONS;

  /** The offer parents see on this free slot: last minute, or a special by day and time. */
  protected offerOf(s: OwnerSlot): Offer | undefined {
    if (s.kind !== 'free') return undefined;
    return slotOffer(this.liveOffers(), this.provider().id, s.date, s.start);
  }

  protected offerLabel(o: Offer) {
    return benefitLabel(o.benefit);
  }

  protected inWindow(s: OwnerSlot) {
    return this.windowDays().some((d) => d.slots.some((x) => x.id === s.id));
  }

  protected startLastMinute(preselect: string[] = [], weekendOnly = false) {
    if (!this.canOffer()) {
      this.lockOpen.set(true);
      return;
    }
    this.picked.set(preselect);
    this.weekendOnly.set(weekendOnly);
    this.selecting.set(true);
    this.slotOpen.set(false);
  }

  protected togglePick(id: string) {
    this.picked.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  protected openOfferSheet() {
    const ids = this.picked();
    this.lmSlots.set(
      this.windowDays()
        .flatMap((d) => d.slots)
        .filter((s) => ids.includes(s.id))
        .map((s) => ({ date: s.date, start: s.start, end: s.end })),
    );
    this.lmOpen.set(true);
  }

  /** From one slot's sheet: straight to the discount. */
  protected offerSlot(s: OwnerSlot) {
    if (!this.canOffer()) {
      this.slotOpen.set(false);
      this.lockOpen.set(true);
      return;
    }
    this.slotOpen.set(false);
    this.lmSlots.set([{ date: s.date, start: s.start, end: s.end }]);
    this.lmOpen.set(true);
  }

  protected afterPublish() {
    this.selecting.set(false);
    this.picked.set([]);
  }

  protected async removeFromOffer(s: OwnerSlot) {
    const offer = this.offerOf(s);
    if (offer?.kind !== 'lastMinute') return;
    const before = this.offers.snapshotAll();
    this.slotOpen.set(false);
    await this.offers.removeSlot(offer.id, { date: s.date, start: s.start });
    this.toast.show(`Termin ${this.range(s.start, s.end)} više nije u last minute ponudi.`, {
      undo: () => this.offers.restoreAll(before),
    });
  }

  protected lookOf(s: OwnerSlot) {
    return SLOT_LOOK[s.kind];
  }

  protected step(dir: number) {
    this.date.set(addDays(this.date(), dir * 7));
  }

  protected tap(s: OwnerSlot) {
    if (s.inquiry) {
      this.router.navigate(['/panel/upiti', s.inquiry.id]);
      return;
    }
    this.slot.set(s);
    this.note.set('');
    this.slotOpen.set(true);
  }

  protected book(kind: 'booked' | 'closed', s: OwnerSlot | undefined = this.slot()) {
    if (!s) return;
    const note =
      kind === 'booked'
        ? `Telefonom · ${this.note().trim() || 'bez beleške'}`
        : this.note().trim() || 'Zatvoreno';
    const id = this.api.block(this.provider().id, s.date, s.start, kind, note);
    this.slotOpen.set(false);
    this.bookOpen.set(false);
    this.toast.show(
      `${kind === 'booked' ? 'Zauzeto' : 'Zatvoreno'}: ${this.short(s.date)} ${this.range(s.start, s.end)}`,
      {
        undo: () => this.api.unblock(id),
      },
    );
  }

  protected release(s: OwnerSlot | undefined = this.slot()) {
    if (!s?.blockId) return;
    const before = this.api.snapshotBlocks();
    this.api.unblock(s.blockId);
    this.slotOpen.set(false);
    this.toast.show(`Termin ${this.range(s.start, s.end)} je ponovo slobodan.`, {
      undo: () => this.store.update((st) => (st.blocks = before)),
    });
  }

  protected openPeriod() {
    this.periodFrom.set(undefined);
    this.periodTo.set(undefined);
    this.periodOpen.set(true);
  }

  protected closePeriod() {
    const from = this.periodFrom();
    const to = this.periodTo() ?? from;
    const summary = this.periodSummary();
    if (!from || !to || !summary) return;
    const before = this.api.snapshotBlocks();
    const inquiriesBefore = structuredClone(this.store.inquiries());
    this.api.closePeriod(this.provider().id, from, to, this.periodReason() ?? 'Zatvoreno');
    if (this.declinePending()) {
      for (const s of summary.pending) {
        this.api.decline(
          s.inquiry!.id,
          'Ne radimo tog dana',
          `Žao nam je, ${this.short(s.date)} ne radimo (${(this.periodReason() ?? '').toLowerCase()}).`,
          false,
        );
      }
    }
    this.periodOpen.set(false);
    this.toast.show(`Zatvoreno ${this.slotLabel(summary.free)}: ${this.dm(from)}–${this.dm(to)}`, {
      undo: () =>
        this.store.update((st) => {
          st.blocks = before;
          st.inquiries = inquiriesBefore;
        }),
    });
  }
}
