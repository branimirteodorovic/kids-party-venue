import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../../core/session';
import { SubscriptionApi } from '../../../core/api/subscription-api';
import { chance } from '../../../demo/seed/random';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { Banner } from '../../../shared/ui/feedback/banner';
import { addMonths, startOfMonth, todayIso } from '../../../shared/util/dates';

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
const GENITIVE = [
  'januara',
  'februara',
  'marta',
  'aprila',
  'maja',
  'juna',
  'jula',
  'avgusta',
  'septembra',
  'oktobra',
  'novembra',
  'decembra',
];
const SHORT = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];
/** Birthdays slow down in summer, when kids are at the seaside. */
const SEASON = [0.8, 0.85, 1, 1, 0.95, 0.8, 0.4, 0.95, 1.2, 1.15, 1.1, 1.25];

interface MonthStats {
  key: string;
  month: number;
  year: number;
  views: number;
  inquiries: number;
  bookings: number;
  partial: boolean;
}

/** /panel/statistika — views, inquiries and bookings by month. The numbers are generated per venue. */
@Component({
  selector: 'app-stats-page',
  imports: [RouterLink, Icon, Badge, Banner],
  template: `
    <div
      class="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 pt-5 pb-32 tablet:px-6 desktop:pt-8 desktop:pb-12"
    >
      <a
        routerLink="/panel/vise"
        class="inline-flex items-center gap-1 self-start font-semibold desktop:hidden"
        ><app-icon name="chevron-left" [size]="18" />Više</a
      >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h1 class="flex items-center gap-2 text-[28px] leading-9">
          Statistika <app-badge tone="primary">Pro</app-badge>
        </h1>
        <span class="hidden text-text-secondary desktop:inline">{{ provider().name }}</span>
      </div>
      @if (!isPro()) {
        <app-banner tone="warning" icon="lock" heading="Deo Pro plana">
          Ovo je primer za vaš profil. Sa Pro planom brojevi su vaši i osvežavaju se svaki dan.
          <a routerLink="/panel/pretplata" class="font-bold">Pogledajte Pro</a>
        </app-banner>
      }
      <div class="flex items-center gap-2 desktop:max-w-[420px]">
        <button
          type="button"
          aria-label="Prethodni mesec"
          class="flex size-11 items-center justify-center rounded-full border-[1.5px] border-border-strong bg-surface disabled:opacity-40"
          [disabled]="index() === 0"
          (click)="index.set(index() - 1)"
        >
          <app-icon name="chevron-left" [size]="20" />
        </button>
        <strong class="flex-1 text-center text-lg">{{ monthName(cur()) }} {{ cur().year }}.</strong>
        <button
          type="button"
          aria-label="Sledeći mesec"
          class="flex size-11 items-center justify-center rounded-full border-[1.5px] border-border-strong bg-surface disabled:opacity-40"
          [disabled]="index() >= history().length - 2"
          (click)="index.set(index() + 1)"
        >
          <app-icon name="chevron-right" [size]="20" />
        </button>
      </div>
      <div class="grid grid-cols-2 gap-2.5 desktop:grid-cols-4">
        @for (k of kpis(); track k.label) {
          <section
            class="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4"
            [attr.aria-label]="k.label"
          >
            <span class="flex items-center gap-2 font-bold text-ink-soft"
              ><app-icon [name]="k.icon" [size]="20" class="text-primary-600" />{{ k.label }}</span
            >
            <strong class="font-heading text-[30px] leading-[38px] font-extrabold tabular-nums">{{
              k.value
            }}</strong>
            <span class="flex flex-wrap items-baseline gap-1.5">
              <span class="inline-flex items-center gap-1 font-bold" [class]="k.tone">
                <app-icon [name]="k.trendIcon" [size]="16" />{{ k.trend }}
              </span>
              <span class="text-[13px] text-text-muted">({{ k.before }})</span>
            </span>
            <span class="text-[13px] text-text-muted">{{ k.note }}</span>
          </section>
        }
      </div>
      <div class="grid gap-4 desktop:grid-cols-[minmax(0,1fr)_380px] desktop:items-start">
        <div class="flex flex-col gap-4">
          <section class="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h2 class="text-lg">Upiti po mesecima</h2>
              @if (current().partial) {
                <span class="text-[13px] text-text-muted"
                  >* {{ monthName(current()) }} do danas</span
                >
              }
            </div>
            <ol
              class="flex items-end gap-2.5 border-b-2 border-border"
              [attr.aria-label]="chartLabel()"
            >
              @for (m of chart(); track m.key) {
                @let on = m.key === cur().key;
                <li class="flex h-[190px] flex-1 flex-col items-center justify-end gap-1.5">
                  <strong
                    class="text-[15px] tabular-nums"
                    [class]="on ? 'text-primary-800' : 'text-ink-soft'"
                    >{{ m.inquiries }}</strong
                  >
                  <span
                    class="w-full max-w-10 rounded-t-md"
                    [class]="m.partial ? 'partial' : on ? 'bg-primary-600' : 'bg-primary-200'"
                    [style.height.px]="barHeight(m)"
                  ></span>
                  <span
                    class="text-sm"
                    [class]="on ? 'font-bold text-ink' : 'font-semibold text-text-secondary'"
                    >{{ short(m) }}{{ m.partial ? '*' : '' }}</span
                  >
                </li>
              }
            </ol>
            <span class="text-sm text-text-secondary">{{ chartNote() }}</span>
          </section>
          <section
            class="flex flex-col rounded-lg border border-border bg-surface px-4 pt-1 pb-2.5"
          >
            <h2 class="mt-3 mb-1 text-lg">Odakle dolaze pregledi</h2>
            <ul>
              @for (s of sources(); track s.label) {
                <li
                  class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-surface-sunken py-2"
                >
                  <span>{{ s.label }}</span
                  ><strong class="tabular-nums">{{ s.value }}</strong>
                  <span class="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-sunken"
                    ><span class="block h-1.5 bg-primary-400" [style.width.%]="s.share"></span
                  ></span>
                </li>
              }
            </ul>
            <a
              routerLink="/panel/kalendar-za-sajt"
              class="inline-flex min-h-11 items-center gap-1.5 font-bold"
              ><app-icon name="code" [size]="18" />Dodajte kalendar na svoj sajt</a
            >
          </section>
        </div>
        <section class="flex flex-col rounded-lg border border-border bg-surface px-4 pt-1 pb-1.5">
          <h2 class="mt-3 mb-1 text-lg">Šta vidimo</h2>
          <ul>
            @for (h of hints(); track h.icon) {
              <li class="flex gap-3 border-t border-surface-sunken py-3 leading-[23px]">
                <span
                  class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-warning-bg text-warning-fg"
                  ><app-icon [name]="h.icon" [size]="20"
                /></span>
                <span
                  >{{ h.before }}<strong>{{ h.strong }}</strong
                  >{{ h.after }}</span
                >
              </li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
  styles: `
    .partial {
      background: repeating-linear-gradient(
        135deg,
        var(--color-primary-100) 0 6px,
        var(--color-primary-50) 6px 12px
      );
      border: 2px dashed var(--color-primary-400);
    }
  `,
})
export class StatsPage {
  private readonly session = inject(SessionService);
  private readonly subscription = inject(SubscriptionApi);

  protected readonly provider = this.session.activeProvider;
  protected readonly isPro = computed(() => this.subscription.current().plan !== 'free');

  /** Six full months and the current one so far, oldest first. */
  protected readonly history = computed<MonthStats[]>(() => {
    const p = this.provider();
    const today = todayIso();
    const thisMonth = startOfMonth(today);
    const base = 14 + Math.round(chance(`${p.id}|base`) * 10);
    return Array.from({ length: 7 }, (_, i) => {
      const first = addMonths(thisMonth, i - 6);
      const month = Number(first.slice(5, 7)) - 1;
      const partial = i === 6;
      const progress = partial ? Number(today.slice(8, 10)) / 30 : 1;
      const growth = 1 + i * 0.06;
      const noise = 0.85 + chance(`${p.id}|${first}`) * 0.3;
      const inquiries = Math.max(1, Math.round(base * SEASON[month] * growth * noise * progress));
      const views = Math.round(inquiries * (36 + chance(`${p.id}|${first}|v`) * 6));
      const bookings = Math.round(inquiries * (0.38 + chance(`${p.id}|${first}|b`) * 0.1));
      return {
        key: first,
        month,
        year: Number(first.slice(0, 4)),
        views,
        inquiries,
        bookings,
        partial,
      };
    });
  });

  /** The month on screen: the last full month by default. */
  protected readonly index = signal(5);
  protected readonly cur = computed(() => this.history()[this.index()]);
  protected readonly prev = computed(() => this.history()[Math.max(0, this.index() - 1)]);
  protected readonly current = computed(() => this.history()[6]);
  protected readonly chart = computed(() => this.history().slice(1));

  protected readonly kpis = computed(() => {
    const c = this.cur();
    const p = this.prev();
    const since = `od ${this.monthGen(p)}`;
    const rate = (m: MonthStats) => Math.round((m.bookings / m.inquiries) * 100);
    const trend = (now: number, before: number, suffix = '%') => {
      const diff = before ? Math.round(((now - before) / before) * 100) : 0;
      if (Math.abs(diff) < 2)
        return {
          trend: `isto kao ${this.monthName(p)}`,
          trendIcon: 'equal',
          tone: 'text-text-secondary',
        };
      return diff > 0
        ? { trend: `+${diff}${suffix} ${since}`, trendIcon: 'arrow-up', tone: 'text-success-fg' }
        : { trend: `${diff}${suffix} ${since}`, trendIcon: 'arrow-down', tone: 'text-danger-fg' };
    };
    const rateNow = rate(c);
    const rateBefore = rate(p);
    const rateDiff = rateNow - rateBefore;
    return [
      {
        label: 'Pregledi profila',
        icon: 'eye',
        value: c.views.toLocaleString('de-DE'),
        before: `bilo ${p.views.toLocaleString('de-DE')}`,
        note: 'koliko puta su roditelji otvorili vaš profil',
        ...trend(c.views, p.views),
      },
      {
        label: 'Upiti',
        icon: 'send',
        value: `${c.inquiries}`,
        before: `bilo ${p.inquiries}`,
        note: 'roditelji koji su vam poslali upit',
        ...trend(c.inquiries, p.inquiries),
      },
      {
        label: 'Rezervacije',
        icon: 'check',
        value: `${c.bookings}`,
        before: `bilo ${p.bookings}`,
        note: 'upiti sa uplaćenom kaparom',
        ...trend(c.bookings, p.bookings),
      },
      {
        label: 'Od upita do rezervacije',
        icon: 'circle-check',
        value: `${rateNow}%`,
        before: `${rateBefore}%`,
        note: `${c.bookings} od ${c.inquiries} upita`,
        ...(Math.abs(rateDiff) < 2
          ? {
              trend: `isto kao ${this.monthName(p)}`,
              trendIcon: 'equal',
              tone: 'text-text-secondary',
            }
          : rateDiff > 0
            ? { trend: `+${rateDiff} poena`, trendIcon: 'arrow-up', tone: 'text-success-fg' }
            : { trend: `${rateDiff} poena`, trendIcon: 'arrow-down', tone: 'text-danger-fg' }),
      },
    ];
  });

  private readonly maxInquiries = computed(() => Math.max(...this.chart().map((m) => m.inquiries)));

  protected barHeight(m: MonthStats): number {
    return Math.max(8, Math.round((m.inquiries / this.maxInquiries()) * 150));
  }

  protected readonly chartLabel = computed(
    () =>
      'Upiti: ' +
      this.chart()
        .map((m) => `${this.monthName(m)} ${m.inquiries}`)
        .join(', '),
  );

  protected readonly chartNote = computed(() => {
    const full = this.chart().filter((m) => !m.partial);
    const best = full.reduce((a, b) => (b.inquiries >= a.inquiries ? b : a));
    const july = full.find((m) => m.month === 6);
    const name = this.monthName(best);
    const first = `${name[0].toUpperCase()}${name.slice(1)} je vaš najbolji mesec do sada.`;
    return july ? `${first} Jul je uvek tih — deca su na moru.` : first;
  });

  protected readonly sources = computed(() => {
    const v = this.cur().views;
    const shares = [0.68, 0.14, 0.09];
    const values = shares.map((s) => Math.round(v * s));
    values.push(v - values.reduce((a, b) => a + b, 0));
    const labels = [
      'Pretraga na Slavljenik.rs',
      'Kalendar na vašem sajtu',
      'Link sa Instagrama',
      'Ostalo',
    ];
    return labels.map((label, i) => ({
      label,
      value: values[i].toLocaleString('de-DE'),
      share: Math.round((values[i] / v) * 100),
    }));
  });

  protected readonly hints = computed(() => {
    const c = this.cur();
    const saturday = Math.round(c.inquiries * 0.56);
    const grew = c.views > this.prev().views;
    return [
      {
        icon: 'calendar-days',
        before: 'Najviše upita stiže za ',
        strong: 'subotu posle podne',
        after: ` — ${saturday} od ${c.inquiries}. Proverite da li su te subote već pune.`,
      },
      {
        icon: 'lightbulb',
        before: 'Nedelja pre podne je najčešće slobodna. Probajte niži paket za taj termin.',
        strong: '',
        after: '',
      },
      grew
        ? {
            icon: 'image',
            before: `Pregledi su porasli posle novih slika 12.${c.month + 1}. Slike prostora sa dekoracijom se najviše otvaraju.`,
            strong: '',
            after: '',
          }
        : {
            icon: 'image',
            before: 'Pregledi su malo pali. Nove slike sa proslava obično vrate interesovanje.',
            strong: '',
            after: '',
          },
    ];
  });

  protected monthName(m: MonthStats): string {
    return MONTHS[m.month];
  }

  protected short(m: MonthStats): string {
    return SHORT[m.month];
  }

  /** "avgusta", for "od avgusta" */
  private monthGen(m: MonthStats): string {
    return GENITIVE[m.month];
  }
}
