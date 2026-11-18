import { booleanAttribute, Component, computed, input } from '@angular/core';
import { Icon } from '../icon/icon';

export type BadgeTone =
  | 'info'
  | 'warning'
  | 'success'
  | 'paid'
  | 'completed'
  | 'refunded'
  | 'danger'
  | 'muted'
  | 'accent'
  | 'primary'
  | 'neutral'
  | 'dark';

export type BadgeSize = 'md' | 'sm';

const TONE_CLASSES: Record<BadgeTone, string> = {
  info: 'border-info-border bg-info-bg text-info-fg',
  warning: 'border-warning-border bg-warning-bg text-warning-fg',
  success: 'border-success-border bg-success-bg text-success-fg',
  paid: 'border-paid-border bg-paid-bg text-paid-fg',
  completed: 'border-completed-border bg-completed-bg text-completed-fg',
  refunded: 'border-refunded-border bg-refunded-bg text-refunded-fg',
  danger: 'border-danger-border bg-danger-bg text-danger-fg',
  muted: 'border-dashed border-border-input bg-surface text-text-muted',
  accent: 'border-accent-200 bg-accent-50 text-accent-800',
  primary: 'border-primary-200 bg-primary-50 text-primary-700',
  neutral: 'border-transparent bg-surface-sunken text-text-secondary',
  dark: 'border-transparent bg-ink text-white',
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  md: 'h-8 gap-1.5 pr-3 pl-2.5 font-semibold',
  sm: 'h-7 gap-1.5 pr-2.5 pl-2 text-caption font-bold',
};

@Component({
  selector: 'app-badge',
  imports: [Icon],
  template: `
    @if (icon()) {
      <app-icon [name]="icon()!" [size]="size() === 'md' ? 18 : 16" />
    }
    <ng-content />
  `,
  host: { '[class]': 'classes()' },
})
export class Badge {
  readonly tone = input<BadgeTone>('info');
  readonly size = input<BadgeSize>('md');
  readonly icon = input<string>();

  protected readonly classes = computed(
    () =>
      `inline-flex items-center self-start whitespace-nowrap rounded-full border ${SIZE_CLASSES[this.size()]} ${TONE_CLASSES[this.tone()]}`,
  );
}

/** "Last minute −20%" / "Ponuda −15%": the offer, on cards, photos and slots. */
@Component({
  selector: 'app-offer-badge',
  imports: [Icon],
  template: `<app-icon [name]="kind() === 'lastMinute' ? 'zap' : 'tag'" [size]="14" />{{
      kind() === 'lastMinute' ? 'Last minute' : 'Ponuda'
    }}
    {{ label() }}`,
  host: {
    class:
      'inline-flex h-7 items-center gap-1 self-start whitespace-nowrap rounded-full bg-accent-700 pr-2.5 pl-2 text-caption font-bold text-white',
  },
})
export class OfferBadge {
  readonly kind = input<'lastMinute' | 'special'>('lastMinute');
  /** "−20%" */
  readonly label = input.required<string>();
}

/** "Sponzorisano" label. `overlay` sits on top of a photo. */
@Component({
  selector: 'app-sponsored-label',
  template: `Sponzorisano`,
  host: {
    '[class]':
      'overlay() ? "inline-flex h-7 items-center rounded-full bg-white/95 px-2.5 text-caption font-bold text-accent-800 shadow-[0_1px_4px_rgb(31_27_24/0.2)]" : "inline-flex h-7 items-center rounded-full border border-accent-200 bg-accent-50 px-2.5 text-caption font-bold text-accent-800"',
  },
})
export class SponsoredLabel {
  readonly overlay = input(false, { transform: booleanAttribute });
}
