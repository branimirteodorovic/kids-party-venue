import { booleanAttribute, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Provider } from '../../../core/models';
import { Photo } from '../../../shared/ui/media/photo';
import { Icon } from '../../../shared/ui/icon/icon';
import { SponsoredLabel } from '../../../shared/ui/badge/badge';
import { priceFrom } from '../../../core/domain/pricing';
import { formatDin } from '../../../shared/util/format';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { CompareState } from '../compare/compare-state';
import { AddToPlan } from '../plan/add-to-plan';

/** A compact venue card for the home and city pages: photo, name, rating, one line, price. */
@Component({
  selector: 'app-venue-tile',
  imports: [RouterLink, Photo, Icon, SponsoredLabel, AddToPlan],
  template: `
    @let p = provider();
    <article
      class="relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface hover:border-border-strong hover:shadow-raised"
    >
      <app-photo
        [photo]="p.photos[0]"
        class="aspect-4/3 w-full"
        [class.h-[180px]]="fixedHeight()"
        [iconSize]="28"
      />
      @if (p.sponsored) {
        <app-sponsored-label overlay class="absolute top-3 left-3" />
      }
      @if (showFavorite()) {
        <button
          type="button"
          class="absolute top-2 right-2 z-10 flex size-11 items-center justify-center rounded-full bg-white/92"
          [class]="favorite() ? 'text-danger-fg' : 'text-text'"
          [attr.aria-label]="'Sačuvaj ' + p.name"
          [attr.aria-pressed]="favorite()"
          (click)="session.toggleFavorite(p.id)"
        >
          <app-icon name="heart" [size]="20" [filled]="favorite()" />
        </button>
      }
      <div class="flex flex-1 flex-col gap-1.5 p-3.5 tablet:p-4">
        <div class="flex justify-between gap-2">
          <a
            [routerLink]="[p.category === 'venue' ? '/prostor' : '/usluga', p.slug]"
            class="text-body-lg leading-6 font-bold text-text no-underline after:absolute after:inset-0 hover:text-text hover:underline"
            >{{ p.name }}</a
          >
          @if (p.reviewCount) {
            <span class="flex shrink-0 items-center gap-1"
              ><app-icon name="star" [size]="16" filled class="text-accent-600" /><strong>{{
                rating()
              }}</strong></span
            >
          }
        </div>
        <span class="text-caption text-text-muted tablet:text-body">{{ line() }}</span>
        @if (chips().length) {
          <div class="flex flex-wrap gap-1.5">
            @for (c of chips(); track c) {
              <span
                class="inline-flex h-[26px] items-center rounded-full bg-surface-muted px-[9px] text-[13px] font-semibold"
                >{{ c }}</span
              >
            }
          </div>
        }
        <span class="mt-auto">
          @if (price().from) {
            <span class="text-text-muted">od </span>
          }
          <strong class="font-heading text-xl">{{ din(price().amount) }}</strong>
          <span class="text-text-muted"> {{ price().unit }}</span>
        </span>
        @if (showCompare()) {
          <div class="relative z-10 flex items-center gap-2 pt-1.5">
            <label
              class="inline-flex min-h-11 flex-1 cursor-pointer items-center gap-2 text-sm font-semibold"
            >
              <input
                type="checkbox"
                class="peer sr-only"
                [checked]="compare.has(p.id)"
                [disabled]="!compare.has(p.id) && compare.ids().length >= 3"
                (change)="compare.toggle(p.id)"
              />
              <span
                class="flex size-[22px] items-center justify-center rounded-[6px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-600"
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
          </div>
        }
      </div>
    </article>
  `,
  host: { class: 'block' },
})
export class VenueTile {
  readonly provider = input.required<Provider>();
  readonly showFavorite = input(false, { transform: booleanAttribute });
  readonly showChips = input(false, { transform: booleanAttribute });
  readonly fixedHeight = input(false, { transform: booleanAttribute });
  readonly showCompare = input(false, { transform: booleanAttribute });

  protected readonly session = inject(SessionService);
  protected readonly compare = inject(CompareState);
  private readonly store = inject(DemoStore);

  protected readonly price = computed(() => priceFrom(this.provider()));
  protected readonly rating = computed(() => this.provider().rating.toFixed(1).replace('.', ','));
  protected readonly favorite = computed(() =>
    this.session.favorites().includes(this.provider().id),
  );
  private readonly amenityLabels = computed(() =>
    this.store
      .amenities()
      .filter((a) => this.provider().amenityIds.includes(a.id))
      .map((a) => a.label),
  );
  protected readonly line = computed(() => {
    const p = this.provider();
    const first = this.showChips() ? undefined : this.amenityLabels()[0]?.toLowerCase();
    return [p.area.replace(/ \d+$/, ''), `do ${p.kidsCapacity} dece`, first]
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly chips = computed(() =>
    this.showChips() ? this.amenityLabels().slice(0, 2) : [],
  );
  protected din = formatDin;
}
