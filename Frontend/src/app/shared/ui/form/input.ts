import { booleanAttribute, computed, Directive, input } from '@angular/core';

const BASE =
  'w-full rounded-md border-[1.5px] border-border-input bg-surface px-4 text-body-lg text-text ' +
  'placeholder:text-text-disabled focus:border-primary-600 focus:shadow-[0_0_0_0.5px_var(--color-primary-600),0_0_0_4px_var(--color-primary-100)] focus:outline-none ' +
  'disabled:border-border disabled:bg-surface-sunken disabled:text-disabled-fg';

/** Styles a native input, textarea or select like the design's 56 px field. */
@Directive({
  selector: 'input[appInput], textarea[appInput], select[appInput]',
  host: {
    '[class]': 'classes()',
    '[attr.aria-invalid]': 'invalid() || null',
  },
})
export class Input {
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly multiline = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(
    () =>
      `${BASE} ${this.multiline() ? 'min-h-28 resize-y py-3.5 leading-[26px]' : 'h-14'} ${
        this.invalid() ? 'border-2 border-danger-fg focus:border-danger-fg' : ''
      }`,
  );
}
