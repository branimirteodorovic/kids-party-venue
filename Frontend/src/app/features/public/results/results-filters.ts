import { Component, computed, inject, model, signal } from '@angular/core';
import { Chip } from '../../../shared/ui/chip/chip';
import { Icon } from '../../../shared/ui/icon/icon';
import { Counter } from '../../../shared/ui/form/counter';
import { Toggle } from '../../../shared/ui/form/toggle';
import { DemoStore } from '../../../demo/demo-store';
import { AGE_GROUPS, AgeGroup } from '../../../core/models';
import { KIDS_RANGES, kidsRange, SearchFilters } from '../search/search-state';
import { FAQ_FILTERS } from '../../../core/domain/faq';

/** Price, age, capacity and amenities. Edits a filters object; the parent decides when it applies. */
@Component({
  selector: 'app-results-filters',
  imports: [Chip, Icon, Counter, Toggle],
  template: `
    <app-toggle
      class="-mt-2 border-b border-surface-sunken pb-4"
      [checked]="!!filters().offersOnly"
      (checkedChange)="setOffers($event)"
      onText="Prikazujemo samo prostore sa nižom cenom"
      offText="Last minute i posebne ponude"
    >
      <span class="flex items-center gap-1.5 text-body-lg font-bold"
        ><app-icon name="zap" [size]="18" class="text-accent-700" />Samo ponude</span
      >
    </app-toggle>

    <fieldset class="flex flex-col gap-3 border-b border-surface-sunken pb-6">
      <legend class="pb-3 text-body-lg font-bold">Cena po detetu</legend>
      <div class="grid grid-cols-2 gap-2">
        <label class="flex flex-col gap-1 text-caption text-text-muted">
          Od
          <input
            type="text"
            inputmode="numeric"
            placeholder="npr. 800"
            [value]="filters().priceMin ?? ''"
            (change)="setNumber('priceMin', $event)"
            [class]="small"
          />
        </label>
        <label class="flex flex-col gap-1 text-caption text-text-muted">
          Do
          <input
            type="text"
            inputmode="numeric"
            placeholder="npr. 2.000"
            [value]="filters().priceMax ?? ''"
            (change)="setNumber('priceMax', $event)"
            [class]="small"
          />
        </label>
      </div>
      <label class="mt-2 flex flex-col gap-1 font-semibold">
        <span
          >Ukupan budžet
          <span class="text-caption font-normal text-text-muted"
            >za {{ range().label }} dece, nije obavezno</span
          ></span
        >
        <input
          type="text"
          inputmode="numeric"
          placeholder="npr. do 30.000 din"
          [value]="filters().budget ?? ''"
          (change)="setNumber('budget', $event)"
          [class]="small + ' font-normal'"
        />
      </label>
    </fieldset>

    <fieldset class="flex flex-col gap-3 border-b border-surface-sunken pb-6">
      <legend class="pb-3 text-body-lg font-bold">Uzrast dece</legend>
      <div class="flex flex-wrap gap-2">
        @for (g of ages; track g.id) {
          <button
            appChip
            size="sm"
            [selected]="filters().ages.includes(g.id)"
            (click)="toggleAge(g.id)"
          >
            {{ g.label }}
          </button>
        }
      </div>
    </fieldset>

    <fieldset class="flex flex-col gap-2 border-b border-surface-sunken pb-6">
      <legend class="pb-2 text-body-lg font-bold">Kapacitet</legend>
      <div class="flex flex-col gap-2 pb-2">
        <span id="filter-kids">Deca</span>
        <div role="group" aria-labelledby="filter-kids" class="flex flex-wrap gap-2">
          @for (r of ranges; track r.label) {
            <button
              appChip
              size="sm"
              [selected]="r.label === range().label"
              (click)="kids.set(r.kids)"
            >
              {{ r.label }}
            </button>
          }
        </div>
      </div>
      <div class="flex min-h-[52px] items-center justify-between">
        <span>Odrasli <span class="text-text-muted">(nije obavezno)</span></span>
        <app-counter
          [value]="adults()"
          (valueChange)="adults.set($event)"
          [max]="60"
          decreaseLabel="Manje odraslih"
          increaseLabel="Više odraslih"
        />
      </div>
    </fieldset>

    <fieldset class="flex flex-col gap-3 border-b border-surface-sunken pb-6">
      <legend class="pb-3 text-body-lg font-bold">Pogodnosti</legend>
      <div class="flex flex-wrap gap-2">
        @for (a of filterAmenities(); track a.id) {
          <button
            appChip
            size="sm"
            [selected]="filters().amenities.includes(a.id)"
            (click)="toggleAmenity(a.id)"
          >
            {{ a.label }}
          </button>
        }
      </div>
    </fieldset>

    <button
      type="button"
      class="flex min-h-[52px] items-center justify-between px-1 text-left"
      [attr.aria-expanded]="more()"
      (click)="more.set(!more())"
    >
      <span class="flex flex-col leading-[22px]">
        <span class="font-bold text-primary-600">Više filtera</span>
        <span class="text-caption text-text-muted"
          >U ceni (animator, hrana) · Dozvoljeno (svoja torta, piće)</span
        >
      </span>
      <app-icon
        [name]="more() ? 'chevron-up' : 'chevron-down'"
        [size]="20"
        class="text-primary-600"
      />
    </button>
    @if (more()) {
      <div class="flex flex-wrap gap-2">
        @for (a of moreAmenities(); track a.id) {
          <button
            appChip
            size="sm"
            [selected]="filters().amenities.includes(a.id)"
            (click)="toggleAmenity(a.id)"
          >
            {{ a.label }}
          </button>
        }
      </div>
    }
  `,
  host: { class: 'flex flex-col gap-6' },
})
export class ResultsFilters {
  readonly filters = model.required<SearchFilters>();
  readonly kids = model(15);
  readonly adults = model(0);

  private readonly store = inject(DemoStore);
  protected readonly ages = AGE_GROUPS;
  protected readonly ranges = KIDS_RANGES;
  protected readonly range = computed(() => kidsRange(this.kids()));
  protected readonly more = signal(false);
  protected readonly filterAmenities = computed(() =>
    this.store.amenities().filter((a) => a.filter),
  );
  protected readonly moreAmenities = computed(() => [
    ...this.store
      .amenities()
      .filter((a) => ['animator', 'food', 'trampoline', 'maze', 'accessible'].includes(a.id)),
    ...FAQ_FILTERS,
  ]);
  protected readonly small =
    'h-12 min-w-0 rounded-md border-[1.5px] border-border-input bg-surface px-3 text-body text-text focus:border-primary-600 focus:shadow-[0_0_0_0.5px_var(--color-primary-600)] focus:outline-none';

  protected setNumber(key: 'priceMin' | 'priceMax' | 'budget', event: Event) {
    const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '');
    this.filters.update((f) => ({ ...f, [key]: raw ? Number(raw) : undefined }));
  }

  protected setOffers(on: boolean) {
    this.filters.update((f) => ({ ...f, offersOnly: on || undefined }));
  }

  protected toggleAge(id: AgeGroup) {
    this.filters.update((f) => ({
      ...f,
      ages: f.ages.includes(id) ? f.ages.filter((a) => a !== id) : [...f.ages, id],
    }));
  }

  protected toggleAmenity(id: string) {
    this.filters.update((f) => ({
      ...f,
      amenities: f.amenities.includes(id)
        ? f.amenities.filter((a) => a !== id)
        : [...f.amenities, id],
    }));
  }
}
