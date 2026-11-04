import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import { Icon } from '../icon/icon';

/** 24 px box inside a 48 px row; the text toggles it too. */
@Component({
  selector: 'app-checkbox',
  imports: [Icon],
  template: `
    <label
      class="flex min-h-12 cursor-pointer items-center gap-3"
      [class.text-text-disabled]="disabled()"
    >
      <input
        type="checkbox"
        class="peer sr-only"
        [checked]="checked()"
        [disabled]="disabled()"
        [attr.aria-invalid]="!!error() || null"
        (change)="onChange($event)"
      />
      <span
        class="flex size-6 shrink-0 items-center justify-center rounded-[6px] peer-focus-visible:shadow-[0_0_0_2px_white,0_0_0_5px_var(--color-primary-600)]"
        [class]="boxClass()"
      >
        @if (checked()) {
          <app-icon name="check" [size]="18" />
        }
      </span>
      <span class="flex-1"><ng-content /></span>
    </label>
    @if (error()) {
      <span class="flex items-start gap-1.5 pl-9 text-danger-fg" role="alert">
        <app-icon name="circle-alert" [size]="20" class="mt-0.5" />{{ error() }}
      </span>
    }
  `,
  host: { class: 'flex flex-col gap-1' },
})
export class Checkbox {
  readonly checked = model(false);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly error = input<string | null>();

  protected readonly boxClass = computed(() =>
    this.disabled()
      ? 'border-2 border-border bg-surface-sunken'
      : this.checked()
        ? 'bg-primary-600 text-white'
        : this.error()
          ? 'border-2 border-danger-fg'
          : 'border-2 border-border-input',
  );

  protected onChange(event: Event) {
    this.checked.set((event.target as HTMLInputElement).checked);
  }
}
