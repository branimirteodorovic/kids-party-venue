import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { OwnerApi } from '../../../core/api/owner-api';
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

type View = 'day' | 'week';

const FREE_FORMS = { one: 'slobodan', few: 'slobodna', other: 'slobodnih' };
const SLOT_FORMS = { one: 'termin', few: 'termina', other: 'termina' };
const PERIOD_REASONS = ['Praznici', 'Godišnji odmor', 'Renoviranje', 'Drugo'];

/** /panel/kalendar — every slot with who's in it. Free slots are booked or closed with one tap, with Undo. */
@Component({
  selector: 'app-calendar-page',
  imports: [RouterLink, NgTemplateOutlet, Icon, Sheet, Chip, Checkbox, MonthCalendar],
  templateUrl: './calendar-page.html',
})
export class CalendarPage {
  readonly zauzmi = input<string>();

  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(OwnerApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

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

  constructor() {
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
