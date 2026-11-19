import {
  booleanAttribute,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';
import { SearchState, weekendLabel } from './search-state';
import { DateChoice, DateSheet } from './date-sheet';
import { CitySheet, DistrictSheet } from './place-sheets';
import { addDays, nextWeekday, todayIso } from '../../../shared/util/dates';

/**
 * The main search: three tap fields with sensible defaults (Kada? Koliko dece? Gde?) and "Pronađi".
 * Stacked on a phone, one row on desktop.
 */
@Component({
  selector: 'app-search-form',
  imports: [Icon, DateSheet, DistrictSheet, CitySheet],
  template: `
    <form
      role="search"
      aria-label="Pretraga rođendaonica"
      class="flex flex-col rounded-[20px] border border-border bg-surface px-3 pt-2 pb-3 shadow-raised desktop:rounded-[28px] desktop:p-3 desktop:shadow-[0_1px_2px_rgb(31_27_24/0.06),0_12px_32px_rgb(31_27_24/0.1)]"
      (submit)="search($event)"
    >
      <div
        class="flex flex-col desktop:flex-row desktop:flex-wrap desktop:items-stretch desktop:gap-2"
      >
        <!-- Kada? -->
        <div class="flex flex-col desktop:flex-[1_1_220px]">
          <button
            type="button"
            class="flex min-h-16 items-center gap-3 px-1 text-left desktop:min-h-[76px] desktop:rounded-[20px] desktop:px-[18px]"
            [class]="
              when().date
                ? 'desktop:border-2 desktop:border-primary-600 desktop:shadow-[0_0_0_4px_var(--color-primary-100)]'
                : 'desktop:bg-surface-muted'
            "
            (click)="dateOpen.set(true)"
          >
            <span
              class="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary-600 desktop:size-auto desktop:bg-transparent"
            >
              <app-icon name="calendar-days" [size]="24" />
            </span>
            <span class="flex flex-1 flex-col leading-[22px]">
              <span class="text-caption text-text-muted">Kada?</span>
              <span class="text-body-lg font-bold" [class.text-primary-600]="!when().date">{{
                state.whenLabel()
              }}</span>
            </span>
            <app-icon name="chevron-right" [size]="20" class="text-text-muted desktop:hidden" />
          </button>
          @if (!when().date) {
            <div
              class="flex [scrollbar-width:none] gap-2 overflow-x-auto px-1 pb-2 pl-14 desktop:hidden"
            >
              @for (w of weekends; track w) {
                <button
                  type="button"
                  class="h-10 shrink-0 rounded-full border-[1.5px] border-border-input bg-surface px-3 text-[15px] font-semibold whitespace-nowrap hover:border-primary-600"
                  (click)="pickWeekend(w)"
                >
                  {{ label(w) }}
                </button>
              }
            </div>
          }
        </div>
        <div class="mx-1 h-px bg-surface-sunken desktop:hidden"></div>

        <!-- Koliko dece? -->
        <div
          class="flex min-h-16 items-center gap-3 px-1 desktop:min-h-[76px] desktop:flex-[1_1_220px] desktop:justify-between desktop:rounded-[20px] desktop:bg-surface-muted desktop:pr-2.5 desktop:pl-[18px]"
        >
          <span class="flex flex-1 items-center gap-3">
            <span
              class="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary-600 desktop:size-auto desktop:bg-transparent"
            >
              <app-icon name="users" [size]="24" />
            </span>
            <span [id]="kidsId" class="text-caption text-text-muted">Koliko dece?</span>
          </span>
          <span role="group" [attr.aria-labelledby]="kidsId" class="flex items-center">
            <button
              type="button"
              [class]="stepBtn"
              aria-label="Manje dece"
              [disabled]="kids() <= 1"
              (click)="setKids(kids() - 1)"
            >
              <app-icon name="minus" [size]="20" />
            </button>
            <span
              class="min-w-12 text-center font-heading text-2xl font-extrabold tabular-nums"
              aria-live="polite"
              >{{ kids() }}</span
            >
            <button
              type="button"
              [class]="stepBtn"
              aria-label="Više dece"
              [disabled]="kids() >= 60"
              (click)="setKids(kids() + 1)"
            >
              <app-icon name="plus" [size]="20" />
            </button>
          </span>
        </div>
        <div class="mx-1 h-px bg-surface-sunken desktop:hidden"></div>

        <!-- Gde? -->
        <div
          role="group"
          aria-label="Gde?"
          class="flex min-h-16 items-center gap-3 px-1 desktop:min-h-[76px] desktop:flex-[1_1_220px] desktop:rounded-[20px] desktop:bg-surface-muted desktop:px-[18px]"
        >
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary-600 desktop:size-auto desktop:bg-transparent"
          >
            <app-icon name="map-pin" [size]="24" />
          </span>
          <span class="flex flex-1 flex-col gap-1 leading-[22px]">
            <span class="text-caption text-text-muted">Gde?</span>
            <span class="flex flex-wrap items-center gap-2">
              @if (state.openCities().length > 1) {
                <button
                  type="button"
                  class="inline-flex items-center gap-0.5 text-body-lg font-bold underline-offset-4 hover:underline"
                  aria-haspopup="dialog"
                  (click)="cityOpen.set(true)"
                >
                  {{ state.city().name }}<app-icon name="chevron-down" [size]="18" />
                </button>
              } @else {
                <span class="text-body-lg font-bold">{{ state.city().name }}</span>
              }
              @if (state.city().districts.length) {
                <span aria-hidden="true" class="text-border-input">·</span>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  [attr.aria-label]="'Kvart: ' + state.whereLabel()"
                  class="inline-flex h-10 items-center gap-0.5 rounded-full border-[1.5px] border-primary-200 bg-surface pr-2 pl-3 font-bold whitespace-nowrap text-primary-800 hover:bg-primary-50"
                  (click)="districtOpen.set(true)"
                >
                  {{ state.whereLabel() }}<app-icon name="chevron-down" [size]="18" />
                </button>
              }
            </span>
          </span>
        </div>

        @if (!when().date && showHint()) {
          <span
            [id]="hintId"
            class="flex items-center gap-1.5 px-1 pt-1 text-caption text-text-secondary desktop:hidden"
          >
            <app-icon name="info" [size]="16" class="text-info-fg" />Izaberite dan ili vikend da
            biste pretražili.
          </span>
        }
        <button
          type="submit"
          [attr.aria-disabled]="!when().date || null"
          [attr.aria-describedby]="!when().date ? hintId : null"
          class="mt-1.5 flex h-14 items-center justify-center gap-2.5 rounded-[14px] text-button font-bold desktop:mt-0 desktop:min-h-[76px] desktop:flex-[0_1_200px] desktop:rounded-[20px] desktop:px-8 desktop:text-xl"
          [class]="
            when().date
              ? 'bg-primary-600 text-white hover:bg-primary-700'
              : 'bg-border text-disabled-fg desktop:bg-primary-600 desktop:text-white'
          "
        >
          <app-icon name="search" [size]="22" />Pronađi
        </button>
      </div>
    </form>

    <app-date-sheet
      [(open)]="dateOpen"
      [initial]="when()"
      [cityId]="state.city().id"
      (picked)="pickDate($event)"
    />
    <app-district-sheet
      [(open)]="districtOpen"
      [city]="state.city()"
      [selected]="state.criteria().districtIds"
      (picked)="state.update({ districtIds: $event })"
    />
    <app-city-sheet
      [(open)]="cityOpen"
      [selected]="state.city().id"
      (picked)="state.update({ cityId: $event, districtIds: [] })"
    />
  `,
})
export class SearchForm {
  readonly showHint = input(true);
  /** Submit stays on the page (e.g. "Izmeni pretragu" in results). */
  readonly inline = input(false, { transform: booleanAttribute });
  readonly submitted = output<void>();

  protected readonly state = inject(SearchState);
  private readonly router = inject(Router);

  protected readonly dateOpen = signal(false);
  protected readonly districtOpen = signal(false);
  protected readonly cityOpen = signal(false);
  protected readonly kidsId = 'search-kids';
  protected readonly hintId = 'search-hint';

  protected readonly when = computed(() => {
    const c = this.state.criteria();
    return { date: c.date, dateTo: c.dateTo, time: c.time, birthday: c.birthday };
  });
  protected readonly kids = computed(() => this.state.criteria().kids);

  private readonly firstSaturday = nextWeekday(todayIso(), 5, false);
  protected readonly weekends = [0, 7, 14].map((d) => addDays(this.firstSaturday, d));

  protected readonly stepBtn =
    'flex size-12 items-center justify-center rounded-full border-2 border-primary-200 bg-surface text-primary-700 hover:bg-primary-50 disabled:border-border disabled:text-text-disabled';

  protected label(saturday: string) {
    return weekendLabel(saturday);
  }

  protected setKids(n: number) {
    this.state.update({ kids: n });
  }

  protected pickWeekend(saturday: string) {
    this.state.update({ date: saturday, dateTo: addDays(saturday, 1) });
  }

  protected pickDate(choice: DateChoice) {
    this.state.update({
      date: choice.date,
      dateTo: choice.dateTo,
      time: choice.time,
      birthday: choice.birthday,
    });
  }

  protected search(event: Event) {
    event.preventDefault();
    if (!this.when().date) {
      this.dateOpen.set(true);
      return;
    }
    this.submitted.emit();
    if (!this.inline()) {
      this.router.navigate(['/pretraga'], { queryParams: this.state.toQuery() });
    }
  }
}
