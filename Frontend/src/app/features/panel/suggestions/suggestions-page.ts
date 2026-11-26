import { Component, computed, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../../core/session';
import { getsSuggestions, SubscriptionApi } from '../../../core/api/subscription-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { Chip } from '../../../shared/ui/chip/chip';
import {
  addDays,
  formatDayMonth,
  formatDayMonthGenitive,
  formatShort,
  startOfWeek,
  todayIso,
} from '../../../shared/util/dates';

type Topic = 'Termini' | 'Kalendar' | 'Uzrast' | 'Profil';
type DemoView = 'all' | 'none-new' | 'no-data';

interface Suggestion {
  topic: Topic;
  title: string;
  text: string;
  /** Weeks before this Monday. */
  weeksAgo: number;
  link: string;
  action: string;
}

const TOPIC: Record<Topic, { icon: string; box: string; fg: string }> = {
  Termini: { icon: 'clock', box: 'bg-primary-50 text-primary-600', fg: 'text-primary-600' },
  Kalendar: { icon: 'calendar-days', box: 'bg-info-bg text-info-fg', fg: 'text-info-fg' },
  Uzrast: { icon: 'baby', box: 'bg-[#FFF0E6] text-accent-700', fg: 'text-accent-700' },
  Profil: {
    icon: 'store',
    box: 'bg-surface-sunken text-text-secondary',
    fg: 'text-text-secondary',
  },
};

const NEW_STYLE = `
    .new {
      display: inline-flex;
      align-items: center;
      height: 24px;
      padding: 0 9px;
      border-radius: 999px;
      background: var(--color-accent-500);
      color: var(--color-ink);
      font-size: 13px;
      font-weight: 800;
    }
  `;

const MONTH_LOC = [
  'januaru',
  'februaru',
  'martu',
  'aprilu',
  'maju',
  'junu',
  'julu',
  'avgustu',
  'septembru',
  'oktobru',
  'novembru',
  'decembru',
];

/** One suggestion: topic, headline, the reason and where to act on it. */
@Component({
  selector: 'app-suggestion-card',
  imports: [RouterLink, Icon],
  host: { class: 'contents' },
  template: `
    @let m = meta();
    <div class="flex items-center gap-2.5">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-[12px]" [class]="m.box"
        ><app-icon [name]="m.icon" [size]="22"
      /></span>
      <span class="flex-1 text-sm font-bold" [class]="m.fg">{{ s().topic }}</span>
      @if (isNew()) {
        <span class="new">Novo</span>
      }
    </div>
    <h3 class="text-lg leading-[25px]">{{ s().title }}</h3>
    <p class="leading-[25px] text-ink-soft">{{ s().text }}</p>
    <div class="mt-0.5 flex flex-wrap items-center justify-between gap-3">
      <span class="text-sm text-text-muted tabular-nums">{{ date() }}</span>
      <a
        [routerLink]="s().link"
        class="inline-flex min-h-11 items-center gap-1 font-bold underline decoration-1 underline-offset-[3px]"
        >{{ s().action }}<app-icon name="arrow-right" [size]="16"
      /></a>
    </div>
  `,
  styles: NEW_STYLE,
})
export class SuggestionCard {
  readonly s = input.required<Suggestion>();
  readonly date = input.required<string>();
  readonly isNew = input(false);
  protected readonly meta = computed(() => TOPIC[this.s().topic]);
}

/** /panel/predlozi — weekly hints from what parents search for nearby. Never about prices or other venues. */
@Component({
  selector: 'app-suggestions-page',
  imports: [NgTemplateOutlet, RouterLink, Icon, Badge, Chip, SuggestionCard],
  template: `
    <div
      class="mx-auto flex w-full max-w-[1120px] flex-col gap-3 px-4 pt-5 pb-32 tablet:px-6 desktop:pt-8 desktop:pb-12"
    >
      <a
        routerLink="/panel/vise"
        class="inline-flex items-center gap-1 self-start font-semibold desktop:hidden"
        ><app-icon name="chevron-left" [size]="18" />Više</a
      >
      <div class="flex flex-col gap-1">
        <h1 class="flex items-center gap-2 text-[28px] leading-9">
          Predlozi <app-badge tone="primary">Pro</app-badge>
        </h1>
        <p class="text-ink-soft">Šta roditelji traže u vašem kvartu — jednom nedeljno, kratko.</p>
      </div>
      <div class="grid gap-4 desktop:grid-cols-[minmax(0,1fr)_340px] desktop:items-start">
        <div class="flex flex-col gap-3">
          <details
            class="rounded-[14px] bg-surface-muted px-3.5 pt-1 pb-2.5 desktop:hidden"
            [open]="view() === 'no-data'"
          >
            <summary class="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
              <app-icon name="info" [size]="18" class="text-primary-600" />Kako nastaju predlozi?
            </summary>
            <ng-container *ngTemplateOutlet="how" />
          </details>

          @if (!isPro()) {
            <article
              class="relative flex flex-col gap-2 overflow-hidden rounded-[18px] border border-border bg-surface p-4"
            >
              <div
                class="pointer-events-none flex flex-col gap-2 opacity-50 blur-[1.5px]"
                aria-hidden="true"
              >
                <app-suggestion-card [s]="sample()" [date]="monday(sample().weeksAgo)" />
              </div>
              <app-badge tone="accent" class="absolute top-3 right-3">Primer</app-badge>
            </article>
            <section
              class="flex flex-col gap-2 rounded-[18px] border-[1.5px] border-primary-200 bg-primary-50 p-4"
            >
              <h2 class="text-lg">
                {{ trial() ? 'Predlozi stižu uz plaćeni Pro plan' : 'Predlozi su deo Pro plana' }}
              </h2>
              <p class="text-ink-soft">
                Jednom nedeljno: šta roditelji u vašem kvartu traže — termini, uzrast, koliko
                unapred planiraju. Bez cena i bez poređenja sa drugima.
              </p>
              @if (trial()) {
                <p class="text-ink-soft">
                  U probnom periodu imate sve ostale Pro mogućnosti. Prvi predlozi stižu u
                  ponedeljak posle prve uplate.
                </p>
              }
              <span class="text-sm text-text-secondary"
                >Pro: 1.500 din mesečno, otkazujete kad hoćete.</span
              >
              <a
                routerLink="/panel/pretplata"
                class="flex h-12 items-center justify-center rounded-[12px] bg-primary-600 font-bold text-white no-underline hover:text-white"
                >{{ trial() ? 'Izaberi plan' : 'Pogledaj Pro plan' }}</a
              >
            </section>
          } @else if (view() === 'no-data') {
            <section
              class="flex flex-col items-center gap-2 rounded-[18px] border border-border bg-surface px-4 py-8 text-center"
            >
              <span
                class="flex size-14 items-center justify-center rounded-full bg-primary-50 text-primary-600"
                ><app-icon name="hourglass" [size]="28"
              /></span>
              <h2 class="text-lg">Još skupljamo podatke</h2>
              <p class="text-text-secondary">
                Prvi predlozi stižu kada bude dovoljno pretraga za vaš kvart. Javićemo vam u panelu.
              </p>
            </section>
          } @else {
            @for (group of groups(); track group.title) {
              <h2 class="mt-2 text-[15px] font-bold text-text-muted">{{ group.title }}</h2>
              @if (group.empty) {
                <p
                  class="rounded-[18px] border border-dashed border-border-strong bg-surface p-4 text-text-secondary"
                >
                  Ove nedelje nema novih predloga. Sledeći pregled: ponedeljak, {{ nextMonday() }}
                </p>
              }
              @if (group.result) {
                <article
                  class="flex items-start gap-3 rounded-[18px] border-[1.5px] border-success-border bg-success-bg px-4 py-3.5"
                >
                  <span
                    class="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-success-fg"
                    ><app-icon name="check" [size]="22"
                  /></span>
                  <span class="flex flex-1 flex-col gap-1">
                    <span class="flex items-center justify-between gap-2"
                      ><span class="text-sm font-bold text-success-fg">Kako je prošlo</span
                      ><span class="new">Novo</span></span
                    >
                    <strong class="text-[17px] leading-6"
                      >Novi termin nedeljom 10–12: 3 rezervacije u poslednjih 6 nedelja.</strong
                    >
                    <span class="text-[15px] text-ink-soft"
                      >Termin ste dodali posle predloga od {{ resultFrom() }}.</span
                    >
                    <span class="text-sm text-text-secondary tabular-nums">{{ monday(0) }}</span>
                  </span>
                </article>
              }
              @for (s of group.items; track s.title) {
                <article
                  class="flex flex-col gap-2 rounded-[18px] border border-border bg-surface p-4"
                >
                  <app-suggestion-card [s]="s" [isNew]="group.isNew" [date]="monday(s.weeksAgo)" />
                </article>
              }
            }
            <p class="py-2 text-center text-sm text-text-muted">To su svi predlozi do sada.</p>
          }
        </div>
        <aside class="hidden flex-col gap-3 desktop:flex">
          <section class="rounded-[14px] bg-surface-muted px-4 pt-3 pb-3">
            <h2 class="mb-1 flex items-center gap-2 text-base">
              <app-icon name="info" [size]="18" class="text-primary-600" />Kako nastaju predlozi?
            </h2>
            <ng-container *ngTemplateOutlet="how" />
          </section>
          <section class="rounded-[14px] border border-border bg-surface p-4">
            <h2 class="mb-2 text-base">O čemu su predlozi</h2>
            <ul class="flex flex-col gap-1.5 text-[15px]">
              <li><strong>Termini</strong> · kada roditelji slave</li>
              <li><strong>Kalendar</strong> · koliko unapred planiraju</li>
              <li><strong>Uzrast</strong> · za koje uzraste traže</li>
              <li><strong>Gosti</strong> · koliko dece i odraslih</li>
              <li><strong>Profil</strong> · šta proveravaju u profilu</li>
            </ul>
            <p class="mt-2 text-sm text-text-secondary">
              Nikad o cenama i nikad o drugim rođendaonicama.
            </p>
          </section>
        </aside>
      </div>
      @if (isPro()) {
        <div
          class="mt-4 flex flex-col gap-2 rounded-lg border border-dashed border-border-strong p-3"
        >
          <span class="flex items-center gap-1.5 text-caption font-semibold text-text-secondary"
            ><app-icon name="wand-sparkles" [size]="16" />Demo: pogledajte drugo stanje</span
          >
          <div class="flex flex-wrap gap-2">
            <button appChip size="sm" [selected]="view() === 'all'" (click)="view.set('all')">
              Ima novih
            </button>
            <button
              appChip
              size="sm"
              [selected]="view() === 'none-new'"
              (click)="view.set('none-new')"
            >
              Nema novih
            </button>
            <button
              appChip
              size="sm"
              [selected]="view() === 'no-data'"
              (click)="view.set('no-data')"
            >
              Nema podataka
            </button>
          </div>
        </div>
      }
    </div>

    <ng-template #how>
      <p class="text-[15px] leading-6 text-ink-soft">
        Predlozi nastaju iz anonimnih pretraga roditelja na portalu. Podaci drugih rođendaonica se
        ne koriste i niko ne vidi vaše podatke.
      </p>
      <p class="mt-1.5 text-sm text-text-secondary">
        Novi stižu ponedeljkom. Vi odlučujete da li ćete nešto promeniti.
      </p>
    </ng-template>
  `,
  styles: NEW_STYLE,
})
export class SuggestionsPage {
  private readonly session = inject(SessionService);
  private readonly subscription = inject(SubscriptionApi);

  protected readonly topic = TOPIC;
  protected readonly view = signal<DemoView>('all');
  protected readonly isPro = computed(() => getsSuggestions(this.subscription.current().plan));
  protected readonly trial = computed(() => this.subscription.current().plan === 'trial');
  private readonly thisMonday = startOfWeek(todayIso());

  private readonly all = computed<Suggestion[]>(() => {
    const p = this.session.activeProvider();
    const area = p.area.replace(/\s+\d+$/, '');
    const month = MONTH_LOC[Number(todayIso().slice(5, 7)) - 1];
    const starts = [
      ...new Set(
        p.schedule
          .slice(0, 5)
          .flat()
          .map((s) => Number(s.start.slice(0, 2))),
      ),
    ].sort((a, b) => a - b);
    const startsText = starts.length
      ? starts
          .slice(0, 2)
          .map((h) => `${h}h`)
          .join(' i ')
      : '17h i 19h';
    return [
      {
        topic: 'Termini',
        weeksAgo: 0,
        title: 'Subota posle podne: i dalje velika potražnja',
        text: `Subote u ${month} su vam pune, a za subotu posle podne je i dalje velika potražnja. Razmislite o dodatnom terminu 19–21.`,
        link: '/panel/kalendar/podesavanje',
        action: 'Otvori raspored termina',
      },
      {
        topic: 'Termini',
        weeksAgo: 1,
        title: 'Radnim danima roditelji biraju početak u 18h',
        text: `Roditelji u vašem kvartu radnim danima najčešće biraju termine koji počinju u 18h, a vaši počinju u ${startsText}.`,
        link: '/panel/kalendar/podesavanje',
        action: 'Otvori raspored termina',
      },
      {
        topic: 'Kalendar',
        weeksAgo: 1,
        title: 'Roditelji planiraju 4–8 nedelja unapred',
        text: 'Roditelji traže 4–8 nedelja unapred, a vaš kalendar je otvoren samo 3 nedelje.',
        link: '/panel/kalendar',
        action: 'Otvori kalendar',
      },
      {
        topic: 'Uzrast',
        weeksAgo: 2,
        title: 'Traže se proslave i za najmlađe',
        text: `Svaka četvrta pretraga u vašem kvartu je za decu od 1 do 3 godine, a vaš profil počinje od ${Math.max(p.minAge, 4)}.`,
        link: '/panel/profil/korak/3',
        action: 'Otvori profil',
      },
      {
        topic: 'Profil',
        weeksAgo: 3,
        title: 'Roditelji pitaju mogu li da donesu tortu',
        text: 'Roditelji u vašem kvartu često traže mesta gde mogu da donesu svoju tortu. Ako je kod vas to moguće, odgovorite u čestim pitanjima.',
        link: '/panel/profil/korak/5',
        action: 'Otvori česta pitanja',
      },
      {
        topic: 'Termini',
        weeksAgo: 8,
        title: 'Roditelji traže nedelju pre podne',
        text: `Nedeljom pre podne ${area === 'Liman' ? 'na Limanu' : 'u vašem kvartu'} je bilo 42 pretrage, a vi nedeljom nemate termine pre 15h.`,
        link: '/panel/kalendar/podesavanje',
        action: 'Otvori raspored termina',
      },
    ];
  });

  protected readonly sample = computed(() => this.all()[5]);

  protected readonly groups = computed(() => {
    const all = this.all();
    const noneNew = this.view() === 'none-new';
    return [
      {
        title: `Ova nedelja · ${formatDayMonth(this.thisMonday)}`,
        isNew: true,
        result: !noneNew,
        empty: noneNew,
        items: noneNew ? [] : all.filter((s) => s.weeksAgo === 0),
      },
      {
        title: `Prošla nedelja · ${formatDayMonth(addDays(this.thisMonday, -7))}`,
        isNew: false,
        result: false,
        empty: false,
        items: all.filter((s) => s.weeksAgo === 1),
      },
      {
        title: 'Ranije',
        isNew: false,
        result: false,
        empty: false,
        items: all.filter((s) => s.weeksAgo > 1),
      },
    ];
  });

  protected monday(weeksAgo: number): string {
    return formatShort(addDays(this.thisMonday, -7 * weeksAgo));
  }

  protected readonly nextMonday = computed(() => formatDayMonth(addDays(this.thisMonday, 7)));
  protected readonly resultFrom = computed(() =>
    formatDayMonthGenitive(addDays(this.thisMonday, -56)),
  );
}
