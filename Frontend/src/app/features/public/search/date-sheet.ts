import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { MonthCalendar, DayAvailability } from '../../../shared/ui/form/month-calendar';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { DemoStore } from '../../../demo/demo-store';
import { TimeOfDay, TIME_OF_DAY, freeSlots } from '../../../core/domain/availability';
import {
  addDays,
  formatDayMonth,
  formatWeekdayDayMonth,
  nextWeekday,
  todayIso,
} from '../../../shared/util/dates';
import { weekendLabel } from './search-state';
import { BirthdayField } from './birthday-field';
import { partyDateFor } from '../../../core/domain/birthday';

export interface DateChoice {
  date: string;
  dateTo?: string;
  time: TimeOfDay;
  birthday?: string;
}

/** "Kada je proslava?" The child's birthday, one day or a few days, and the part of the day. */
@Component({
  selector: 'app-date-sheet',
  imports: [Sheet, MonthCalendar, Icon, Chip, BirthdayField],
  template: `
    <app-sheet [(open)]="open" heading="Kada je proslava?" variant="bottom">
      <div class="flex flex-col gap-2 desktop:gap-3">
        <app-birthday-field
          labelId="date-sheet-birthday"
          [value]="birthday()"
          (valueChange)="setBirthday($event)"
        />
        <span class="pt-2 font-semibold">Dan proslave</span>
        <div
          role="radiogroup"
          aria-label="Jedan dan ili više dana"
          class="grid grid-cols-2 gap-1 rounded-[14px] bg-surface-sunken p-1 tablet:max-w-[300px]"
        >
          @for (m of modes; track m.id) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="mode() === m.id"
              class="flex h-11 items-center justify-center gap-1.5 rounded-[10px]"
              [class]="
                mode() === m.id
                  ? 'bg-surface font-bold text-primary-800 shadow-[0_1px_3px_rgb(31_27_24/0.15)]'
                  : 'font-semibold text-text-secondary'
              "
              (click)="setMode(m.id)"
            >
              @if (mode() === m.id) {
                <app-icon name="check" [size]="16" />
              }
              {{ m.label }}
            </button>
          }
        </div>
        <span class="text-caption text-text-muted">
          {{
            mode() === 'range'
              ? 'Dodirnite prvi i poslednji dan koji vam odgovara.'
              : 'Dodirnite dan proslave.'
          }}
        </span>
        <div class="flex flex-wrap gap-2">
          @for (w of weekends; track w) {
            <button
              appChip
              size="sm"
              [selected]="date() === w && dateTo() === plusOne(w)"
              (click)="pickWeekend(w)"
            >
              {{ weekendText(w) }}
            </button>
          }
        </div>
        <app-month-calendar
          [mode]="mode()"
          [(value)]="date"
          [(rangeEnd)]="dateTo"
          [availability]="availability()"
          [showLegend]="false"
        />
        <div class="flex flex-wrap gap-x-4 gap-y-1.5 text-caption text-text-secondary">
          <span class="flex items-center gap-1.5"
            ><span class="size-2 rounded-full bg-success-fg"></span>Ima slobodnih termina</span
          >
          <span class="flex items-center gap-1.5"
            ><span class="text-text-disabled line-through">21</span>Sve zauzeto</span
          >
        </div>
        <div role="radiogroup" aria-labelledby="date-sheet-time" class="flex flex-col gap-2 pt-2">
          <span id="date-sheet-time" class="font-semibold"
            >Deo dana <span class="font-normal text-text-muted">(nije obavezno)</span></span
          >
          <div class="grid grid-cols-4 gap-1.5">
            @for (t of times; track t.id) {
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="time() === t.id"
                class="h-12 rounded-md px-1 text-[15px] leading-[18px]"
                [class]="
                  time() === t.id
                    ? 'border-2 border-primary-600 bg-primary-50 font-bold text-primary-700'
                    : 'border-[1.5px] border-border-input bg-surface font-semibold hover:border-primary-600'
                "
                (click)="time.set(t.id)"
              >
                {{ t.label }}
              </button>
            }
          </div>
        </div>
      </div>
      <button
        sheetFooter
        type="button"
        class="h-14 w-full rounded-[14px] text-button font-bold"
        [class]="
          date() ? 'bg-primary-600 text-white hover:bg-primary-700' : 'bg-border text-disabled-fg'
        "
        [disabled]="!date()"
        (click)="apply()"
      >
        {{ confirmLabel() }}
      </button>
    </app-sheet>
  `,
})
export class DateSheet {
  readonly open = model(false);
  readonly initial = input<Partial<DateChoice>>({});
  readonly cityId = input('novi-sad');
  readonly picked = output<DateChoice>();

  private readonly store = inject(DemoStore);

  protected readonly modes = [
    { id: 'single' as const, label: 'Jedan dan' },
    { id: 'range' as const, label: 'Više dana' },
  ];
  protected readonly times = TIME_OF_DAY;
  protected readonly mode = signal<'single' | 'range'>('single');
  protected readonly date = signal<string | undefined>(undefined);
  protected readonly dateTo = signal<string | undefined>(undefined);
  protected readonly time = signal<TimeOfDay>('any');
  protected readonly birthday = signal<string | undefined>(undefined);

  private readonly firstSaturday = nextWeekday(todayIso(), 5, false);
  protected readonly weekends = [0, 7, 14].map((d) => addDays(this.firstSaturday, d));

  /** A day has a dot when at least one venue in the city has a free slot. */
  protected readonly availability = computed<Record<string, DayAvailability>>(() => {
    const data = this.store.availability();
    const venues = this.store
      .providers()
      .filter(
        (p) => p.category === 'venue' && p.status === 'published' && p.cityId === this.cityId(),
      );
    const result: Record<string, DayAvailability> = {};
    const today = todayIso();
    for (let i = 0; i < 70; i++) {
      const d = addDays(today, i);
      result[d] = venues.some((v) => freeSlots(v, d, data).length) ? 'free' : 'full';
    }
    return result;
  });

  protected readonly confirmLabel = computed(() => {
    const d = this.date();
    if (!d) return 'Izaberite dan';
    const end = this.dateTo();
    if (this.mode() === 'range' && end)
      return `Izaberi ${formatDayMonth(d)}–${formatDayMonth(end)}`;
    return `Izaberi ${formatWeekdayDayMonth(d)}`;
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        const init = untracked(this.initial);
        this.date.set(init.date ?? (init.birthday && partyDateFor(init.birthday)));
        this.dateTo.set(init.dateTo);
        this.time.set(init.time ?? 'any');
        this.mode.set(init.dateTo ? 'range' : 'single');
        this.birthday.set(init.birthday);
      }
    });
  }

  /** A new birthday moves the party to that day; the parent can still pick another. */
  protected setBirthday(birthday: string | undefined) {
    this.birthday.set(birthday);
    if (!birthday) return;
    this.setMode('single');
    this.date.set(partyDateFor(birthday));
  }

  protected setMode(mode: 'single' | 'range') {
    this.mode.set(mode);
    if (mode === 'single') this.dateTo.set(undefined);
  }

  protected plusOne(iso: string) {
    return addDays(iso, 1);
  }

  protected weekendText(saturday: string) {
    return weekendLabel(saturday);
  }

  protected pickWeekend(saturday: string) {
    this.mode.set('range');
    this.date.set(saturday);
    this.dateTo.set(addDays(saturday, 1));
  }

  protected apply() {
    const date = this.date();
    if (!date) return;
    this.picked.emit({
      date,
      dateTo: this.mode() === 'range' ? this.dateTo() : undefined,
      time: this.time(),
      birthday: this.birthday(),
    });
    this.open.set(false);
  }
}
