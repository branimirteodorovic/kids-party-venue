import { Component, computed, inject, input, linkedSignal, model } from '@angular/core';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { AccountApi, nextBirthday } from '../../../core/api/account-api';
import { birthdayFrom } from '../../../core/domain/birthday';
import { addDays, formatDayMonth, todayIso, weekdayShort } from '../../../shared/util/dates';

const MONTHS = [
  'januar',
  'februar',
  'mart',
  'april',
  'maj',
  'jun',
  'jul',
  'avgust',
  'septembar',
  'oktobar',
  'novembar',
  'decembar',
];

/** "Rođendan deteta": day and month only, or one tap on a child from the parent's account. */
@Component({
  selector: 'app-birthday-field',
  imports: [Icon, Chip],
  template: `
    <div class="flex flex-col gap-2">
      <span [id]="labelId()" class="font-semibold"
        >Rođendan deteta <span class="font-normal text-text-muted">(nije obavezno)</span></span
      >
      @if (kids().length) {
        <div class="flex flex-wrap gap-2">
          @for (k of kids(); track k.name) {
            <button appChip size="sm" [selected]="value() === k.date" (click)="value.set(k.date)">
              {{ k.name }} · {{ k.label }}
            </button>
          }
        </div>
      }
      <div class="grid grid-cols-[1fr_2fr] gap-2" role="group" [attr.aria-labelledby]="labelId()">
        <!-- Native selects: the phone's own picker, never cut off inside a sheet. -->
        <span class="relative">
          <select aria-label="Dan" [class]="selectClass" (change)="setDay(numberOf($event))">
            <option value="" [selected]="!day()">Dan</option>
            @for (d of days; track d) {
              <option [value]="d" [selected]="day() === d">{{ d }}.</option>
            }
          </select>
          <app-icon
            name="chevron-down"
            [size]="20"
            class="pointer-events-none absolute top-[18px] right-3"
          />
        </span>
        <span class="relative">
          <select aria-label="Mesec" [class]="selectClass" (change)="setMonth(numberOf($event))">
            <option value="" [selected]="!month()">Mesec</option>
            @for (m of months; track m; let i = $index) {
              <option [value]="i + 1" [selected]="month() === i + 1">{{ m }}</option>
            }
          </select>
          <app-icon
            name="chevron-down"
            [size]="20"
            class="pointer-events-none absolute top-[18px] right-3"
          />
        </span>
      </div>
      <span class="text-caption text-text-muted">
        @if (value(); as b) {
          Rođendan je {{ weekday(b) }} {{ dayMonth(b) }}
          <button
            type="button"
            class="font-semibold text-primary-600 hover:underline"
            (click)="clear()"
          >
            Ukloni
          </button>
        } @else {
          Ako je rođendan radnim danom, pokazaćemo i jeftinije termine do dana proslave.
        }
      </span>
    </div>
  `,
})
export class BirthdayField {
  readonly value = model<string | undefined>();
  readonly labelId = input('birthday-label');

  private readonly account = inject(AccountApi);

  protected readonly days = Array.from({ length: 31 }, (_, i) => i + 1);
  protected readonly months = MONTHS;
  protected readonly selectClass =
    'h-14 w-full appearance-none rounded-md border-[1.5px] border-border-input bg-surface pr-10 pl-4 text-body-lg focus:border-primary-600 focus:shadow-[0_0_0_0.5px_var(--color-primary-600)]';

  protected readonly day = linkedSignal<number | undefined>(() => {
    const v = this.value();
    return v ? Number(v.slice(8)) : undefined;
  });
  protected readonly month = linkedSignal<number | undefined>(() => {
    const v = this.value();
    return v ? Number(v.slice(5, 7)) : undefined;
  });

  /** The children on the parent's account, each on their next birthday. */
  protected readonly kids = computed(() =>
    (this.account.account()?.kids ?? []).map((k) => {
      const date = nextBirthday(k, addDays(todayIso(), -14)).date;
      return { name: k.name, date, label: formatDayMonth(date) };
    }),
  );

  protected weekday = weekdayShort;
  protected dayMonth = formatDayMonth;

  protected numberOf(event: Event): number | undefined {
    return Number((event.target as HTMLSelectElement).value) || undefined;
  }

  protected setDay(day: number | undefined) {
    this.day.set(day);
    this.emit();
  }

  protected setMonth(month: number | undefined) {
    this.month.set(month);
    this.emit();
  }

  protected clear() {
    this.value.set(undefined);
  }

  private emit() {
    const day = this.day();
    const month = this.month();
    if (day && month) this.value.set(birthdayFrom(day, month));
  }
}
