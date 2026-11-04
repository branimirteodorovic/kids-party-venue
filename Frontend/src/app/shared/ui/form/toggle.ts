import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import { Icon } from '../icon/icon';

/** A whole-row switch that takes effect at once (no "Save"). */
@Component({
  selector: 'app-toggle',
  imports: [Icon],
  template: `
    <button
      type="button"
      role="switch"
      class="flex min-h-14 w-full items-center gap-4 text-left disabled:text-text-disabled"
      [attr.aria-checked]="checked()"
      [disabled]="disabled()"
      (click)="checked.set(!checked())"
    >
      <span class="flex flex-1 flex-col">
        <ng-content />
        @if (note()) {
          <span class="text-caption" [class]="noteClass()">{{ note() }}</span>
        }
      </span>
      <span
        class="flex h-8 w-14 shrink-0 items-center rounded-full p-[3px] transition-colors"
        [class]="trackClass()"
      >
        @if (checked()) {
          <span
            class="flex size-[26px] items-center justify-center rounded-full bg-white text-primary-600"
          >
            <app-icon name="check" [size]="16" />
          </span>
        } @else {
          <span
            class="size-[22px] rounded-full"
            [class]="disabled() ? 'bg-border-strong' : 'bg-disabled-fg'"
          ></span>
        }
      </span>
    </button>
  `,
  host: { class: 'block' },
})
export class Toggle {
  readonly checked = model(false);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly onText = input<string>();
  readonly offText = input<string>();

  protected readonly note = computed(() => (this.checked() ? this.onText() : this.offText()));
  protected readonly noteClass = computed(() =>
    this.disabled() ? '' : this.checked() ? 'text-success-fg' : 'text-text-muted',
  );
  protected readonly trackClass = computed(() =>
    this.disabled()
      ? 'border-2 border-border bg-surface-sunken'
      : this.checked()
        ? 'justify-end bg-primary-600'
        : 'border-2 border-border-input bg-surface',
  );
}
