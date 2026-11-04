import { Component, computed, input, linkedSignal, model } from '@angular/core';
import { Icon } from '../icon/icon';
import {
  addDays,
  addMonths,
  daysInMonth,
  formatFull,
  formatMonthYear,
  startOfMonth,
  todayIso,
  weekday,
  WEEKDAYS_SHORT,
} from '../../util/dates';

/** "free" shows a dot, "full" is struck through. */
export type DayAvailability = 'free' | 'full' | 'closed';

interface Cell {
  iso: string;
  day: number;
  past: boolean;
  availability?: DayAvailability;
}

/** Month grid that starts on Monday. Days are 48 × 48; past days can't be picked. */
@Component({
  selector: 'app-month-calendar',
  imports: [Icon],
  template: `
    <div class="flex items-center justify-between">
      <button
        type="button"
        class="flex size-12 items-center justify-center rounded-full hover:bg-surface-sunken disabled:text-text-disabled"
        aria-label="Prethodni mesec"
        [disabled]="!canGoBack()"
        (click)="month.set(addMonths(month(), -1))"
      >
        <app-icon name="chevron-left" [size]="20" />
      </button>
      <strong class="text-body-lg" aria-live="polite">{{ title() }}</strong>
      <button
        type="button"
        class="flex size-12 items-center justify-center rounded-full hover:bg-surface-sunken"
        aria-label="Sledeći mesec"
        (click)="month.set(addMonths(month(), 1))"
      >
        <app-icon name="chevron-right" [size]="20" />
      </button>
    </div>
    <div
      class="grid grid-cols-7 gap-x-0.5 text-center text-caption font-semibold text-text-muted"
      aria-hidden="true"
    >
      @for (d of weekdays; track d) {
        <span>{{ d }}</span>
      }
    </div>
    <div class="grid grid-cols-7 gap-0.5">
      @for (cell of cells(); track $index) {
        @if (cell) {
          @let selected = cell.iso === value();
          @let full = cell.availability === 'full' || cell.availability === 'closed';
          <button
            type="button"
            class="flex h-12 flex-col items-center justify-center rounded-full"
            [class]="
              selected
                ? 'bg-primary-600 font-bold text-white'
                : cell.past
                  ? 'text-text-disabled'
                  : full
                    ? 'text-text-disabled line-through'
                    : cell.availability === 'free'
                      ? 'font-semibold hover:bg-primary-50'
                      : 'hover:bg-surface-sunken'
            "
            [disabled]="cell.past || (full && !allowFull())"
            [attr.aria-pressed]="selected"
            [attr.aria-label]="label(cell)"
            (click)="value.set(cell.iso)"
          >
            {{ cell.day }}
            @if (cell.availability === 'free' && !selected && !cell.past) {
              <span class="size-[5px] rounded-full bg-success-fg"></span>
            }
          </button>
        } @else {
          <span></span>
        }
      }
    </div>
    @if (showLegend()) {
      <div class="flex flex-wrap gap-4 pt-1 text-caption text-text-secondary">
        <span class="flex items-center gap-1.5"
          ><span class="size-2 rounded-full bg-success-fg"></span>Ima slobodnih termina</span
        >
        <span class="flex items-center gap-1.5"
          ><span class="text-text-disabled line-through">21</span>Sve zauzeto</span
        >
        <span class="flex items-center gap-1.5"
          ><span class="size-4 rounded-full bg-primary-600"></span>Izabrano</span
        >
      </div>
    }
  `,
  host: { class: 'flex flex-col gap-2' },
})
export class MonthCalendar {
  readonly value = model<string>();
  readonly availability = input<Record<string, DayAvailability>>({});
  readonly minDate = input(todayIso());
  readonly showLegend = input(true);
  /** The owner's calendar lets you open a full day. */
  readonly allowFull = input(false);

  protected readonly month = linkedSignal(() => startOfMonth(this.value() ?? this.minDate()));
  protected readonly weekdays = WEEKDAYS_SHORT;
  protected readonly addMonths = addMonths;

  protected readonly title = computed(() => formatMonthYear(this.month()));
  protected readonly canGoBack = computed(() => this.month() > startOfMonth(this.minDate()));

  protected readonly cells = computed<(Cell | null)[]>(() => {
    const first = this.month();
    const lead = weekday(first);
    const avail = this.availability();
    const min = this.minDate();
    const result: (Cell | null)[] = Array.from({ length: lead }, () => null);
    for (let i = 0; i < daysInMonth(first); i++) {
      const iso = addDays(first, i);
      result.push({ iso, day: i + 1, past: iso < min, availability: avail[iso] });
    }
    return result;
  });

  protected label(cell: Cell): string {
    const note =
      cell.availability === 'free'
        ? ', ima slobodnih termina'
        : cell.availability
          ? ', sve zauzeto'
          : '';
    return formatFull(cell.iso) + note;
  }
}
