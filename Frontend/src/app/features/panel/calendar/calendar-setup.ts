import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { DemoStore, newId } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { SlotTemplate, WeeklySchedule } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Toggle } from '../../../shared/ui/form/toggle';
import { Checkbox } from '../../../shared/ui/form/checkbox';
import { Chip } from '../../../shared/ui/chip/chip';
import { Illustration } from '../../../shared/ui/feedback/illustration';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatTimeRange, pluralSr } from '../../../shared/util/format';
import {
  addDays,
  formatDayLong,
  formatDayMonth,
  formatShort,
  formatUntil,
  startOfWeek,
  todayIso,
  weekday,
  WEEKDAYS_SHORT,
} from '../../../shared/util/dates';

type Step = 0 | 1 | 2 | 3;
type Busy = 'until' | 'few' | 'none';

const WEEKDAY_NAMES = ['ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota', 'nedelja'];
const WEEKDAY_EVENING: SlotTemplate[] = [
  { start: '17:00', end: '19:00' },
  { start: '19:00', end: '21:00' },
];
const WEEKEND_FULL: SlotTemplate[] = [
  { start: '10:00', end: '12:00' },
  { start: '12:30', end: '14:30' },
  { start: '15:00', end: '17:00' },
  { start: '17:00', end: '19:00' },
  { start: '19:00', end: '21:00' },
];
const PRESETS: { id: string; title: string; lines: string[]; schedule: WeeklySchedule }[] = [
  {
    id: 'all',
    title: 'Radnim danima i vikendom',
    lines: ['pon–pet 17–19 · 19–21', 'sub–ned 10–12 · 12:30–14:30 · 15–17 · 17–19 · 19–21'],
    schedule: [0, 1, 2, 3, 4, 5, 6].map((d) => (d < 5 ? WEEKDAY_EVENING : WEEKEND_FULL)),
  },
  {
    id: 'weekend',
    title: 'Samo vikendom',
    lines: ['sub–ned 10–12 · 12:30–14:30 · 15–17 · 17–19 · 19–21', 'pon–pet ne radite'],
    schedule: [0, 1, 2, 3, 4, 5, 6].map((d) => (d < 5 ? [] : WEEKEND_FULL)),
  },
];

const SLOT_FORMS = { one: 'termin', few: 'termina', other: 'termina' };

function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
function fromMinutes(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** /panel/kalendar/podesavanje — set up the calendar without entering parties one by one. */
@Component({
  selector: 'app-calendar-setup',
  imports: [RouterLink, NgTemplateOutlet, Icon, Sheet, Toggle, Checkbox, Chip, Illustration],
  templateUrl: './calendar-setup.html',
})
export class CalendarSetup {
  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly provider = this.session.activeProvider;
  protected readonly today = todayIso();
  protected readonly step = signal<Step>(0);
  protected readonly presets = PRESETS;
  protected readonly dayNames = WEEKDAY_NAMES;

  // Step 1
  protected readonly preset = signal<string>('all');
  protected readonly custom = signal(false);
  protected readonly schedule = signal<WeeklySchedule>(structuredClone(PRESETS[0].schedule));
  protected readonly newSlotDay = signal<number | undefined>(undefined);
  protected readonly newStart = signal('15:00');
  protected readonly newEnd = signal('17:00');
  protected readonly newForWeekdays = signal(false);

  // Step 2
  protected readonly busyMode = signal<Busy | undefined>(undefined);
  protected readonly untilDate = signal(addDays(this.today, 27));
  protected readonly busy = signal<Set<string>>(new Set());
  protected readonly weekStart = signal(startOfWeek(this.today));
  protected readonly openWeek = signal(0);

  // Step 3
  protected readonly previewDay = signal<string | undefined>(undefined);
  protected readonly saved = signal(false);

  protected readonly weekTotal = computed(() => this.schedule().reduce((n, d) => n + d.length, 0));
  protected readonly overlaps = computed(() =>
    this.schedule().map((slots) => {
      const sorted = [...slots].sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < sorted.length; i++) {
        if (toMinutes(sorted[i].start) < toMinutes(sorted[i - 1].end))
          return { a: sorted[i - 1], b: sorted[i] };
      }
      return undefined;
    }),
  );
  protected readonly firstOverlapDay = computed(() => this.overlaps().findIndex((o) => !!o));

  protected readonly untilOptions = computed(() => [
    addDays(this.today, 11),
    addDays(this.today, 26),
    addDays(this.today, 57),
  ]);

  /** Days of the 4-week window, with this schedule. */
  protected readonly windowDays = computed(() => {
    const end = this.busyMode() === 'until' ? this.untilDate() : addDays(this.today, 27);
    const days: { date: string; slots: SlotTemplate[] }[] = [];
    for (let d = this.today; d <= end; d = addDays(d, 1))
      days.push({ date: d, slots: this.schedule()[weekday(d)] });
    return days;
  });
  protected readonly weeks = computed(() => {
    const groups: { start: string; days: { date: string; slots: SlotTemplate[] }[] }[] = [];
    for (const day of this.windowDays()) {
      const ws = startOfWeek(day.date);
      let g = groups.find((x) => x.start === ws);
      if (!g) groups.push((g = { start: ws, days: [] }));
      g.days.push(day);
    }
    return groups;
  });

  protected readonly freeCount = computed(() => {
    let free = 0;
    for (const d of this.windowDays())
      for (const s of d.slots) if (!this.isBusy(d.date, s.start)) free++;
    return free;
  });
  protected readonly busyCount = computed(() => {
    let n = 0;
    for (const d of this.windowDays())
      for (const s of d.slots) if (this.isBusy(d.date, s.start)) n++;
    return n;
  });

  protected readonly previewCells = computed(() => {
    const start = startOfWeek(this.today);
    const end = addDays(this.today, 27);
    const cells: { date: string; inWindow: boolean; free: number; total: number }[] = [];
    for (let d = start; d <= end || weekday(d) !== 0; d = addDays(d, 1)) {
      const slots = this.schedule()[weekday(d)];
      const inWindow = d >= this.today && d <= end;
      cells.push({
        date: d,
        inWindow,
        free: slots.filter((s) => !this.isBusy(d, s.start)).length,
        total: slots.length,
      });
    }
    return cells;
  });

  protected range = formatTimeRange;
  protected short = formatShort;
  protected long = formatDayLong;
  protected dm = formatDayMonth;
  protected until = formatUntil;
  protected wdShort = WEEKDAYS_SHORT;
  protected slots(n: number) {
    return pluralSr(n, SLOT_FORMS);
  }

  // ── Step 1 ──────────────────────────────────────────────────────────
  protected choosePreset(id: string) {
    this.preset.set(id);
    this.custom.set(false);
    this.schedule.set(structuredClone(PRESETS.find((p) => p.id === id)!.schedule));
  }

  protected goCustom() {
    this.custom.set(true);
  }

  protected setWorking(day: number, on: boolean) {
    this.schedule.update((s) => {
      const copy = structuredClone(s);
      copy[day] = on ? structuredClone(day < 5 ? WEEKDAY_EVENING : WEEKEND_FULL) : [];
      return copy;
    });
  }

  protected removeSlot(day: number, start: string) {
    this.schedule.update((s) => {
      const copy = structuredClone(s);
      copy[day] = copy[day].filter((x) => x.start !== start);
      return copy;
    });
  }

  protected copyToWeekdays(day: number) {
    this.schedule.update((s) => s.map((slots, i) => (i < 5 ? structuredClone(s[day]) : slots)));
    this.toast.show('Kopirano na sve radne dane.');
  }

  protected sameAs(day: number): number | undefined {
    const key = JSON.stringify(this.schedule()[day]);
    for (let i = 0; i < day; i++) {
      if (this.schedule()[day].length && JSON.stringify(this.schedule()[i]) === key) return i;
    }
    return undefined;
  }

  protected fixOverlap(day: number) {
    const o = this.overlaps()[day];
    if (!o) return;
    const length = toMinutes(o.b.end) - toMinutes(o.b.start);
    this.schedule.update((s) => {
      const copy = structuredClone(s);
      const slot = copy[day].find((x) => x.start === o.b.start)!;
      slot.start = o.a.end;
      slot.end = fromMinutes(toMinutes(o.a.end) + length);
      return copy;
    });
  }

  protected openNewSlot(day: number) {
    const last = [...this.schedule()[day]].sort((a, b) => a.start.localeCompare(b.start)).at(-1);
    const start = last ? last.end : '15:00';
    this.newStart.set(start);
    this.newEnd.set(fromMinutes(toMinutes(start) + 120));
    this.newForWeekdays.set(false);
    this.newSlotDay.set(day);
  }

  protected shiftNew(which: 'start' | 'end', delta: number) {
    if (which === 'start') {
      const len = toMinutes(this.newEnd()) - toMinutes(this.newStart());
      const start = Math.min(Math.max(toMinutes(this.newStart()) + delta, 8 * 60), 22 * 60);
      this.newStart.set(fromMinutes(start));
      this.newEnd.set(fromMinutes(start + len));
    } else {
      const end = Math.max(toMinutes(this.newEnd()) + delta, toMinutes(this.newStart()) + 30);
      this.newEnd.set(fromMinutes(end));
    }
  }

  protected readonly newOverlap = computed(() => {
    const day = this.newSlotDay();
    if (day === undefined) return false;
    const s = toMinutes(this.newStart());
    const e = toMinutes(this.newEnd());
    return this.schedule()[day].some((x) => s < toMinutes(x.end) && e > toMinutes(x.start));
  });

  protected addSlot() {
    const day = this.newSlotDay();
    if (day === undefined) return;
    const slot = { start: this.newStart(), end: this.newEnd() };
    this.schedule.update((s) =>
      s.map((slots, i) =>
        i === day || (this.newForWeekdays() && i < 5 && day < 5)
          ? [...slots.filter((x) => x.start !== slot.start), slot].sort((a, b) =>
              a.start.localeCompare(b.start),
            )
          : slots,
      ),
    );
    this.newSlotDay.set(undefined);
  }

  // ── Step 2 ──────────────────────────────────────────────────────────
  protected key(date: string, start: string) {
    return `${date}|${start}`;
  }

  protected busySlot(date: string, start: string) {
    return this.isBusy(date, start);
  }

  protected weekdayOf(date: string) {
    return weekday(date);
  }

  protected isBusy(date: string, start: string) {
    return this.busy().has(this.key(date, start));
  }

  protected toggle(date: string, start: string) {
    const k = this.key(date, start);
    this.busy.update((set) => {
      const next = new Set(set);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  protected chooseBusy(mode: Busy) {
    this.busyMode.set(mode);
    if (mode === 'until') this.fillUntil(this.untilDate());
    if (mode === 'few') this.busy.set(this.existingBusy());
    if (mode === 'none') {
      this.busy.set(new Set());
      this.step.set(2);
    }
  }

  protected fillUntil(date: string) {
    this.untilDate.set(date);
    const set = new Set<string>();
    for (let d = this.today; d <= date; d = addDays(d, 1)) {
      for (const s of this.schedule()[weekday(d)]) set.add(this.key(d, s.start));
    }
    this.busy.set(set);
    this.openWeek.set(0);
  }

  protected weekFree(days: { date: string; slots: SlotTemplate[] }[]) {
    let n = 0;
    for (const d of days) for (const s of d.slots) if (!this.isBusy(d.date, s.start)) n++;
    return n;
  }

  /** Parties already in the calendar count as busy from the start. */
  private existingBusy(): Set<string> {
    const set = new Set<string>();
    for (const b of this.store.blocks()) {
      if (b.providerId === this.provider().id && b.start && b.kind === 'booked')
        set.add(this.key(b.date, b.start));
    }
    return set;
  }

  // ── Save ────────────────────────────────────────────────────────────
  protected save() {
    const p = this.provider();
    const end = addDays(this.today, 60);
    const busy = this.busy();
    this.store.update((s) => {
      const provider = s.providers.find((x) => x.id === p.id)!;
      provider.schedule = this.schedule();
      s.blocks = s.blocks.filter(
        (b) =>
          !(b.providerId === p.id && b.kind === 'booked' && b.date >= this.today && b.date <= end),
      );
      for (const k of busy) {
        const [date, start] = k.split('|');
        const taken = s.inquiries.some(
          (q) => q.providerId === p.id && q.date === date && q.start === start,
        );
        if (!taken)
          s.blocks.push({
            id: newId('b'),
            providerId: p.id,
            date,
            start,
            kind: 'booked',
            note: 'Telefonom · zauzeto',
          });
      }
    });
    this.saved.set(true);
    this.step.set(3);
  }

  protected next() {
    if (this.step() === 0 && this.firstOverlapDay() >= 0) return;
    this.step.set(Math.min(this.step() + 1, 2) as Step);
    window.scrollTo({ top: 0 });
  }

  protected back() {
    if (this.step() === 1 && this.busyMode() && this.busyMode() !== 'none') {
      this.busyMode.set(undefined);
      return;
    }
    if (this.step() > 0) this.step.set((this.step() - 1) as Step);
    else this.router.navigateByUrl('/panel/kalendar');
  }

  protected readonly fullSchedule = computed(() => `${this.slots(this.weekTotal())} nedeljno`);
}
