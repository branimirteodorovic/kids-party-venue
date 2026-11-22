import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { CompareState } from './compare-state';
import { SearchState, describeWhen } from '../search/search-state';
import { FaqAnswer, Provider } from '../../../core/models';
import { packagePrice, quote } from '../../../core/domain/pricing';
import { cakeFee } from '../../../core/domain/faq';
import { freeSlots, matchesTime } from '../../../core/domain/availability';
import { Icon } from '../../../shared/ui/icon/icon';
import { Photo } from '../../../shared/ui/media/photo';
import { Rating } from '../../../shared/ui/feedback/display';
import { Toggle } from '../../../shared/ui/form/toggle';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { PlanApi } from '../../../core/api/plan-api';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import { formatShort, nextWeekday, todayIso } from '../../../shared/util/dates';

type Cell =
  | { kind: 'text'; text: string; note?: string; badge?: string; strong?: boolean }
  | { kind: 'yes' | 'no' }
  | { kind: 'slots'; slots: string[] }
  | { kind: 'rating'; value: number; count: number };

interface Row {
  label: string;
  icon?: string;
  cells: Cell[];
}

interface Section {
  title?: string;
  rows: Row[];
}

/** Amenities worth a row, in this order, when at least one compared venue has them. */
const AMENITY_ROWS = [
  'parking',
  'ac',
  'cafe',
  'yard',
  'trampoline',
  'accessible',
  'changing-table',
  'nursing-room',
  'no-smoking',
];

/** /uporedi — two or three venues side by side for the parent's date and number of children. */
@Component({
  selector: 'app-compare-page',
  imports: [RouterLink, Icon, Photo, Rating, Toggle, EmptyState],
  template: `
    <div
      class="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 pt-3 pb-36 tablet:px-6 desktop:gap-4 desktop:px-8 desktop:pt-6"
    >
      <div class="flex items-center gap-1">
        <a
          routerLink="/pretraga"
          aria-label="Nazad na rezultate"
          class="-ml-3 flex size-12 items-center justify-center rounded-full text-text hover:bg-surface-muted hover:text-text"
          ><app-icon name="chevron-left" [size]="22"
        /></a>
        <h1 class="text-[22px] leading-7 desktop:text-[32px] desktop:leading-10">
          Uporedi
          <span class="desktop:hidden">({{ venues().length }})</span
          ><span class="hidden desktop:inline"> rođendaonice</span>
        </h1>
      </div>

      @if (venues().length < 2) {
        <app-empty-state
          icon="layers"
          heading="Izaberite bar dva prostora"
          message="U rezultatima pretrage označite „Uporedi“ kod 2–3 rođendaonice."
        >
          <a
            routerLink="/pretraga"
            class="mt-2 inline-flex h-12 items-center rounded-[12px] bg-primary-600 px-5 font-bold text-white no-underline hover:bg-primary-700 hover:text-white"
            >Na rezultate</a
          >
        </app-empty-state>
      } @else {
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <span class="inline-flex items-center gap-1.5 text-[15px] text-ink-soft">
            <app-icon name="calendar-days" [size]="16" class="text-primary-600" />{{ context() }}
            <a routerLink="/pretraga" class="ml-1 hidden font-semibold desktop:inline">Promeni</a>
          </span>
          <app-toggle [(checked)]="dimSame" class="w-full font-semibold tablet:w-[260px]"
            >Posivi iste redove</app-toggle
          >
        </div>

        <div
          role="region"
          aria-label="Poređenje, prevucite levo-desno"
          tabindex="0"
          class="overflow-x-auto rounded-lg border border-border bg-surface"
        >
          <div class="min-w-max tablet:min-w-0">
            <!-- Venue heads -->
            <div class="flex border-b border-border">
              <div
                class="sticky left-0 z-20 flex w-28 shrink-0 items-end bg-surface-muted p-2.5 text-[13px] text-text-secondary tablet:w-40 desktop:w-[220px]"
              >
                @if (venues().length > 2) {
                  <span class="inline-flex items-center gap-0.5 tablet:hidden"
                    >Prevucite <app-icon name="chevron-right" [size]="14" /> za treći</span
                  >
                }
              </div>
              @for (p of venues(); track p.id) {
                <div
                  class="relative flex w-[156px] shrink-0 flex-col gap-1.5 p-2.5 tablet:w-auto tablet:min-w-[156px] tablet:flex-1"
                >
                  <app-photo
                    [photo]="p.photos[0]"
                    class="h-[84px] w-full rounded-[12px] desktop:h-[140px]"
                    [iconSize]="26"
                  />
                  <a
                    [routerLink]="['/prostor', p.slug]"
                    class="leading-5 font-bold text-text no-underline hover:text-text hover:underline"
                    >{{ p.name }}</a
                  >
                  <span class="-mt-1 text-[13px] text-text-muted">{{ p.area }}</span>
                  <button
                    type="button"
                    class="absolute top-3.5 right-3.5 flex size-8 items-center justify-center rounded-full bg-white/90 hover:bg-white"
                    [attr.aria-label]="'Ukloni ' + p.name + ' iz poređenja'"
                    (click)="compare.toggle(p.id)"
                  >
                    <app-icon name="x" [size]="16" />
                  </button>
                </div>
              }
              @if (venues().length < 3) {
                <div
                  class="flex w-[156px] shrink-0 items-center justify-center p-2.5 tablet:w-auto tablet:min-w-[156px] tablet:flex-1"
                >
                  <a
                    routerLink="/pretraga"
                    class="flex h-full min-h-[120px] w-full flex-col items-center justify-center gap-1 rounded-[12px] border-2 border-dashed border-border-strong p-2 text-center font-semibold text-text-secondary no-underline hover:border-primary-600 hover:text-primary-700"
                    ><app-icon name="plus" [size]="22" />Dodaj treći</a
                  >
                </div>
              } @else {
                <div class="hidden w-[180px] shrink-0 items-center p-4 desktop:flex">
                  <span class="text-caption text-text-muted"
                    >Najviše 3 — uklonite jedan da dodate</span
                  >
                </div>
              }
            </div>

            @for (s of sections(); track $index) {
              @if (s.title) {
                <div class="flex bg-primary-50">
                  <div
                    class="sticky left-0 w-28 shrink-0 bg-primary-50 px-2.5 py-2 text-sm font-bold text-primary-800 tablet:w-40 desktop:w-[220px] desktop:text-[15px]"
                  >
                    {{ s.title }}
                  </div>
                  <div class="flex-1"></div>
                </div>
              }
              @for (r of s.rows; track r.label) {
                @let same = dimSame() && isSame(r);
                <div class="flex border-t border-surface-sunken" [class.opacity-45]="same">
                  <div
                    class="sticky left-0 z-10 w-28 shrink-0 border-r border-border bg-surface-muted p-2.5 text-sm leading-[19px] font-semibold tablet:w-40 desktop:w-[220px] desktop:text-[15px]"
                  >
                    <span class="inline-flex items-start gap-1.5">
                      @if (r.icon) {
                        <app-icon [name]="r.icon" [size]="16" class="mt-px text-primary-600" />
                      }
                      {{ r.label }}
                    </span>
                  </div>
                  @for (c of r.cells; track $index) {
                    <div
                      class="w-[156px] shrink-0 p-2.5 text-[15px] leading-[21px] tablet:w-auto tablet:min-w-[156px] tablet:flex-1"
                    >
                      @switch (c.kind) {
                        @case ('yes') {
                          <span class="inline-flex items-center gap-1 font-bold text-success-fg"
                            ><app-icon name="check" [size]="18" />Da</span
                          >
                        }
                        @case ('no') {
                          <span class="inline-flex items-center gap-1 font-semibold text-text-muted"
                            ><app-icon name="x" [size]="18" />Ne</span
                          >
                        }
                        @case ('slots') {
                          @if (asSlots(c).length) {
                            <span class="flex flex-wrap gap-1">
                              @for (t of asSlots(c); track t) {
                                <span
                                  class="inline-flex h-7 items-center gap-1 rounded-[8px] border-[1.5px] border-success-border bg-success-bg px-2 text-[13px] font-bold whitespace-nowrap text-success-fg tabular-nums"
                                  ><app-icon name="circle-check" [size]="13" />{{ t }}</span
                                >
                              }
                            </span>
                          } @else {
                            <span class="text-text-muted">nema slobodnih</span>
                          }
                        }
                        @case ('rating') {
                          @if (c.kind === 'rating') {
                            <app-rating [value]="c.value" [count]="c.count" [size]="15" />
                          }
                        }
                        @default {
                          @if (c.kind === 'text') {
                            @if (c.strong) {
                              <strong class="font-heading text-lg tabular-nums">{{
                                c.text
                              }}</strong>
                            } @else {
                              {{ c.text }}
                            }
                            @if (c.note) {
                              <br /><span class="text-[13px] text-text-secondary">{{
                                c.note
                              }}</span>
                            }
                            @if (c.badge) {
                              <br /><span
                                class="mt-0.5 inline-flex h-[22px] items-center rounded-full bg-success-bg px-2 text-xs font-bold text-success-fg"
                                >{{ c.badge }}</span
                              >
                            }
                          }
                        }
                      }
                    </div>
                  }
                  @if (venues().length < 3) {
                    <div
                      class="w-[156px] shrink-0 tablet:w-auto tablet:min-w-[156px] tablet:flex-1"
                    ></div>
                  } @else {
                    <div class="hidden w-[180px] shrink-0 desktop:block"></div>
                  }
                </div>
              }
            }

            <!-- Per venue inquiry -->
            <div class="flex border-t border-border">
              <div
                class="sticky left-0 w-28 shrink-0 bg-surface-muted tablet:w-40 desktop:w-[220px]"
              ></div>
              @for (p of venues(); track p.id) {
                <div
                  class="w-[156px] shrink-0 p-2.5 tablet:w-auto tablet:min-w-[156px] tablet:flex-1"
                >
                  <a
                    [routerLink]="['/prostor', p.slug]"
                    [queryParams]="{ datum: date(), deca: kids() }"
                    class="flex h-11 w-full items-center justify-center rounded-[12px] border-[1.5px] border-primary-200 bg-surface font-bold text-primary-800 no-underline hover:bg-primary-50 hover:text-primary-800"
                    >Pošalji upit</a
                  >
                </div>
              }
              @if (venues().length < 3) {
                <div
                  class="w-[156px] shrink-0 tablet:w-auto tablet:min-w-[156px] tablet:flex-1"
                ></div>
              } @else {
                <div class="hidden w-[180px] shrink-0 desktop:block"></div>
              }
            </div>
          </div>
        </div>

        <div
          class="fixed inset-x-0 bottom-0 z-30 bg-surface px-4 pt-3 pb-[max(24px,env(safe-area-inset-bottom))] shadow-[0_-2px_16px_rgb(31_27_24/0.10)]"
        >
          <div class="mx-auto flex max-w-[1200px] items-center gap-4">
            <span class="hidden flex-1 text-text-secondary tablet:block"
              >Isti datum i broj dece idu svima. Kad jedna potvrdi, ostale otkazujete jednim
              klikom.</span
            >
            <button
              type="button"
              class="flex h-14 flex-1 items-center justify-center gap-2 rounded-[14px] bg-primary-600 px-6 text-lg font-bold text-white hover:bg-primary-700 tablet:flex-none"
              (click)="sendAll()"
            >
              <app-icon name="send" [size]="20" />Pošalji upit svima ({{ venues().length }})
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class ComparePage {
  protected readonly compare = inject(CompareState);
  private readonly store = inject(DemoStore);
  private readonly search = inject(SearchState);
  private readonly plan = inject(PlanApi);
  private readonly router = inject(Router);

  protected readonly dimSame = signal(true);

  protected readonly venues = computed(() =>
    this.compare
      .ids()
      .map((id) => this.store.providers().find((p) => p.id === id))
      .filter((p): p is Provider => !!p),
  );

  protected readonly kids = computed(() => this.search.criteria().kids);
  /** The parent's date, or the coming Saturday when they haven't picked one. */
  protected readonly date = computed(
    () => this.search.criteria().date ?? nextWeekday(todayIso(), 5, false),
  );
  protected readonly context = computed(() => {
    const c = this.search.criteria();
    const when = c.date ? describeWhen(c) : formatShort(this.date());
    return `${when} · ${this.kids()} dece`;
  });

  protected readonly sections = computed<Section[]>(() => {
    const list = this.venues();
    const kids = this.kids();
    const prices = list.map((p) => this.cheapest(p, kids));
    const lowest = Math.min(...prices.map((x) => x.total));
    const data = this.store.availability();
    const time = this.search.criteria().time;
    const amenities = this.store
      .amenities()
      .filter((a) => AMENITY_ROWS.includes(a.id) && list.some((p) => p.amenityIds.includes(a.id)))
      .sort((a, b) => AMENITY_ROWS.indexOf(a.id) - AMENITY_ROWS.indexOf(b.id));
    const yesNo = (ok: boolean): Cell => ({ kind: ok ? 'yes' : 'no' });

    return [
      {
        rows: [
          {
            label: `Cena za ${kids} dece`,
            cells: prices.map((x) => ({
              kind: 'text',
              strong: true,
              text: formatDin(x.total),
              note: x.note,
              badge: list.length > 1 && x.total === lowest ? 'najniža cena' : undefined,
            })),
          },
          {
            label: 'Kapacitet',
            cells: list.map((p) => ({
              kind: 'text',
              text: `do ${p.kidsCapacity} dece · ${p.adultsCapacity} odraslih`,
            })),
          },
          {
            label: `Slobodno ${formatShort(this.date()).replace(',', '')}`,
            cells: list.map((p) => ({
              kind: 'slots',
              slots: freeSlots(p, this.date(), data)
                .filter((s) => matchesTime(s.start, time))
                .map((s) => formatTimeRange(s.start, s.end)),
            })),
          },
          {
            label: 'Ocena',
            cells: list.map((p) => ({ kind: 'rating', value: p.rating, count: p.reviewCount })),
          },
        ],
      },
      {
        title: 'Pogodnosti',
        rows: amenities.map((a) => ({
          label: a.label,
          icon: a.icon,
          cells: list.map((p) => yesNo(p.amenityIds.includes(a.id))),
        })),
      },
      {
        title: 'Pre nego što rezervišete',
        rows: [
          {
            label: 'Hrana za decu u paketu',
            cells: list.map((p) => yesNo(this.hasFood(p))),
          },
          {
            label: 'Animator u paketu',
            cells: list.map((p) => yesNo(this.hasAnimator(p))),
          },
          ...this.faqRows(list),
        ],
      },
      {
        title: 'Kapara i otkazivanje',
        rows: [
          {
            label: 'Kapara',
            cells: list.map((p) => ({ kind: 'text', text: this.depositText(p, kids) })),
          },
          {
            label: 'Besplatno otkazivanje',
            cells: list.map((p) => ({
              kind: 'text',
              text: `do ${p.deposit.freeCancelDays} dana pre`,
            })),
          },
        ],
      },
    ];
  });

  /** All compared venues go into the party plan, where one form sends every inquiry. */
  protected sendAll() {
    const from = { date: this.date(), kids: this.kids(), adults: this.search.criteria().adults };
    for (const p of this.venues()) this.plan.add(p.id, from);
    this.router.navigate(['/plan']);
  }

  protected isSame(r: Row): boolean {
    const keys = r.cells.map((c) => JSON.stringify(c));
    return keys.every((k) => k === keys[0]);
  }

  protected asSlots(c: Cell): string[] {
    return c.kind === 'slots' ? c.slots : [];
  }

  private cheapest(p: Provider, kids: number) {
    const options = p.packages
      .filter((pkg) => !pkg.maxKids || pkg.maxKids >= kids)
      .map((pkg) => ({ pkg, total: quote(p, pkg.id, kids, 0, [], this.date()).total }));
    const best = options.reduce((a, b) => (b.total < a.total ? b : a), options[0]) ?? {
      pkg: p.packages[0],
      total: quote(p, p.packages[0].id, kids, 0, [], this.date()).total,
    };
    return {
      total: best.total,
      note:
        best.pkg.pricing === 'perChild'
          ? `${best.pkg.name} · ${formatDin(packagePrice(best.pkg, this.date())).replace(' din', '')} po detetu`
          : /^paket/i.test(best.pkg.name)
            ? best.pkg.name
            : `Paket „${best.pkg.name}“`,
    };
  }

  /** FAQ answers side by side; a row nobody answered is left out. */
  private faqRows(list: Provider[]): Row[] {
    const text = (t: string | undefined): Cell => ({ kind: 'text', text: t ?? '—' });
    const choice = (a: FaqAnswer | undefined, fee: string) =>
      a === 'yes' ? 'Da, besplatno' : a === 'fee' ? fee : a === 'no' ? 'Ne' : undefined;
    const rows: Row[] = [
      {
        label: 'Svoja torta',
        cells: list.map((p) => text(choice(p.faq.cake, `Da, ${formatDin(cakeFee(p))}`))),
      },
      {
        label: 'Svoje piće i hrana',
        cells: list.map((p) =>
          text(
            choice(
              p.faq.drinks,
              p.faq.drinksFee ? `Da, ${formatDin(p.faq.drinksFee)}` : 'Da, uz naknadu',
            ),
          ),
        ),
      },
      {
        label: 'Zatvorena proslava',
        cells: list.map((p) =>
          text(
            p.faq.party === 'private'
              ? 'Da, samo vaša'
              : p.faq.party === 'shared'
                ? 'Ne, više u isto vreme'
                : undefined,
          ),
        ),
      },
      {
        label: 'Plaćanje karticom',
        cells: list.map((p) =>
          p.faq.card === undefined ? text(undefined) : { kind: p.faq.card ? 'yes' : 'no' },
        ),
      },
      {
        label: 'Svoj animator ili maskota',
        cells: list.map((p) =>
          text(p.faq.animator === 'yes' ? 'Da' : choice(p.faq.animator, 'Uz doplatu')),
        ),
      },
    ];
    return rows.filter((r) => r.cells.some((c) => c.kind !== 'text' || c.text !== '—'));
  }

  private hasFood(p: Provider): boolean {
    return (
      p.amenityIds.includes('food') ||
      p.packages.some((pkg) => pkg.includes.some((i) => /pica|hran|sendvič/i.test(i)))
    );
  }

  private hasAnimator(p: Provider): boolean {
    return (
      p.amenityIds.includes('animator') ||
      p.packages.some((pkg) => pkg.includes.some((i) => /animator/i.test(i)))
    );
  }

  private depositText(p: Provider, kids: number): string {
    if (p.depositMode === 'none') return 'Bez kapare';
    if (p.depositMode === 'percent' && p.depositPercent) {
      const total = this.cheapest(p, kids).total;
      return `${p.depositPercent}% · ${formatDin(Math.round((total * p.depositPercent) / 100))}`;
    }
    return formatDin(p.deposit.amount);
  }
}
