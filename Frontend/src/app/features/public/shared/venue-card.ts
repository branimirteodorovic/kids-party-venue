import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SearchResult } from '../../../core/domain/search';
import { Photo } from '../../../shared/ui/media/photo';
import { Icon } from '../../../shared/ui/icon/icon';
import { Rating } from '../../../shared/ui/feedback/display';
import { SponsoredLabel } from '../../../shared/ui/badge/badge';
import { SessionService } from '../../../core/session';
import { CompareState } from '../compare/compare-state';
import { AddToPlan } from '../plan/add-to-plan';
import { DemoStore } from '../../../demo/demo-store';
import { priceFrom } from '../../../core/domain/pricing';
import { formatDin, pluralSr } from '../../../shared/util/format';
import { formatShort, formatOn } from '../../../shared/util/dates';
import { formatTimeRange } from '../../../shared/util/format';

const REVIEW_FORMS = { one: 'ocena', few: 'ocene', other: 'ocena' };

/** A search result: photo left on desktop, on top on a phone. Free slots link straight to the profile. */
@Component({
  selector: 'app-venue-card',
  host: { class: '@container block' },
  imports: [RouterLink, Photo, Icon, Rating, SponsoredLabel, AddToPlan],
  template: `
    @let p = result().provider;
    <article
      class="flex flex-col overflow-hidden rounded-lg bg-surface transition-shadow @xl:flex-row"
      [class]="highlighted() ? 'border-2 border-primary-600 shadow-raised' : 'border border-border'"
      (mouseenter)="hover.emit(p.id)"
      (mouseleave)="hover.emit(undefined)"
    >
      <div class="relative h-[220px] shrink-0 @xl:h-auto @xl:min-h-[236px] @xl:w-[240px]">
        <app-photo [photo]="p.photos[photoIndex()]" class="size-full" [iconSize]="28" />
        @if (p.sponsored) {
          <app-sponsored-label overlay class="absolute top-3 left-3" />
        }
        <button
          type="button"
          class="absolute top-2 right-2 flex size-12 items-center justify-center rounded-full bg-white/95 @xl:size-11"
          [class]="favorite() ? 'text-danger-fg' : 'text-text'"
          [attr.aria-label]="(favorite() ? 'Sačuvano: ' : 'Sačuvaj ') + p.name"
          [attr.aria-pressed]="favorite()"
          (click)="session.toggleFavorite(p.id)"
        >
          <app-icon name="heart" [size]="20" [filled]="favorite()" />
        </button>
        @if (p.photos.length > 1) {
          <button
            type="button"
            class="absolute top-[calc(50%-18px)] left-2 hidden size-9 items-center justify-center rounded-full bg-white/95 @xl:flex"
            aria-label="Prethodna fotografija"
            (click)="step(-1)"
          >
            <app-icon name="chevron-left" [size]="18" />
          </button>
          <button
            type="button"
            class="absolute top-[calc(50%-18px)] right-2 hidden size-9 items-center justify-center rounded-full bg-white/95 @xl:flex"
            aria-label="Sledeća fotografija"
            (click)="step(1)"
          >
            <app-icon name="chevron-right" [size]="18" />
          </button>
          <span
            class="absolute right-3 bottom-3 inline-flex h-7 items-center rounded-full bg-ink/72 px-2.5 text-[13px] font-semibold text-white @xl:hidden"
          >
            {{ photoIndex() + 1 }} / {{ p.photos.length }}
          </span>
          <span
            class="absolute bottom-2.5 left-1/2 hidden -translate-x-1/2 gap-[5px] @xl:flex"
            aria-hidden="true"
          >
            @for (ph of p.photos.slice(0, 5); track $index) {
              <span
                class="size-[7px] rounded-full"
                [class]="$index === photoIndex() % 5 ? 'bg-white' : 'bg-white/60'"
              ></span>
            }
          </span>
        }
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-2 px-4 pt-3.5 pb-4 @xl:px-[18px] @xl:py-4">
        <div class="flex justify-between gap-3">
          <div class="flex flex-col leading-[22px] @xl:leading-[26px]">
            <a
              [routerLink]="['/prostor', p.slug]"
              [queryParams]="linkQuery()"
              class="text-[19px] font-bold text-text no-underline hover:underline @xl:text-xl"
              >{{ p.name }}</a
            >
            <span class="text-text-muted">{{ p.area }}</span>
          </div>
          <app-rating [value]="p.rating" [count]="p.reviewCount" [size]="17" class="self-start" />
        </div>
        <span class="flex items-center gap-1.5 text-ink-soft">
          <app-icon name="users" [size]="18" class="text-text-muted" />do {{ p.kidsCapacity }} dece
          · {{ p.adultsCapacity }} odraslih
        </span>
        @if (amenities().length) {
          <ul
            aria-label="Pogodnosti"
            class="grid grid-cols-2 gap-x-3 gap-y-1 text-caption text-text-secondary @xl:flex @xl:flex-wrap @xl:gap-x-3.5"
          >
            @for (a of amenities(); track a.id) {
              <li class="flex items-center gap-[5px]">
                <app-icon [name]="a.icon" [size]="17" />{{ a.label }}
              </li>
            }
          </ul>
        }

        @if (result().available && result().days.length) {
          <div class="flex flex-col gap-1.5 pt-1">
            @for (day of result().days.slice(0, 2); track day.date) {
              <span class="flex items-center gap-1.5 text-caption font-bold text-success-fg">
                <app-icon name="circle-check" [size]="16" />Slobodno {{ on(day.date) }}
              </span>
              <div class="grid grid-cols-2 gap-2 @xl:flex @xl:flex-wrap">
                @for (slot of day.slots.slice(0, 4); track slot.id) {
                  <a
                    [routerLink]="['/prostor', p.slug]"
                    [queryParams]="slotQuery(day.date, slot.start)"
                    class="flex h-12 items-center justify-center rounded-md border-[1.5px] border-primary-600 bg-surface px-3.5 font-bold text-primary-800 tabular-nums no-underline hover:bg-primary-50 hover:text-primary-800 @xl:h-11"
                    >{{ range(slot.start, slot.end) }}</a
                  >
                }
              </div>
            }
          </div>
        } @else if (!result().available) {
          <div class="mt-1 flex flex-col gap-1.5 rounded-md bg-surface-muted p-3">
            <span class="flex items-center gap-1.5 font-bold text-text-secondary"
              ><app-icon name="circle-minus" [size]="18" />Nema slobodnih termina tog dana</span
            >
            @if (result().nextFree; as next) {
              <span class="flex flex-wrap items-center gap-2">
                <span class="text-text-secondary">Najbliži slobodan:</span>
                <a
                  [routerLink]="['/prostor', p.slug]"
                  [queryParams]="{ datum: next, deca: kids() }"
                  class="inline-flex h-11 items-center rounded-md border-[1.5px] border-border-input bg-surface px-3.5 font-bold text-text no-underline hover:border-primary-600 hover:text-text"
                  >{{ short(next) }}</a
                >
              </span>
            }
          </div>
        }

        <div class="mt-auto flex flex-wrap items-end justify-between gap-3 pt-1">
          <label
            class="flex min-h-11 cursor-pointer items-center gap-2 text-caption text-text-secondary"
          >
            <input
              type="checkbox"
              class="peer sr-only"
              [checked]="compare.has(p.id)"
              (change)="compare.toggle(p.id)"
            />
            <span
              class="flex size-[22px] items-center justify-center rounded-[6px] peer-focus-visible:shadow-[0_0_0_2px_white,0_0_0_5px_var(--color-primary-600)]"
              [class]="
                compare.has(p.id) ? 'bg-primary-600 text-white' : 'border-2 border-border-input'
              "
            >
              @if (compare.has(p.id)) {
                <app-icon name="check" [size]="16" />
              }
            </span>
            Uporedi
          </label>
          <app-add-to-plan [providerId]="p.id" />
          <span class="ml-auto flex flex-col items-end text-right leading-[22px]">
            <span>
              @if (price().from) {
                <span class="text-text-muted">{{
                  price().unit === 'po detetu' ? 'od ' : 'Paket od '
                }}</span>
              } @else {
                <span class="text-text-muted">Paket od </span>
              }
              <strong class="font-heading text-[21px] font-extrabold @xl:text-[22px]">{{
                din(price().amount)
              }}</strong>
              @if (price().unit === 'po detetu') {
                <span class="text-text-muted"> po detetu</span>
              }
            </span>
            <span class="text-[13px] text-text-muted @xl:text-caption">{{ priceNote() }}</span>
          </span>
        </div>
      </div>
    </article>
  `,
})
export class VenueCard {
  readonly result = input.required<SearchResult>();
  readonly kids = input(15);
  readonly highlighted = input(false);
  readonly hover = output<string | undefined>();

  protected readonly session = inject(SessionService);
  protected readonly compare = inject(CompareState);
  private readonly store = inject(DemoStore);

  protected readonly photoIndex = signal(0);
  protected readonly favorite = computed(() =>
    this.session.favorites().includes(this.result().provider.id),
  );
  protected readonly price = computed(() => priceFrom(this.result().provider));
  protected readonly amenities = computed(() => {
    const ids = this.result().provider.amenityIds;
    return this.store
      .amenities()
      .filter((a) => ids.includes(a.id) && (a.filter || a.id === 'cafe'))
      .slice(0, 4);
  });
  protected readonly priceNote = computed(() => {
    const p = this.result().provider;
    if (this.price().unit === 'po detetu') {
      return `oko ${formatDin(this.result().estimate)} za ${this.kids()} dece`;
    }
    const pkg = p.packages.reduce((a, b) => (a.price <= b.price ? a : b));
    return `do ${pkg.maxKids ?? p.kidsCapacity} dece, ${pkg.durationHours} sata`;
  });
  protected readonly linkQuery = computed(() => {
    const first = this.result().days[0];
    return { datum: first?.date, deca: this.kids() };
  });

  protected din = formatDin;
  protected short = formatShort;
  protected on = formatOn;
  protected range = formatTimeRange;
  protected reviews(n: number) {
    return pluralSr(n, REVIEW_FORMS);
  }

  protected slotQuery(date: string, start: string) {
    return { datum: date, termin: start, deca: this.kids() };
  }

  protected step(delta: number) {
    const n = this.result().provider.photos.length;
    this.photoIndex.update((i) => (i + delta + n) % n);
  }
}
