import { Component, computed, input, model } from '@angular/core';
import { Icon } from '../icon/icon';
import { uid } from '../../util/uid';

/** − 15 + with 48 px round buttons. */
@Component({
  selector: 'app-counter',
  imports: [Icon],
  template: `
    @if (label()) {
      <span class="font-semibold" [id]="labelId">{{ label() }}</span>
    }
    <div
      class="flex items-center gap-1"
      role="group"
      [attr.aria-labelledby]="label() ? labelId : null"
    >
      <button
        type="button"
        [class]="btn"
        [disabled]="value() <= min()"
        [attr.aria-label]="decreaseLabel()"
        (click)="value.set(value() - step())"
      >
        <app-icon name="minus" [size]="20" />
      </button>
      <span
        class="min-w-16 text-center font-heading text-[28px] font-extrabold tabular-nums"
        [class.text-danger-fg]="overMax()"
        aria-live="polite"
        >{{ value() }}</span
      >
      <button
        type="button"
        [class]="btn"
        [disabled]="value() >= max()"
        [attr.aria-label]="increaseLabel()"
        (click)="value.set(value() + step())"
      >
        <app-icon name="plus" [size]="20" />
      </button>
    </div>
  `,
  host: { class: 'flex flex-col gap-2' },
})
export class Counter {
  readonly value = model(0);
  readonly min = input(0);
  readonly max = input(999);
  /** Shows the number in red, e.g. more children than the venue takes. */
  readonly softMax = input<number>();
  readonly step = input(1);
  readonly label = input<string>();
  readonly decreaseLabel = input('Manje');
  readonly increaseLabel = input('Više');

  protected readonly labelId = uid('counter');
  protected readonly overMax = computed(() => {
    const soft = this.softMax();
    return soft != null && this.value() > soft;
  });

  protected readonly btn =
    'flex size-12 items-center justify-center rounded-full border-2 border-primary-200 bg-surface text-primary-700 hover:bg-primary-50 ' +
    'disabled:border-border disabled:bg-surface-muted disabled:text-text-disabled';
}
