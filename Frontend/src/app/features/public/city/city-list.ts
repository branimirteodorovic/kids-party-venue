import { Component, computed, effect, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SearchState } from '../search/search-state';
import { CityCard } from './city-card';
import { Icon } from '../../../shared/ui/icon/icon';

/** /rodjendaonice — only meaningful with more than one open city; otherwise it goes straight to the city. */
@Component({
  selector: 'app-city-list',
  imports: [CityCard, RouterLink, Icon],
  template: `
    <div class="mx-auto flex max-w-[1100px] flex-col gap-5 px-4 pt-6 pb-12 tablet:px-8">
      <div>
        <h1 class="text-[30px] desktop:text-[40px]">Izaberite grad</h1>
        <p class="mt-1.5 text-[17px] text-ink-soft">
          Rođendaonice sa slobodnim terminima u gradovima u kojima već radimo.
        </p>
      </div>
      <div class="grid gap-4 desktop:grid-cols-3">
        @for (c of cities(); track c.id) {
          <app-city-card [city]="c" [index]="$index" [last]="c.id === search.city().id" />
        }
      </div>
      <div class="flex gap-2.5 rounded-[14px] bg-surface-muted px-4 py-3.5 leading-[23px]">
        <app-icon name="info" [size]="20" class="mt-0.5 text-text-secondary" />
        <span>
          Gradove otvaramo jedan po jedan, kad se u njima prijavi dovoljno rođendaonica.
          <a routerLink="/za-ponudjace" class="font-bold">Imate rođendaonicu? Prijavite je.</a>
        </span>
      </div>
    </div>
  `,
})
export class CityList {
  private readonly store = inject(DemoStore);
  protected readonly search = inject(SearchState);
  protected readonly cities = computed(() => this.store.cities().filter((c) => c.open));

  constructor() {
    const router = inject(Router);
    effect(() => {
      const open = this.cities();
      if (open.length === 1)
        router.navigate(['/rodjendaonice', open[0].slug], { replaceUrl: true });
    });
  }
}
