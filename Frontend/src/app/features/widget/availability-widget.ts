import { Component, computed, inject, input, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Provider } from '../../core/models';
import { DemoStore } from '../../demo/demo-store';
import { slotsFor } from '../../core/domain/availability';
import { Icon } from '../../shared/ui/icon/icon';
import { LogoMark } from '../../shared/ui/logo/logo';
import { Photo } from '../../shared/ui/media/photo';
import {
  addDays,
  addMonths,
  daysInMonth,
  formatDayLong,
  formatDayMonth,
  formatMonthYear,
  startOfMonth,
  startOfWeek,
  todayIso,
  weekday,
  weekdayShort,
  WEEKDAYS_SHORT,
} from '../../shared/util/dates';

export type WidgetMode = 'month' | 'week';

interface WidgetDay {
  date: string;
  day: number;
  free: number;
  past: boolean;
  closed: boolean;
}

/** The venue's free slots, as shown on the owner's own website or behind an Instagram link. */
@Component({
  selector: 'app-availability-widget',
  imports: [RouterLink, Icon, LogoMark, Photo],
  host: { class: 'block @container' },
  template: `
    @let p = provider();
    <div
      class="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-3 text-[15px] leading-[22px]"
    >
      <div class="flex items-center gap-2.5">
        <span class="size-10 shrink-0 overflow-hidden rounded-[10px]">
          @if (p.photos[0]) {
            <app-photo
              [photo]="p.photos[0]"
              [showLabel]="false"
              [showIcon]="false"
              class="size-full"
            />
          }
        </span>
        <span class="flex min-w-0 flex-1 flex-col leading-[19px]">
          <strong class="truncate text-base">{{ p.name }}</strong>
          <span class="inline-flex items-center gap-1 text-[13px] text-text-secondary"
            ><app-icon name="star" [size]="12" class="text-warning-icon" />{{ rating() }} ·
            {{ p.area }} · slobodni termini</span
          >
        </span>
      </div>
      @if (showTabs()) {
        <div role="tablist" class="grid grid-cols-2 rounded-[10px] bg-surface-sunken p-[3px]">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="mode() === 'month'"
            class="h-9 rounded-md text-sm"
            [class]="
              mode() === 'month' ? 'bg-surface font-bold' : 'font-semibold text-text-secondary'
            "
            (click)="mode.set('month')"
          >
            Mesec
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="mode() === 'week'"
            class="h-9 rounded-md text-sm"
            [class]="
              mode() === 'week' ? 'bg-surface font-bold' : 'font-semibold text-text-secondary'
            "
            (click)="mode.set('week')"
          >
            Nedelja
          </button>
        </div>
      }
      <div class="grid gap-3 @min-[720px]:grid-cols-[minmax(0,1fr)_280px] @min-[720px]:items-start">
        <div class="flex flex-col gap-2.5">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Ranije"
              class="flex size-10 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface disabled:opacity-40"
              [disabled]="!canGoBack()"
              (click)="shift(-1)"
            >
              <app-icon name="chevron-left" [size]="18" />
            </button>
            <strong class="flex-1 text-center">{{ title() }}</strong>
            <button
              type="button"
              aria-label="Kasnije"
              class="flex size-10 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface"
              (click)="shift(1)"
            >
              <app-icon name="chevron-right" [size]="18" />
            </button>
          </div>
          @if (mode() === 'month') {
            <div class="grid grid-cols-7 gap-[3px]">
              @for (d of weekdays; track d) {
                <span class="text-center text-[11px] font-bold text-text-muted">{{ d }}</span>
              }
              @for (pad of padding(); track $index) {
                <span></span>
              }
              @for (d of monthDays(); track d.date) {
                @if (d.free && !d.past) {
                  <button
                    type="button"
                    class="flex h-[42px] min-w-0 flex-col items-center justify-center rounded-md border leading-[14px] tabular-nums"
                    [class]="
                      d.date === selected()
                        ? 'border-2 border-primary-600 bg-primary-600 text-white'
                        : 'border-success-border bg-success-bg text-ink'
                    "
                    [attr.aria-pressed]="d.date === selected()"
                    [attr.aria-label]="dayLabel(d)"
                    (click)="selectDay(d.date)"
                  >
                    <strong class="text-[13px]">{{ d.day }}</strong>
                    <span
                      class="text-[10px] font-bold"
                      [class]="d.date === selected() ? 'text-white' : 'text-success-fg'"
                      >{{ d.free }} slob.</span
                    >
                  </button>
                } @else {
                  <span
                    class="flex h-[42px] flex-col items-center justify-center rounded-md leading-[14px] text-border-input tabular-nums"
                    [class.hatched]="!d.past"
                    [attr.aria-label]="dayLabel(d)"
                  >
                    <span class="text-[13px]" [class.line-through]="!d.past">{{ d.day }}</span>
                    @if (!d.past) {
                      <span class="text-[10px]">{{ d.closed ? 'ne radi' : 'puno' }}</span>
                    }
                  </span>
                }
              }
            </div>
            <div
              class="hidden items-center gap-4 text-[12px] text-text-secondary @min-[720px]:flex"
            >
              <span class="inline-flex items-center gap-1.5"
                ><span
                  class="size-3 rounded-[4px] border border-success-border bg-success-bg"
                ></span
                >ima slobodnih</span
              >
              <span class="inline-flex items-center gap-1.5"
                ><span class="hatched size-3 rounded-[4px]"></span>puno</span
              >
            </div>
          } @else {
            <ul class="flex flex-col">
              @for (d of weekDays(); track d.date) {
                <li class="flex items-center gap-2.5 border-t border-surface-sunken py-1.5">
                  <span class="w-[50px] shrink-0 leading-[18px] tabular-nums"
                    ><strong class="text-sm">{{ d.short }}</strong
                    ><br /><span class="text-[12px] text-text-muted">{{ d.dayMonth }}</span></span
                  >
                  <span class="flex flex-wrap gap-1">
                    @for (s of d.free; track s.start) {
                      @let on = d.date === selected() && s.start === start();
                      <button
                        type="button"
                        class="h-10 rounded-[10px] border-[1.5px] px-2.5 text-sm font-bold tabular-nums"
                        [class]="
                          on
                            ? 'border-primary-600 bg-primary-600 text-white'
                            : 'border-success-border bg-success-bg text-success-fg'
                        "
                        [attr.aria-pressed]="on"
                        (click)="pick(d.date, s.start)"
                      >
                        {{ s.label }}
                      </button>
                    } @empty {
                      <span class="inline-flex h-10 items-center text-[13px] text-disabled-fg">{{
                        d.past ? 'prošlo' : 'sve zauzeto'
                      }}</span>
                    }
                  </span>
                </li>
              }
            </ul>
            <span class="text-[13px] text-text-muted"
              >Prikazani su samo slobodni termini. Dodirnite termin pa „Pošalji upit“.</span
            >
          }
        </div>
        @if (mode() === 'month' || start()) {
          <div class="flex flex-col gap-2.5">
            @if (mode() === 'month') {
              @if (selected()) {
                <strong>{{ dayLong(selected()!) }}</strong>
                <div class="grid grid-cols-2 gap-1.5">
                  @for (s of daySlots(); track s.start) {
                    @if (s.status === 'free') {
                      @let on = s.start === start();
                      <button
                        type="button"
                        class="flex min-h-12 flex-col items-center justify-center rounded-[10px] border-[1.5px] text-[15px] leading-[18px] font-bold tabular-nums"
                        [class]="
                          on
                            ? 'border-primary-600 bg-primary-50 text-primary-800'
                            : 'border-border-input bg-surface'
                        "
                        [attr.aria-pressed]="on"
                        (click)="start.set(s.start)"
                      >
                        {{ s.start }}–{{ s.end }}
                        <span class="inline-flex items-center gap-[3px] text-[12px] text-success-fg"
                          ><app-icon name="circle-check" [size]="12" />slobodno</span
                        >
                      </button>
                    } @else {
                      <span
                        class="flex min-h-12 flex-col items-center justify-center rounded-[10px] bg-surface-sunken text-sm leading-[18px] text-disabled-fg tabular-nums"
                      >
                        <span class="line-through">{{ s.start }}–{{ s.end }}</span
                        ><span class="text-[12px]">zauzeto</span>
                      </span>
                    }
                  }
                </div>
              } @else {
                <span class="rounded-md bg-surface-muted p-3 text-sm text-text-secondary"
                  >Nema slobodnih termina ovog meseca. Pogledajte sledeći.</span
                >
              }
            }
            <a
              class="flex h-12 items-center justify-center gap-1.5 rounded-[12px] font-bold text-white no-underline hover:text-white"
              [class]="
                start()
                  ? 'bg-primary-600 hover:bg-primary-700'
                  : 'pointer-events-none bg-primary-300'
              "
              [routerLink]="['/upit', p.slug]"
              [queryParams]="{ datum: selected(), termin: start() }"
              target="_blank"
              [attr.aria-disabled]="!start()"
            >
              Pošalji upit <app-icon name="external-link" [size]="16" />
            </a>
            <span class="flex items-center justify-center gap-1.5 text-[12px] text-text-muted"
              ><app-logo-mark [size]="16" />preko Slavljenik.rs</span
            >
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .hatched {
      background: repeating-linear-gradient(
        135deg,
        var(--color-surface-muted) 0 5px,
        var(--color-surface-sunken) 5px 10px
      );
    }
  `,
})
export class AvailabilityWidget {
  readonly provider = input.required<Provider>();
  readonly mode = model<WidgetMode>('month');
  readonly showTabs = input(true);

  private readonly store = inject(DemoStore);
  private readonly today = todayIso();

  protected readonly weekdays = WEEKDAYS_SHORT;
  protected readonly month = signal(startOfMonth(this.today));
  protected readonly week = signal(startOfWeek(this.today));
  protected readonly picked = signal<string | undefined>(undefined);
  protected readonly start = signal<string | undefined>(undefined);

  protected readonly rating = computed(() => this.provider().rating.toFixed(1).replace('.', ','));

  protected readonly monthDays = computed<WidgetDay[]>(() => {
    const p = this.provider();
    const data = this.store.availability();
    const first = this.month();
    return Array.from({ length: daysInMonth(first) }, (_, i) => {
      const date = addDays(first, i);
      const slots = slotsFor(p, date, data);
      return {
        date,
        day: i + 1,
        free: slots.filter((s) => s.status === 'free').length,
        past: date < this.today,
        closed: !slots.length || slots.every((s) => s.status === 'closed'),
      };
    });
  });

  protected readonly padding = computed(() => Array.from({ length: weekday(this.month()) }));

  /** The picked day, or the first day of the month with a free slot. */
  protected readonly selected = computed(() => {
    const picked = this.picked();
    if (picked && picked.slice(0, 7) === this.month().slice(0, 7)) return picked;
    if (this.mode() === 'week' && picked) return picked;
    return this.monthDays().find((d) => d.free && !d.past)?.date;
  });

  protected readonly daySlots = computed(() => {
    const date = this.selected();
    return date ? slotsFor(this.provider(), date, this.store.availability()) : [];
  });

  protected readonly weekDays = computed(() => {
    const p = this.provider();
    const data = this.store.availability();
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(this.week(), i);
      const past = date < this.today;
      return {
        date,
        past,
        short: weekdayShort(date),
        dayMonth: formatDayMonth(date),
        free: past
          ? []
          : slotsFor(p, date, data)
              .filter((s) => s.status === 'free')
              .map((s) => ({
                start: s.start,
                label: `${s.start.slice(0, 2)}–${s.end.slice(0, 2)}`,
              })),
      };
    });
  });

  protected readonly title = computed(() => {
    if (this.mode() === 'month') return formatMonthYear(this.month()).toLowerCase();
    const from = this.week();
    const to = addDays(from, 6);
    const end = formatDayLong(to).split(', ')[1];
    return from.slice(5, 7) === to.slice(5, 7)
      ? `${Number(from.slice(8))}.–${end}`
      : `${formatDayMonth(from)}–${formatDayMonth(to)}`;
  });

  protected readonly canGoBack = computed(() =>
    this.mode() === 'month'
      ? this.month() > startOfMonth(this.today)
      : this.week() > startOfWeek(this.today),
  );

  protected shift(step: number) {
    if (this.mode() === 'month') this.month.update((m) => addMonths(m, step));
    else this.week.update((w) => addDays(w, step * 7));
    this.start.set(undefined);
  }

  protected selectDay(date: string) {
    this.picked.set(date);
    this.start.set(undefined);
  }

  protected pick(date: string, start: string) {
    this.picked.set(date);
    this.start.set(start);
  }

  protected dayLong = formatDayLong;

  protected dayLabel(d: WidgetDay): string {
    if (d.past) return `${formatDayMonth(d.date)}, prošlo`;
    if (d.free) return `${formatDayMonth(d.date)}, ${d.free} slobodno`;
    return `${formatDayMonth(d.date)}, ${d.closed ? 'ne radi' : 'puno'}`;
  }
}
