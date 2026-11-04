import { booleanAttribute, Component, computed, input } from '@angular/core';
import { Icon } from '../icon/icon';

export type ChipSize = 'md' | 'sm';

/** A 48 px filter chip. Selected shows a check, not only a color. */
@Component({
  selector: 'button[appChip], a[appChip]',
  imports: [Icon],
  template: `
    @if (selected()) {
      <app-icon name="check" [size]="size() === 'md' ? 18 : 16" />
    } @else if (icon()) {
      <app-icon [name]="icon()!" [size]="20" />
    }
    <ng-content />
    @if (count()) {
      <span
        class="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-primary-600 px-1.5 text-caption text-white"
        >{{ count() }}</span
      >
    }
  `,
  host: {
    '[class]': 'classes()',
    '[attr.aria-pressed]': 'pressable() ? selected() : null',
    type: 'button',
  },
})
export class Chip {
  readonly selected = input(false, { transform: booleanAttribute });
  readonly icon = input<string>();
  readonly count = input<number>();
  readonly size = input<ChipSize>('md');
  /** Off for chips that only open something (e.g. "Filteri"). */
  readonly pressable = input(true, { transform: booleanAttribute });

  protected readonly classes = computed(() => {
    const size = this.size() === 'md' ? 'h-12 px-4 gap-1.5' : 'h-10 px-3.5 gap-1';
    const state = this.selected()
      ? 'border-2 border-primary-600 bg-primary-50 text-primary-700 pl-3'
      : 'border-[1.5px] border-border-input bg-surface text-text hover:border-primary-600 hover:bg-surface-muted ' +
        'disabled:border-border disabled:bg-surface-sunken disabled:text-text-disabled';
    return `inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-semibold no-underline ${size} ${state}`;
  });
}

/** An active filter, removed with one tap. */
@Component({
  selector: 'button[appRemovableChip]',
  imports: [Icon],
  template: `
    <ng-content />
    <span class="inline-flex size-8 items-center justify-center"
      ><app-icon name="x" [size]="16"
    /></span>
  `,
  host: {
    class:
      'inline-flex h-10 items-center gap-1 rounded-full bg-surface-sunken pr-2 pl-3.5 font-semibold hover:bg-border',
    type: 'button',
  },
})
export class RemovableChip {}
