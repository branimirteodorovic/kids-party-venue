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

type CitySort = 'rating' | 'price';

/** /rodjendaonice/novi-sad — every venue in the city; choosing a date leads to the results. */
@Component({
  selector: 'app-city-page',
  imports: [RouterLink, SearchForm, VenueTile, Icon, Select, VenueMap, CityNotOpen],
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
          <p class="text-[17px] text-ink-soft">
            {{ countLabel() }} sa cenama i ocenama roditelja — izaberite datum i vidite koje su tog
            dana slobodne.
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
            <app-venue-tile [provider]="s" class="max-w-[360px]" showChips />
          }
        } @else {
          <div class="grid gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
            @for (p of visible(); track p.id) {
              <app-venue-tile [provider]="p" showFavorite showChips />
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
    const list = this.allVenues().filter((p) => !d || p.districtId === d.id);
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

  protected readonly faq = computed(() => {
    const prices = this.venues().map((p) => priceFrom(p));
    const perChild = prices.filter((p) => p.unit === 'po detetu').map((p) => p.amount * 15);
    const min = perChild.length ? Math.min(...perChild) : 12000;
    const max = perChild.length ? Math.max(...perChild) : 27000;
    return [
      {
        q: `Koliko košta rođendan u rođendaonici ${this.city()?.locative ?? ''}?`,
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
    ];
  });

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
