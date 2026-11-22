import { Component, computed, inject, input, signal } from '@angular/core';
import { DemoStore } from '../../../demo/demo-store';
import { Provider, Review } from '../../../core/models';
import { REVIEW_TAGS } from '../../../core/api/reviews-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Rating } from '../../../shared/ui/feedback/display';
import { Select, SelectOption } from '../../../shared/ui/form/select';
import { pluralSr } from '../../../shared/util/format';
import { addDays, formatShort, todayIso } from '../../../shared/util/dates';

type ReviewSort = 'newest' | 'best' | 'worst';

const REVIEW_FORMS = { one: 'ocena', few: 'ocene', other: 'ocena' };
/** How often the top tags show up, as a share of all reviews. */
const TAG_SHARE = [0.87, 0.66, 0.59, 0.44];

/** "Ocene roditelja" on a profile: summary, what parents mention most, and the reviews. */
@Component({
  selector: 'app-provider-reviews',
  imports: [Icon, Rating, Select],
  template: `
    @let p = provider();
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="vp-reviews" class="text-[22px] desktop:text-h2-lg">Ocene roditelja</h2>
      @if (list().length > 1) {
        <app-select class="w-[168px]" [options]="sortOptions" [(value)]="sort" />
      }
    </div>
    <div
      class="grid gap-5 desktop:grid-cols-[300px_minmax(0,1fr)] desktop:items-start desktop:gap-10"
    >
      <div class="flex flex-col gap-3.5 desktop:sticky desktop:top-24">
        <div class="flex items-center gap-4">
          <strong class="font-heading text-[48px] leading-[52px] font-extrabold tabular-nums">{{
            ratingText()
          }}</strong>
          <span class="flex flex-col gap-0.5 leading-[22px]">
            <app-rating [value]="p.rating" full [size]="18" class="[&>span>strong]:hidden" />
            <span class="text-text-secondary">
              @if (p.allTime) {
                {{ countLabel() }} u poslednjih 12 meseci
              } @else {
                {{ countLabel() }} · sve sa proslava preko Slavljenik.rs
              }
            </span>
          </span>
        </div>
        @if (p.allTime; as total) {
          <p
            class="flex gap-2 rounded-md bg-surface-muted p-3 text-sm leading-5 text-text-secondary"
          >
            <app-icon name="calendar-clock" [size]="18" class="mt-px shrink-0" />
            <span
              >Ukupno <strong class="text-text">{{ decimal(total.rating) }} ★</strong> iz
              {{ totalLabel() }}. U prosek ulaze ocene iz poslednjih 12 meseci, a starije ostaju
              vidljive ispod.</span
            >
          </p>
        }
        @if (p.google; as g) {
          <a
            [href]="g.url"
            target="_blank"
            rel="noopener"
            class="flex items-center gap-3 rounded-md border border-border p-3 text-text no-underline hover:bg-surface-muted hover:text-text"
          >
            <span
              class="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-muted font-heading text-lg font-extrabold text-primary-600"
              >G</span
            >
            <span class="min-w-0 flex-1 leading-5"
              ><strong>{{ decimal(g.rating) }} ★ na Google-u</strong><br /><span
                class="text-sm text-text-secondary"
                >{{ googleLabel() }} · preuzeto sa Google mapa</span
              ></span
            >
            <app-icon name="external-link" [size]="18" class="text-text-muted" />
          </a>
        }
        <ul aria-label="Raspodela ocena" class="flex flex-col gap-1.5">
          @for (row of distribution(); track row.stars) {
            <li class="grid grid-cols-[40px_1fr_28px] items-center gap-2 text-sm">
              <span class="inline-flex items-center gap-0.5"
                >{{ row.stars }}<app-icon name="star" [size]="13" filled class="text-warning-icon"
              /></span>
              <span class="h-2 overflow-hidden rounded-full bg-surface-sunken"
                ><span class="block h-2 bg-warning-icon" [style.width.%]="row.pct"></span
              ></span>
              <span class="text-right text-text-secondary tabular-nums">{{ row.count }}</span>
            </li>
          }
        </ul>
        @if (topTags().length) {
          <div class="flex flex-col gap-1.5">
            <span class="text-sm font-bold">Roditelji najčešće ističu</span>
            <div class="flex flex-wrap gap-1.5">
              @for (t of topTags(); track t.tag) {
                <span
                  class="inline-flex h-[34px] items-center gap-1.5 rounded-full bg-primary-50 px-3 text-sm font-semibold text-primary-800"
                  >{{ t.tag }} <strong class="tabular-nums">{{ t.count }}</strong></span
                >
              }
            </div>
          </div>
        }
      </div>

      <div class="flex flex-col gap-4">
        @if (!list().length) {
          <p class="rounded-lg bg-surface-muted p-4 text-text-secondary">
            Još nema ocena. Prve stižu posle proslava zakazanih preko Slavljenik.rs.
          </p>
        }
        <div>
          @for (r of visible(); track r.id) {
            <article
              class="flex flex-col gap-2 border-t border-border py-4 first:border-t-0 first:pt-0 desktop:first:border-t desktop:first:pt-4"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="leading-[21px]"
                  ><strong>{{ r.author }}</strong
                  ><br /><span class="text-[13px] text-text-muted"
                    >proslava {{ short(r.date)
                    }}{{
                      r.date < yearAgo
                        ? r.date.slice(0, 4) + '. · ne ulazi u prosek (starija od godinu dana)'
                        : ''
                    }}</span
                  ></span
                >
                <app-rating [value]="r.rating" full [size]="15" class="[&>span>strong]:hidden" />
              </div>
              <span class="inline-flex items-center gap-1 text-[13px] font-bold text-success-fg"
                ><app-icon name="badge-check" [size]="15" />Proslava preko Slavljenik.rs</span
              >
              @if (r.tags?.length) {
                <div class="flex flex-wrap gap-1.5">
                  @for (t of r.tags; track t) {
                    <span
                      class="inline-flex h-7 items-center rounded-full bg-surface-muted px-2.5 text-[13px] font-semibold"
                      >{{ t }}</span
                    >
                  }
                </div>
              }
              @if (r.text) {
                <p class="leading-[25px]">{{ r.text }}</p>
              }
              @if (r.reply) {
                <div
                  class="mt-1 ml-3 flex flex-col gap-1 rounded-[12px] border-l-4 border-primary-600 bg-primary-50 px-3.5 py-3"
                >
                  <span class="flex items-center gap-1.5 text-sm font-bold text-primary-800"
                    ><app-icon name="message-square" [size]="15" />Odgovor: {{ p.name
                    }}{{ r.replyBy && r.replyBy !== p.name ? ' · ' + r.replyBy : '' }}</span
                  >
                  <span class="leading-[23px]">{{ r.reply }}</span>
                </div>
              }
            </article>
          }
        </div>
        @if (list().length > visible().length) {
          <button
            type="button"
            class="flex h-14 items-center justify-center rounded-[14px] border-2 border-primary-200 bg-surface font-bold text-primary-800 hover:bg-primary-50"
            (click)="all.set(true)"
          >
            Prikaži svih {{ allLabel() }}
          </button>
        }
        <span class="flex gap-2 text-sm text-text-secondary"
          ><app-icon name="shield-check" [size]="18" class="mt-0.5 shrink-0" />Ocenu može da ostavi
          samo roditelj čija je proslava bila zakazana preko Slavljenik.rs.</span
        >
      </div>
    </div>
  `,
  host: { class: 'flex flex-col gap-4' },
})
export class ProviderReviews {
  readonly provider = input.required<Provider>();

  private readonly store = inject(DemoStore);

  protected readonly sort = signal<ReviewSort>('newest');
  protected readonly all = signal(false);
  protected readonly sortOptions: SelectOption<ReviewSort>[] = [
    { value: 'newest', label: 'Najnovije' },
    { value: 'best', label: 'Najbolje ocenjene' },
    { value: 'worst', label: 'Najlošije ocenjene' },
  ];

  protected readonly list = computed(() => {
    const items = this.store
      .reviews()
      .filter((r) => r.providerId === this.provider().id && r.status === 'published');
    const by: Record<ReviewSort, (a: Review, b: Review) => number> = {
      newest: (a, b) => b.date.localeCompare(a.date),
      best: (a, b) => b.rating - a.rating || b.date.localeCompare(a.date),
      worst: (a, b) => a.rating - b.rating || b.date.localeCompare(a.date),
    };
    return [...items].sort(by[this.sort()]);
  });
  protected readonly visible = computed(() => (this.all() ? this.list() : this.list().slice(0, 3)));

  protected readonly yearAgo = addDays(todayIso(), -365);
  protected readonly ratingText = computed(() => this.decimal(this.provider().rating));
  protected readonly allLabel = computed(() =>
    pluralSr(this.provider().allTime?.count ?? this.provider().reviewCount, {
      one: 'ocenu',
      few: 'ocene',
      other: 'ocena',
    }),
  );
  protected readonly googleLabel = computed(() =>
    pluralSr(this.provider().google?.count ?? 0, {
      one: 'recenzija',
      few: 'recenzije',
      other: 'recenzija',
    }),
  );
  protected readonly totalLabel = computed(() =>
    pluralSr(this.provider().allTime?.count ?? 0, { one: 'ocene', few: 'ocene', other: 'ocena' }),
  );
  protected readonly countLabel = computed(() =>
    pluralSr(this.provider().reviewCount, REVIEW_FORMS),
  );

  /** Bars and counts that add up to the review count and match the average. */
  protected readonly distribution = computed(() => {
    const { rating, reviewCount: n } = this.provider();
    const five = Math.min(0.95, Math.max(0.3, (rating - 4) * 1.04));
    const rest = 1 - five;
    const shares = [five, rest * 0.65, rest * 0.18, rest * 0.17, 0];
    const counts = shares.map((s) => Math.round(s * n));
    counts[0] += n - counts.reduce((a, b) => a + b, 0);
    return counts.map((count, i) => ({
      stars: 5 - i,
      count,
      pct: n ? Math.round((count / n) * 100) : 0,
    }));
  });

  protected readonly topTags = computed(() => {
    const n = this.provider().reviewCount;
    if (!n) return [];
    const seen = new Map<string, number>();
    for (const r of this.list()) {
      for (const t of r.tags ?? []) seen.set(t, (seen.get(t) ?? 0) + 1);
    }
    const order = [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
    for (const t of REVIEW_TAGS) if (!order.includes(t)) order.push(t);
    return order.slice(0, 4).map((tag, i) => ({ tag, count: Math.round(n * TAG_SHARE[i]) }));
  });

  protected short = formatShort;
  protected decimal(n: number) {
    return n.toFixed(1).replace('.', ',');
  }
}
