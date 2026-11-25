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
import { DemoStore } from '../../../demo/demo-store';
import { TimeOfDay, freeSlots } from '../../../core/domain/availability';
import { addDays, formatWeekdayDayMonth, todayIso } from '../../../shared/util/dates';
import { BirthdayField } from './birthday-field';
import { partyDateFor } from '../../../core/domain/birthday';

export interface DateChoice {
  date: string;
  time: TimeOfDay;
  birthday?: string;
}

/** "Kada je proslava?" The party day, then the child's birthday. */
@Component({
  selector: 'app-date-sheet',
  imports: [Sheet, MonthCalendar, BirthdayField],
  template: `
    <app-sheet [(open)]="open" heading="Kada je proslava?" variant="bottom">
      <div class="flex flex-col gap-2 desktop:gap-3">
        <app-month-calendar [(value)]="date" [availability]="availability()" [showLegend]="false" />
        <div class="flex flex-wrap gap-x-4 gap-y-1.5 text-caption text-text-secondary">
          <span class="flex items-center gap-1.5"
            ><span class="size-2 rounded-full bg-success-fg"></span>Ima slobodnih termina</span
          >
          <span class="flex items-center gap-1.5"
            ><span class="text-text-disabled line-through">21</span>Sve zauzeto</span
          >
        </div>
        <app-birthday-field
          class="mt-2 block border-t border-surface-sunken pt-4"
          labelId="date-sheet-birthday"
          [value]="birthday()"
          (valueChange)="setBirthday($event)"
        />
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

  protected readonly date = signal<string | undefined>(undefined);
  protected readonly birthday = signal<string | undefined>(undefined);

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
    return `Izaberi ${formatWeekdayDayMonth(d)}`;
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        const init = untracked(this.initial);
        this.date.set(init.date ?? (init.birthday && partyDateFor(init.birthday)));
        this.birthday.set(init.birthday);
      }
    });
  }

  /** A new birthday moves the party to that day; the parent can still pick another. */
  protected setBirthday(birthday: string | undefined) {
    this.birthday.set(birthday);
    if (!birthday) return;
    this.date.set(partyDateFor(birthday));
  }

  protected apply() {
    const date = this.date();
    if (!date) return;
    this.picked.emit({
      date,
      time: 'any',
      birthday: this.birthday(),
    });
    this.open.set(false);
  }
}
