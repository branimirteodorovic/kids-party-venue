import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { City } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { DemoStore } from '../../../demo/demo-store';
import { venueCount } from '../search/place-sheets';

const GRADIENTS = [
  'linear-gradient(135deg, #FFD9C2, #FFE9DC)',
  'linear-gradient(135deg, #CDE4F7, #E3F0FB)',
  'linear-gradient(135deg, #D8EFD9, #E8F6E9)',
  'linear-gradient(135deg, #EBDDF7, #F4ECFB)',
];

@Component({
  selector: 'app-city-card',
  imports: [RouterLink, Icon],
  template: `
    <a
      [routerLink]="['/rodjendaonice', city().slug]"
      class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface text-text no-underline hover:border-border-strong hover:text-text hover:shadow-raised"
    >
      <div
        class="relative flex h-[120px] items-center justify-center text-ink/25 desktop:h-40"
        [style.background]="gradient()"
      >
        <app-icon name="map-pin" [size]="40" />
        @if (last()) {
          <span
            class="absolute top-2.5 left-2.5 inline-flex h-[26px] items-center rounded-full bg-white px-2.5 text-[13px] font-bold text-accent-800"
            >poslednji put</span
          >
        }
      </div>
      <div class="flex items-center gap-2 px-4 py-3.5">
        <span class="flex-1 leading-6">
          <strong class="font-heading text-2xl font-extrabold">{{ city().name }}</strong
          ><br />
          <span class="text-text-secondary tabular-nums">{{ count() }}</span>
        </span>
        <app-icon name="arrow-right" [size]="22" class="text-primary-600" />
      </div>
    </a>
  `,
})
export class CityCard {
  readonly city = input.required<City>();
  readonly last = input(false);
  readonly index = input(0);

  private readonly store = inject(DemoStore);
  protected readonly gradient = computed(() => GRADIENTS[this.index() % GRADIENTS.length]);
  protected readonly count = computed(() =>
    venueCount(
      this.store
        .providers()
        .filter(
          (p) => p.category === 'venue' && p.status === 'published' && p.cityId === this.city().id,
        ).length,
    ),
  );
}
