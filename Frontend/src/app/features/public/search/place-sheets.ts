import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Chip } from '../../../shared/ui/chip/chip';
import { Icon } from '../../../shared/ui/icon/icon';
import { DemoStore } from '../../../demo/demo-store';
import { City } from '../../../core/models';
import { pluralSr } from '../../../shared/util/format';

const VENUE_FORMS = { one: 'rođendaonica', few: 'rođendaonice', other: 'rođendaonica' };

export function venueCount(n: number): string {
  return pluralSr(n, VENUE_FORMS);
}

/** Pick one or more neighborhoods ("kvartovi") of a city. */
@Component({
  selector: 'app-district-sheet',
  imports: [Sheet, Chip],
  template: `
    <app-sheet [(open)]="open" heading="Deo grada" variant="bottom">
      <div class="flex flex-col gap-3">
        <span class="text-text-muted"
          >Izaberite jedan ili više kvartova. Prikazujemo i prostore u blizini.</span
        >
        <div class="flex flex-wrap gap-2">
          <button appChip [selected]="draft().length === 0" (click)="draft.set([])">
            Svi kvartovi
          </button>
          @for (d of districts(); track d.id) {
            <button appChip [selected]="draft().includes(d.id)" (click)="toggle(d.id)">
              {{ d.name }}
              <span class="font-normal text-text-muted">{{ counts()[d.id] ?? 0 }}</span>
            </button>
          }
        </div>
      </div>
      <ng-container sheetFooter>
        <button
          type="button"
          class="h-14 rounded-md px-4 font-semibold text-text-secondary"
          (click)="draft.set([])"
        >
          Obriši
        </button>
        <button
          type="button"
          class="h-14 flex-1 rounded-md bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
          (click)="apply()"
        >
          Izaberi
        </button>
      </ng-container>
    </app-sheet>
  `,
})
export class DistrictSheet {
  readonly open = model(false);
  readonly city = input.required<City>();
  readonly selected = input<string[]>([]);
  readonly picked = output<string[]>();

  private readonly store = inject(DemoStore);
  protected readonly draft = signal<string[]>([]);
  protected readonly districts = computed(() => this.city().districts);
  protected readonly counts = computed(() => {
    const counts: Record<string, number> = {};
    for (const p of this.store.providers()) {
      if (p.category === 'venue' && p.status === 'published' && p.cityId === this.city().id) {
        counts[p.districtId] = (counts[p.districtId] ?? 0) + 1;
      }
    }
    return counts;
  });

  constructor() {
    effect(() => {
      if (this.open()) this.draft.set([...untracked(this.selected)]);
    });
  }

  protected toggle(id: string) {
    this.draft.update((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  protected apply() {
    this.picked.emit(this.draft());
    this.open.set(false);
  }
}

/** "Izaberite grad" — only open cities, the last one marked. */
@Component({
  selector: 'app-city-sheet',
  imports: [Sheet, Icon],
  template: `
    <app-sheet [(open)]="open" heading="Izaberite grad" variant="bottom">
      <ul role="radiogroup" aria-label="Grad" class="flex flex-col gap-2">
        @for (c of cities(); track c.id) {
          @let on = c.id === selected();
          <li>
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="on"
              class="flex min-h-16 w-full items-center gap-3 rounded-[14px] px-3.5 py-2 text-left"
              [class]="
                on
                  ? 'border-2 border-primary-600 bg-primary-50'
                  : 'border border-border bg-surface hover:border-primary-300'
              "
              (click)="pick(c.id)"
            >
              <span
                class="flex size-[26px] shrink-0 items-center justify-center rounded-full"
                [class]="on ? 'bg-primary-600 text-white' : 'border-2 border-border-input'"
              >
                @if (on) {
                  <app-icon name="check" [size]="16" />
                }
              </span>
              <span class="flex-1 leading-[22px]">
                <span class="flex items-center gap-2">
                  <strong class="text-body-lg">{{ c.name }}</strong>
                  @if (on) {
                    <span
                      class="inline-flex h-[22px] items-center rounded-full bg-accent-50 px-2 text-xs font-bold text-accent-800"
                      >poslednji put</span
                    >
                  }
                </span>
                <span class="text-caption text-text-secondary tabular-nums">{{ count(c.id) }}</span>
              </span>
            </button>
          </li>
        }
      </ul>
      <p class="mt-3 px-1 text-caption text-text-secondary">
        Prikazujemo samo gradove u kojima već ima rođendaonica.
      </p>
    </app-sheet>
  `,
})
export class CitySheet {
  readonly open = model(false);
  readonly selected = input<string>();
  readonly picked = output<string>();

  private readonly store = inject(DemoStore);
  protected readonly cities = computed(() => this.store.cities().filter((c) => c.open));

  protected count(cityId: string) {
    return venueCount(
      this.store
        .providers()
        .filter((p) => p.category === 'venue' && p.status === 'published' && p.cityId === cityId)
        .length,
    );
  }

  protected pick(id: string) {
    this.picked.emit(id);
    this.open.set(false);
  }
}
