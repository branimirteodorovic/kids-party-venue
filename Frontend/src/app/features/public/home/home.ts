import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SearchForm } from '../search/search-form';
import { SearchState } from '../search/search-state';
import { VenueTile } from '../shared/venue-tile';
import { Icon } from '../../../shared/ui/icon/icon';
import { DemoStore } from '../../../demo/demo-store';
import { SponsoredLabel } from '../../../shared/ui/badge/badge';
import { HowItWorksArt } from './how-it-works-art';

@Component({
  selector: 'app-home',
  imports: [SearchForm, VenueTile, Icon, RouterLink, SponsoredLabel, HowItWorksArt],
  template: `
    <!-- Hero + search -->
    <section
      class="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 pt-5 pb-7 tablet:px-6 desktop:gap-8 desktop:px-8 desktop:pt-14 desktop:pb-16"
    >
      <div class="grid items-center gap-10 desktop:grid-cols-2">
        <div class="flex flex-col gap-2 desktop:gap-4">
          <h1
            class="text-[28px] leading-[34px] tracking-[-0.2px] text-balance desktop:text-[52px] desktop:leading-[1.12] desktop:tracking-[-0.5px]"
          >
            Pronađite slobodnu rođendaonicu
            {{ multiCity() ? 'za svoj datum' : state.city().locative }}
          </h1>
          <p class="text-text-secondary desktop:text-xl desktop:leading-[30px]">
            Slobodni termini, jasne cene i upit bez pozivanja.
          </p>
        </div>
        <div
          aria-hidden="true"
          class="hidden grid-cols-3 grid-rows-[112px_112px] gap-3 desktop:grid"
        >
          <div
            class="col-span-2 row-span-2 flex items-center justify-center rounded-3xl bg-primary-100 text-caption text-primary-500"
          >
            Fotografija prostora
          </div>
          <div
            class="flex items-center justify-center rounded-[20px] bg-accent-100 text-caption text-accent-700"
          >
            Torta
          </div>
          <div
            class="flex items-center justify-center rounded-[20px] bg-paid-bg text-caption text-paid-fg"
          >
            Igra
          </div>
        </div>
      </div>
      <app-search-form class="mt-3 desktop:mt-0" />
      <span
        class="flex items-center justify-center gap-1.5 pt-1 text-caption text-text-muted desktop:-mt-4 desktop:justify-start"
      >
        <app-icon name="check" [size]="16" class="text-success-fg" />Gledanje bez naloga · nalog tek
        za rezervaciju
      </span>
    </section>

    <!-- How it works -->
    <section
      class="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-8 tablet:px-6 desktop:gap-8 desktop:px-8 desktop:py-16"
    >
      <h2 class="text-h2 desktop:text-[30px] desktop:leading-[38px]">Kako radi</h2>
      <ol class="flex flex-col gap-4 desktop:grid desktop:grid-cols-3 desktop:gap-8">
        @for (step of steps; track step.title) {
          <li class="flex items-center gap-4 desktop:flex-col desktop:items-start desktop:gap-3">
            <app-how-it-works-art [step]="$index" class="shrink-0" />
            <span class="flex flex-col desktop:gap-3">
              <span class="text-caption font-bold text-primary-600">Korak {{ $index + 1 }}</span>
              <strong class="text-body-lg desktop:text-[22px] desktop:leading-7">{{
                step.title
              }}</strong>
              <span class="text-text-muted desktop:text-body-lg">{{ step.text }}</span>
            </span>
          </li>
        }
      </ol>
    </section>

    <!-- Popular -->
    <section class="border-t border-surface-sunken bg-surface">
      <div
        class="mx-auto flex max-w-[1200px] flex-col gap-4 py-8 pl-4 tablet:px-6 desktop:gap-6 desktop:px-8 desktop:py-16"
      >
        <div class="flex items-center justify-between pr-2 tablet:pr-0">
          <h2 class="text-h2 desktop:text-[30px] desktop:leading-[38px]">Popularne rođendaonice</h2>
          <a
            [routerLink]="['/rodjendaonice', state.city().slug]"
            class="inline-flex h-12 items-center gap-1 px-2 font-semibold"
          >
            <span class="desktop:hidden">Sve</span
            ><span class="hidden desktop:inline">Sve rođendaonice</span>
            <app-icon name="chevron-right" [size]="20" class="hidden desktop:block" />
          </a>
        </div>
        <div
          class="flex [scrollbar-width:none] gap-3 overflow-x-auto pr-4 desktop:grid desktop:grid-cols-4 desktop:gap-5 desktop:overflow-visible desktop:pr-0"
        >
          @for (p of popular(); track p.id) {
            <app-venue-tile [provider]="p" class="w-[280px] shrink-0 desktop:w-auto" />
          }
        </div>
      </div>
    </section>

    <!-- Neighbourhoods -->
    <section
      class="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 tablet:px-6 desktop:gap-6 desktop:px-8 desktop:py-16"
    >
      <h2 class="text-h2 desktop:text-[30px] desktop:leading-[38px]">
        Rođendaonice po delovima grada
      </h2>
      <div
        class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface desktop:grid desktop:grid-cols-3 desktop:gap-3 desktop:overflow-visible desktop:border-0 desktop:bg-transparent"
      >
        @for (d of districts(); track d.id; let last = $last) {
          <a
            [routerLink]="['/rodjendaonice', state.city().slug, d.slug]"
            class="flex min-h-14 items-center justify-between pr-3 pl-4 font-semibold text-text no-underline hover:bg-surface-muted hover:text-text desktop:min-h-16 desktop:rounded-[14px] desktop:border desktop:border-border desktop:bg-surface desktop:px-4"
            [class.border-b]="!last"
            [class.border-surface-sunken]="!last"
          >
            Rođendaonice {{ d.locative
            }}<app-icon name="chevron-right" [size]="20" class="text-text-muted" />
          </a>
        }
      </div>
      <a
        [routerLink]="['/rodjendaonice', state.city().slug]"
        class="inline-flex h-12 items-center self-start font-semibold desktop:hidden"
        >Svi delovi grada i okolina</a
      >
    </section>

    <!-- Trust -->
    <section class="bg-primary-50">
      <div
        class="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 tablet:px-6 desktop:gap-8 desktop:px-8 desktop:py-16"
      >
        <h2 class="text-h2 desktop:text-[30px] desktop:leading-[38px]">
          Zašto roditelji veruju Slavljenik.rs
        </h2>
        <div class="flex flex-col gap-4 desktop:grid desktop:grid-cols-3 desktop:gap-8">
          @for (t of trust; track t.title) {
            <div class="flex items-start gap-3.5 desktop:gap-4">
              <span
                class="flex size-11 shrink-0 items-center justify-center rounded-full bg-white desktop:size-14"
                [class]="t.color"
              >
                <app-icon [name]="t.icon" [size]="22" [filled]="t.icon === 'star'" />
              </span>
              <span class="flex flex-col desktop:gap-1">
                <strong class="text-body-lg desktop:text-xl">{{ t.title }}</strong>
                <span class="text-text-secondary desktop:text-body-lg">
                  {{ t.text }}
                  @if (t.sponsored) {
                    <app-sponsored-label class="ml-1 h-6! px-2! align-middle text-[13px]!" />
                  }
                </span>
              </span>
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class Home {
  protected readonly state = inject(SearchState);
  private readonly store = inject(DemoStore);

  protected readonly multiCity = computed(() => this.state.openCities().length > 1);

  protected readonly popular = computed(() => {
    const venues = this.store
      .providers()
      .filter(
        (p) =>
          p.category === 'venue' && p.status === 'published' && p.cityId === this.state.city().id,
      );
    const sponsored = venues.find((p) => p.sponsored);
    const top = venues
      .filter((p) => p !== sponsored)
      .sort(
        (a, b) => b.rating * Math.log(b.reviewCount + 2) - a.rating * Math.log(a.reviewCount + 2),
      );
    const list = [top[0], sponsored, ...top.slice(1)].filter((p) => !!p);
    return list.slice(0, 4);
  });

  protected readonly districts = computed(() => {
    const ids = new Set(
      this.store
        .providers()
        .filter(
          (p) =>
            p.category === 'venue' && p.status === 'published' && p.cityId === this.state.city().id,
        )
        .map((p) => p.districtId),
    );
    return this.state
      .city()
      .districts.filter((d) => ids.has(d.id))
      .slice(0, 9);
  });

  protected readonly steps = [
    { title: 'Izaberi datum', text: 'I koliko dece dolazi.' },
    { title: 'Pogledaj slobodne termine i cene', text: 'Samo prostori koji su tog dana slobodni.' },
    { title: 'Rezerviši termin', text: 'Nalog pravite tek sada — samo broj telefona i SMS kod.' },
  ];

  protected readonly trust = [
    {
      icon: 'star',
      color: 'text-accent-600',
      title: 'Prave recenzije',
      text: 'Ocenu može da ostavi samo roditelj koji je imao proslavu.',
    },
    {
      icon: 'banknote',
      color: 'text-paid-fg',
      title: 'Jasne cene',
      text: 'Ukupnu cenu vidite pre nego što pošaljete upit.',
    },
    {
      icon: 'tag',
      color: 'text-accent-800',
      title: 'Sponzorisano je uvek označeno',
      text: 'Plaćene pozicije nose oznaku',
      sponsored: true,
    },
  ];
}
