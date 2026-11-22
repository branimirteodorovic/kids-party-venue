import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SearchForm } from '../search/search-form';
import { SearchState } from '../search/search-state';
import { VenueTile } from '../shared/venue-tile';
import { Icon } from '../../../shared/ui/icon/icon';
import { Select, SelectOption } from '../../../shared/ui/form/select';
import { VenueMap, MapMarker } from '../../../shared/ui/media/venue-map';
import { priceFrom } from '../../../core/domain/pricing';
import { formatDin } from '../../../shared/util/format';
import { venueCount } from '../search/place-sheets';
import { CityNotOpen } from './city-not-open';
import { Chip } from '../../../shared/ui/chip/chip';
import { CompareBar } from '../compare/compare-bar';
import { Provider } from '../../../core/models';
import { hasFeature } from '../../../core/domain/faq';

type CitySort = 'rating' | 'price';

const QUICK_FILTERS = [
  { id: 'animator', label: 'Sa animatorom' },
  { id: 'parking', label: 'Parking' },
  { id: 'cafe', label: 'Kafić za roditelje' },
  { id: 'own-cake', label: 'Svoja torta' },
];

/** A few words about the neighborhood, written by the editors. */
const DISTRICT_INTRO: Record<string, string> = {
  liman:
    'Liman je najgušće naseljen deo grada sa mnogo porodica, pa i dosta rođendaonica na malom prostoru — većina je na desetak minuta hoda od Keja i Sunčanog keja. Ovde su sve igraonice i sale za dečje proslave na Limanu 1–4 koje su na Slavljenik.rs, sa cenom za vaš broj dece i slobodnim terminima.',
  centar:
    'U Centru su rođendaonice blizu Zmaj Jovine i Dunavskog parka — lako se stiže autobusom, a parking je najteže naći subotom. Ovde su sve igraonice i sale za dečje proslave u Centru koje su na Slavljenik.rs.',
  detelinara:
    'Detelinara ima veće prostore sa dvorištima i parkingom, pa je dobar izbor za proslave sa više dece. Ovde su sve igraonice i sale za dečje proslave na Detelinari koje su na Slavljenik.rs.',
  grbavica:
    'Grbavica je mirniji kraj između Centra i Limana, sa nekoliko manjih, toplih igraonica. Ovde su sve rođendaonice na Grbavici koje su na Slavljenik.rs, sa cenom za vaš broj dece.',
};

/** /rodjendaonice/novi-sad — every venue in the city; choosing a date leads to the results. */
@Component({
  selector: 'app-city-page',
  imports: [
    RouterLink,
    SearchForm,
    VenueTile,
    Icon,
    Select,
    VenueMap,
    CityNotOpen,
    Chip,
    CompareBar,
  ],
  template: `
    @if (!city() || !city()!.open) {
      <app-city-not-open [slug]="citySlug()" />
    } @else {
      @let c = city()!;
      <div
        class="mx-auto flex max-w-[1200px] flex-col gap-[18px] px-4 pt-5 pb-12 tablet:px-6 desktop:px-8"
      >
        <nav aria-label="Putanja" class="text-caption text-text-muted">
          <a routerLink="/">Slavljenik.rs</a> ›
          @if (district()) {
            <a [routerLink]="['/rodjendaonice', c.slug]">Rođendaonice {{ c.locative }}</a> ›
            <span aria-current="page">{{ district()!.name }}</span>
          } @else {
            <span aria-current="page">Rođendaonice {{ c.locative }}</span>
          }
        </nav>
        <div class="flex flex-col gap-1.5">
          <h1 class="text-[30px] leading-9 desktop:text-[40px] desktop:leading-[48px]">
            Rođendaonice {{ district() ? district()!.locative : c.locative }}
          </h1>
          <p class="max-w-[760px] text-[17px] leading-[26px] text-ink-soft">
            @if (district()) {
              {{ intro() }}
            } @else {
              {{ countLabel() }} sa cenama i ocenama roditelja — izaberite datum i vidite koje su
              tog dana slobodne.
            }
          </p>
        </div>

        <app-search-form [showHint]="false" />

        @if (!district()) {
          <div class="flex flex-col gap-2">
            <span class="font-bold">Po kvartovima</span>
            <div class="flex [scrollbar-width:none] gap-2 overflow-x-auto desktop:flex-wrap">
              @for (d of districtCounts(); track d.id) {
                <a
                  [routerLink]="['/rodjendaonice', c.slug, d.slug]"
                  class="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-primary-200 bg-surface px-3 font-semibold whitespace-nowrap text-primary-800 no-underline hover:bg-primary-50 hover:text-primary-800"
                  >{{ d.name }}
                  <span class="font-normal text-text-muted tabular-nums">{{ d.count }}</span></a
                >
              }
            </div>
          </div>
        }

        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-sans text-xl font-bold">{{ countLabel() }}</h2>
          <span class="flex gap-2">
            <app-select class="w-[220px]" [options]="sortOptions" [(value)]="sort" />
            <button
              type="button"
              class="inline-flex h-14 items-center gap-1.5 rounded-md border-[1.5px] border-primary-200 bg-surface px-4 font-bold text-primary-800 hover:bg-primary-50"
              [attr.aria-pressed]="showMap()"
              (click)="showMap.set(!showMap())"
            >
              <app-icon [name]="showMap() ? 'list' : 'map'" [size]="18" />{{
                showMap() ? 'Lista' : 'Mapa'
              }}
            </button>
          </span>
        </div>

        <div
          class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 tablet:mx-0 tablet:flex-wrap tablet:px-0"
        >
          @for (f of quickFilters; track f.id) {
            <button
              appChip
              class="shrink-0"
              [selected]="amenities().includes(f.id)"
              (click)="toggleAmenity(f.id)"
            >
              {{ f.label }}
            </button>
          }
        </div>

        <div
          class="flex gap-2.5 rounded-[14px] bg-primary-50 px-3.5 py-3 text-[15px] leading-[22px]"
        >
          <app-icon name="calendar-days" [size]="20" class="mt-px text-primary-600" />
          <span
            >Ovo su sve rođendaonice {{ district() ? district()!.locative : c.locative }}. Kad
            izaberete datum, ostaju samo one koje su tog dana slobodne.</span
          >
        </div>

        @if (showMap()) {
          <app-venue-map
            class="h-[480px] rounded-[20px] border border-border"
            [markers]="markers()"
            [(selectedId)]="selectedId"
          />
          @if (selected(); as s) {
            <app-venue-tile [provider]="s" class="max-w-[360px]" showChips showCompare />
          }
        } @else {
          <div class="grid gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
            @for (p of visible(); track p.id) {
              <app-venue-tile [provider]="p" showFavorite showChips showCompare />
            } @empty {
              <p
                class="rounded-lg bg-surface-muted p-4 text-text-secondary tablet:col-span-2 desktop:col-span-3"
              >
                Nijedna rođendaonica {{ district() ? district()!.locative : c.locative }} nema sve
                izabrano.
                <button
                  type="button"
                  class="font-bold text-primary-700"
                  (click)="amenities.set([])"
                >
                  Ukloni filtere
                </button>
              </p>
            }
          </div>
          @if (venues().length > visible().length) {
            <button
              type="button"
              class="h-14 self-center rounded-[14px] border-2 border-primary-200 bg-surface px-7 font-bold text-primary-800 hover:bg-primary-50"
              (click)="limit.set(limit() + 9)"
            >
              Prikaži još {{ venues().length - visible().length }}
            </button>
          }
        }

        @if (district()) {
          <section class="mt-3 flex max-w-[760px] flex-col gap-2">
            <h2 class="text-[22px]">Kada rezervisati</h2>
            <p class="leading-[26px] text-ink-soft">
              Subote posle podne se popunjavaju 3–4 nedelje unapred, naročito u novembru i decembru.
              Ako vam je datum fiksan, pošaljite upit u dve-tri rođendaonice odjednom i izaberite
              onu koja prva potvrdi.
            </p>
            <span class="text-[13px] text-text-muted"
              >Tekst: redakcija Slavljenik.rs · ažurirano oktobar 2026.</span
            >
          </section>
        }

        <section aria-labelledby="city-faq" class="mt-3 max-w-[760px]">
          <h2 id="city-faq" class="mb-2 text-h2">Česta pitanja</h2>
          @for (q of faq(); track q.q; let first = $first) {
            <details class="group border-t border-border" [open]="first">
              <summary
                class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-2 font-bold"
              >
                {{ q.q
                }}<app-icon
                  name="chevron-down"
                  [size]="20"
                  class="transition-transform group-open:rotate-180"
                />
              </summary>
              <p class="mb-3.5 text-ink-soft">{{ q.a }}</p>
            </details>
          }
        </section>

        @if (district() && otherDistricts().length) {
          <nav aria-labelledby="city-other" class="flex max-w-[760px] flex-col gap-2">
            <h2 id="city-other" class="text-[22px]">Pogledajte i</h2>
            <h3 class="text-base">Drugi kvartovi</h3>
            <ul class="grid gap-1.5 tablet:grid-cols-2">
              @for (d of otherDistricts(); track d.id) {
                <li>
                  <a
                    [routerLink]="['/rodjendaonice', c.slug, d.slug]"
                    class="flex min-h-12 items-center justify-between rounded-[12px] border border-border bg-surface px-3.5 font-semibold text-text no-underline hover:border-primary-600 hover:text-text"
                    >Rođendaonice — {{ d.name
                    }}<span class="font-normal text-text-muted tabular-nums">{{ d.count }}</span></a
                  >
                </li>
              }
            </ul>
          </nav>
        }

        <app-compare-bar class="sticky bottom-24 z-20 tablet:bottom-4" />
      </div>
    }
  `,
})
export class CityPage {
  readonly citySlug = input.required<string>();
  readonly districtSlug = input<string>();

  private readonly store = inject(DemoStore);
  private readonly search = inject(SearchState);

  protected readonly sort = signal<CitySort>('rating');
  protected readonly limit = signal(9);
  protected readonly showMap = signal(false);
  protected readonly selectedId = signal<string | undefined>(undefined);
  protected readonly amenities = signal<string[]>([]);
  protected readonly quickFilters = QUICK_FILTERS;
  protected readonly sortOptions: SelectOption<CitySort>[] = [
    { value: 'rating', label: 'Najbolje ocenjene' },
    { value: 'price', label: 'Najniža cena' },
  ];

  protected readonly city = computed(() =>
    this.store.cities().find((c) => c.slug === this.citySlug()),
  );
  protected readonly district = computed(() =>
    this.city()?.districts.find((d) => d.slug === this.districtSlug()),
  );

  private readonly allVenues = computed(() =>
    this.store
      .providers()
      .filter(
        (p) => p.category === 'venue' && p.status === 'published' && p.cityId === this.city()?.id,
      ),
  );

  protected readonly venues = computed(() => {
    const d = this.district();
    const wanted = this.amenities();
    const list = this.allVenues().filter(
      (p) => (!d || p.districtId === d.id) && wanted.every((a) => this.hasAmenity(p, a)),
    );
    return this.sort() === 'price'
      ? [...list].sort((a, b) => priceFrom(a).amount - priceFrom(b).amount)
      : [...list].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  });
  protected readonly visible = computed(() => this.venues().slice(0, this.limit()));
  protected readonly countLabel = computed(() => venueCount(this.venues().length));
  protected readonly selected = computed(() =>
    this.venues().find((p) => p.id === this.selectedId()),
  );

  protected readonly districtCounts = computed(() => {
    const c = this.city();
    if (!c) return [];
    return c.districts
      .map((d) => ({ ...d, count: this.allVenues().filter((p) => p.districtId === d.id).length }))
      .filter((d) => d.count > 0)
      .sort((a, b) => b.count - a.count);
  });

  protected readonly markers = computed<MapMarker[]>(() =>
    this.venues().map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      label: formatDin(priceFrom(p).amount),
      state: 'free',
    })),
  );

  protected readonly otherDistricts = computed(() =>
    this.districtCounts().filter((d) => d.id !== this.district()?.id),
  );

  protected readonly intro = computed(() => {
    const d = this.district();
    if (!d) return '';
    return (
      DISTRICT_INTRO[d.id] ??
      `Ovde su sve igraonice i sale za dečje proslave ${d.locative} koje su na Slavljenik.rs, sa cenom za vaš broj dece i slobodnim terminima.`
    );
  });

  protected readonly faq = computed(() => {
    const prices = this.venues().map((p) => priceFrom(p));
    const perChild = prices.filter((p) => p.unit === 'po detetu').map((p) => p.amount * 15);
    const min = perChild.length ? Math.min(...perChild) : 12000;
    const max = perChild.length ? Math.max(...perChild) : 27000;
    return [
      {
        q: `Koliko košta rođendan u rođendaonici ${this.district()?.locative ?? this.city()?.locative ?? ''}?`,
        a: `Za 15 dece cene na ovoj strani idu od ${formatDin(min)} do ${formatDin(max)} za dva sata. Tačnu cenu za vaš broj dece vidite na svakoj kartici.`,
      },
      {
        q: 'Koliko ranije treba rezervisati?',
        a: 'Subote posle podne se pune 3–4 nedelje unapred. Radnim danima je obično dovoljna nedelja.',
      },
      {
        q: 'Mogu li da donesem svoju tortu?',
        a: 'Kod većine možete — piše na profilu svake rođendaonice, pod „Pravila“.',
      },
      ...(this.district()
        ? [
            { q: 'Ima li parkinga?', a: this.parkingAnswer() },
            {
              q: 'Šta ako moram da otkažem?',
              a: 'Svaka rođendaonica ima svoj rok za besplatno otkazivanje (obično 3–14 dana). Rok vidite pre slanja upita i u potvrdi.',
            },
          ]
        : []),
    ];
  });

  protected toggleAmenity(id: string) {
    this.amenities.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  private hasAmenity(p: Provider, id: string): boolean {
    if (hasFeature(p, id)) return true;
    return (
      id === 'animator' && p.packages.some((pkg) => pkg.includes.some((i) => /animator/i.test(i)))
    );
  }

  /** Names the venues in the district that have their own parking. */
  private parkingAnswer(): string {
    const d = this.district()!;
    const all = this.allVenues().filter((p) => p.districtId === d.id);
    const names = all.filter((p) => p.amenityIds.includes('parking')).map((p) => p.name);
    if (!names.length) {
      return `Rođendaonice ${d.locative} nemaju svoj parking. Subotom posle podne uglavnom ima mesta u bočnim ulicama.`;
    }
    if (names.length === all.length) return `Sve rođendaonice ${d.locative} imaju svoj parking.`;
    const list =
      names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} i ${names.at(-1)}`;
    return `${list} ${names.length === 1 ? 'ima' : 'imaju'} svoj parking. Kod ostalih je ulični parking, subotom posle podne uglavnom ima mesta u bočnim ulicama.`;
  }

  constructor() {
    effect(() => {
      const c = this.city();
      if (c?.open) {
        const d = this.district();
        const keep = untracked(this.search.criteria).districtIds.filter((id) =>
          c.districts.some((x) => x.id === id),
        );
        untracked(() => this.search.update({ cityId: c.id, districtIds: d ? [d.id] : keep }));
      }
    });
  }
}
