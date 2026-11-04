import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import { Icon } from '../icon/icon';
import { formatDin } from '../../util/format';

/** Shimmering block in the shape of the real content, so nothing jumps when data arrives. */
@Component({
  selector: 'app-skeleton',
  template: ``,
  host: {
    'aria-hidden': 'true',
    class:
      'block animate-shimmer rounded-[6px] bg-[linear-gradient(90deg,var(--color-surface-sunken)_0%,var(--color-surface-muted)_50%,var(--color-surface-sunken)_100%)] bg-[length:200%_100%]',
  },
})
export class Skeleton {}

/** "od 1.200 din po detetu" / "15.000 din za 2 sata". */
@Component({
  selector: 'app-price',
  template: `
    @if (from()) {
      <span class="text-text-muted">od</span>
    }
    <span
      class="font-heading font-extrabold tabular-nums"
      [class]="large() ? 'text-2xl' : 'text-[22px]'"
      >{{ text() }}</span
    >
    @if (unit()) {
      <span class="text-text-muted">{{ unit() }}</span>
    }
  `,
  host: { class: 'flex flex-wrap items-baseline gap-1.5' },
})
export class Price {
  readonly amount = input.required<number>();
  readonly unit = input<string>();
  readonly from = input(false, { transform: booleanAttribute });
  readonly large = input(false, { transform: booleanAttribute });

  protected readonly text = computed(() => formatDin(this.amount()));
}

export interface PriceLine {
  label: string;
  amount: number;
}

/** Total always written out before sending. Prices align right, tabular digits. */
@Component({
  selector: 'app-price-summary',
  template: `
    @for (line of lines(); track $index) {
      <div class="flex justify-between gap-3">
        <span>{{ line.label }}</span
        ><span class="tabular-nums">{{ din(line.amount) }}</span>
      </div>
    }
    <div class="flex items-baseline justify-between gap-3 border-t border-border pt-2 font-bold">
      <span>Ukupno</span>
      <span class="font-heading text-[22px] font-extrabold tabular-nums">{{ din(total()) }}</span>
    </div>
    @if (deposit()) {
      <div class="flex justify-between gap-3 text-text-secondary">
        <span>{{ depositLabel() }}</span
        ><span class="tabular-nums">{{ din(deposit()!) }}</span>
      </div>
    }
    <ng-content />
  `,
  host: { class: 'flex flex-col gap-2 rounded-md bg-surface-muted p-4' },
})
export class PriceSummary {
  readonly lines = input.required<PriceLine[]>();
  readonly deposit = input<number>();
  readonly depositLabel = input('Kapara (plaća se posle potvrde)');

  protected readonly total = computed(() => this.lines().reduce((sum, l) => sum + l.amount, 0));
  protected din = formatDin;
}

/** Compact: one star + "4,8 (36)". Full: five stars + the number. */
@Component({
  selector: 'app-rating',
  imports: [Icon],
  template: `
    @if (full()) {
      <span
        class="flex items-center gap-0.5"
        role="img"
        [attr.aria-label]="'Ocena ' + text() + ' od 5'"
      >
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <app-icon
            name="star"
            [size]="size()"
            [filled]="value() >= i - 0.25"
            [class]="value() >= i - 0.75 ? 'text-accent-600' : 'text-border'"
          />
        }
        <strong class="ml-2">{{ text() }}</strong>
      </span>
    } @else {
      <app-icon name="star" [size]="size()" filled class="text-accent-600" />
      <strong>{{ text() }}</strong>
    }
    @if (count() !== undefined) {
      <span class="text-text-muted">({{ count() }}{{ full() ? ' ocena' : '' }})</span>
    }
  `,
  host: { class: 'inline-flex items-center gap-1 shrink-0' },
})
export class Rating {
  readonly value = input.required<number>();
  readonly count = input<number>();
  readonly full = input(false, { transform: booleanAttribute });
  readonly size = input(18);

  protected readonly text = computed(() => this.value().toFixed(1).replace('.', ','));
}

const RATING_WORDS = ['', 'Loše', 'Može bolje', 'Dobro', 'Vrlo dobro', 'Odlično'];

/** Five 48 px stars to pick a rating. */
@Component({
  selector: 'app-rating-input',
  imports: [Icon],
  template: `
    <div role="radiogroup" [attr.aria-label]="label()" class="flex">
      @for (i of [1, 2, 3, 4, 5]; track i) {
        <button
          type="button"
          role="radio"
          class="flex size-12 items-center justify-center"
          [attr.aria-checked]="value() === i"
          [attr.aria-label]="i + (i === 1 ? ' zvezdica' : i < 5 ? ' zvezdice' : ' zvezdica')"
          (click)="value.set(i)"
        >
          <app-icon
            name="star"
            [size]="size()"
            [filled]="value() >= i"
            [class]="value() >= i ? 'text-accent-600' : 'text-border-input'"
          />
        </button>
      }
    </div>
    @if (value()) {
      <span class="text-text-secondary">{{ value() }} od 5 — {{ words[value()] }}</span>
    }
  `,
  host: { class: 'flex flex-col gap-2' },
})
export class RatingInput {
  readonly value = model(0);
  readonly label = input('Vaša ocena');
  readonly size = input(32);
  protected readonly words = RATING_WORDS;
}
