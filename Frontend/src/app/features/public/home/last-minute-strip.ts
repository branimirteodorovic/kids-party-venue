import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OffersApi } from '../../../core/api/offers-api';
import { DemoStore } from '../../../demo/demo-store';
import { SearchState } from '../search/search-state';
import { lastMinuteDates, lastMinuteDeals, thisWeekend } from '../../../core/domain/offers';
import { priceFrom } from '../../../core/domain/pricing';
import { Photo } from '../../../shared/ui/media/photo';
import { Icon } from '../../../shared/ui/icon/icon';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import { formatShort, todayIso } from '../../../shared/util/dates';

/** "Last minute ovog vikenda u Novom Sadu": open slots with a discount, one tap from the inquiry. */
@Component({
  selector: 'app-last-minute-strip',
  imports: [RouterLink, Photo, Icon, OfferBadge],
  template: `
    @if (strip(); as s) {
      <section aria-labelledby="home-lm" class="border-y border-accent-200 bg-accent-50">
        <div
          class="mx-auto flex max-w-[1200px] flex-col gap-4 py-7 pl-4 tablet:px-6 desktop:gap-6 desktop:px-8 desktop:py-12"
        >
          <div class="flex items-end justify-between gap-3 pr-4 tablet:pr-0">
            <div class="flex flex-col gap-1">
              <h2
                id="home-lm"
                class="flex items-start gap-2 text-h2 desktop:text-[30px] desktop:leading-[38px]"
              >
                <app-icon name="zap" [size]="26" class="mt-0.5 shrink-0 text-accent-700" />{{
                  s.heading
                }}
              </h2>
              <span class="text-text-secondary">Slobodni termini sa popustom, samo kratko.</span>
            </div>
            <a
              routerLink="/pretraga"
              [queryParams]="searchQuery()"
              class="inline-flex h-12 shrink-0 items-center gap-1 px-2 font-semibold"
            >
              Sve ponude<app-icon name="chevron-right" [size]="20" class="hidden tablet:block" />
            </a>
          </div>
          <ul
            class="flex [scrollbar-width:none] gap-3 overflow-x-auto pr-4 desktop:grid desktop:grid-cols-4 desktop:gap-5 desktop:overflow-visible desktop:pr-0"
          >
            @for (d of s.deals; track d.offer.id + d.slot.date + d.slot.start) {
              <li class="w-[272px] shrink-0 desktop:w-auto">
                <a
                  [routerLink]="['/prostor', d.provider.slug]"
                  [queryParams]="{ datum: d.slot.date, termin: d.slot.start, deca: kids() }"
                  class="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface text-text no-underline hover:border-border-strong hover:text-text hover:shadow-raised"
                >
                  <span class="relative block">
                    <app-photo
                      [photo]="d.provider.photos[0]"
                      class="h-[150px] w-full"
                      [iconSize]="28"
                    />
                    <app-offer-badge
                      [label]="d.deal.label"
                      class="absolute bottom-3 left-3 shadow-[0_1px_4px_rgb(31_27_24/0.3)]"
                    />
                  </span>
                  <span class="flex flex-1 flex-col gap-1.5 p-3.5">
                    <span class="flex flex-col leading-[22px]">
                      <strong class="text-body-lg">{{ d.provider.name }}</strong>
                      <span class="text-caption text-text-muted">{{ d.provider.area }}</span>
                    </span>
                    <span
                      class="inline-flex h-9 items-center gap-1.5 self-start rounded-md bg-accent-50 px-2.5 font-bold text-accent-800 tabular-nums"
                      ><app-icon name="clock" [size]="16" />{{ short(d.slot.date) }} ·
                      {{ d.slot.end ? range(d.slot.start, d.slot.end) : d.slot.start }}</span
                    >
                    <span class="mt-auto pt-1">
                      @if (d.deal.perChild; as pc) {
                        <span class="text-text-muted">od </span>
                        <span class="text-text-muted line-through">{{ din(pc.regular) }}</span>
                        <strong class="font-heading text-xl text-accent-700">
                          {{ din(pc.offer) }}</strong
                        >
                        <span class="text-text-muted"> po detetu</span>
                      } @else {
                        <span class="text-text-muted line-through">{{
                          din(d.deal.estimate.regular)
                        }}</span>
                        <strong class="font-heading text-xl text-accent-700">
                          {{ din(d.deal.estimate.offer) }}</strong
                        >
                        <span class="text-text-muted"> {{ unitOf(d.provider) }}</span>
                      }
                    </span>
                  </span>
                </a>
              </li>
            }
          </ul>
        </div>
      </section>
    }
  `,
})
export class LastMinuteStrip {
  private readonly offers = inject(OffersApi);
  private readonly store = inject(DemoStore);
  private readonly state = inject(SearchState);
  private readonly today = todayIso();

  protected readonly kids = computed(() => this.state.criteria().kids);

  /** This weekend's slots; if none, the next 7 days'. Hidden when there are none. */
  protected readonly strip = computed(() => {
    const city = this.state.city();
    const find = (days: string[]) =>
      lastMinuteDeals(
        this.offers.live(),
        this.store.providers(),
        city.id,
        days,
        this.kids(),
        this.today,
      ).slice(0, 8);
    const weekend = find(thisWeekend(this.today));
    if (weekend.length) {
      return { heading: `Last minute ovog vikenda ${city.locative}`, deals: weekend };
    }
    const week = find(lastMinuteDates(this.today));
    return week.length
      ? { heading: `Last minute ove nedelje ${city.locative}`, deals: week }
      : undefined;
  });

  /** "Sve ponude": search with only offers. */
  protected readonly searchQuery = computed(() =>
    this.state.toQuery(
      { ...this.state.criteria(), date: undefined, dateTo: undefined, districtIds: [] },
      { ages: [], amenities: [], sort: 'recommended', offersOnly: true },
    ),
  );

  protected din = formatDin;
  protected short = formatShort;
  protected range = formatTimeRange;

  /** "za 15 dece" for per-child prices, "paket" for flat ones. */
  protected unitOf(p: Parameters<typeof priceFrom>[0]) {
    return priceFrom(p).unit === 'po detetu' ? `za ${this.kids()} dece` : 'paket';
  }
}
