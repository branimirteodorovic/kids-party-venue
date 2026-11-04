import { Component, computed, input } from '@angular/core';
import { Icon } from '../icon/icon';

export type ProgressTone = 'primary' | 'success' | 'danger';

/** 12 px bar, always with a percentage and a sentence about what's next. */
@Component({
  selector: 'app-progress',
  imports: [Icon],
  template: `
    @if (label()) {
      <div class="flex justify-between gap-3 font-semibold" [class]="labelClass()">
        <span class="flex items-center gap-1.5">
          @if (tone() === 'success') {
            <app-icon name="check" [size]="20" />
          } @else if (tone() === 'danger') {
            <app-icon name="circle-alert" [size]="20" />
          }
          {{ label() }}
        </span>
        <span class="tabular-nums">{{ value() }} %</span>
      </div>
    }
    <div
      role="progressbar"
      [attr.aria-valuenow]="value()"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-label]="label()"
      class="overflow-hidden rounded-full"
      [class]="trackClass()"
      [style.height.px]="height()"
    >
      <div
        class="h-full rounded-full transition-[width]"
        [class]="barClass()"
        [style.width.%]="value()"
      ></div>
    </div>
    <ng-content />
  `,
  host: { class: 'flex flex-col gap-2' },
})
export class Progress {
  readonly value = input.required<number>();
  readonly label = input<string>();
  readonly tone = input<ProgressTone>('primary');
  readonly height = input(12);

  protected readonly labelClass = computed(() =>
    this.tone() === 'success'
      ? 'text-success-fg'
      : this.tone() === 'danger'
        ? 'text-danger-fg'
        : '',
  );
  protected readonly trackClass = computed(() =>
    this.tone() === 'success'
      ? 'bg-success-bg'
      : this.tone() === 'danger'
        ? 'bg-danger-bg'
        : 'bg-primary-100',
  );
  protected readonly barClass = computed(() =>
    this.tone() === 'success'
      ? 'bg-success-fg'
      : this.tone() === 'danger'
        ? 'bg-danger-fg'
        : 'bg-primary-600',
  );
}
