import { Component, computed, input, model } from '@angular/core';
import { Icon } from '../icon/icon';

/** Formats the digits after +381 as "64 123 4567". */
export function formatPhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);
  return [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5)].filter(Boolean).join(' ');
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return /^6\d{7,8}$/.test(digits);
}

/** "+381" fixed in front; the parent types the rest and it's formatted as they type. */
@Component({
  selector: 'app-phone-input',
  imports: [Icon],
  template: `
    <div
      class="flex h-14 overflow-hidden rounded-md bg-surface focus-within:shadow-[0_0_0_4px_var(--color-primary-100)]"
      [class]="
        invalid()
          ? 'border-2 border-danger-fg'
          : 'border-[1.5px] border-border-input focus-within:border-primary-600 focus-within:shadow-[0_0_0_0.5px_var(--color-primary-600)]'
      "
    >
      <span
        class="flex items-center border-r-[1.5px] border-border bg-surface-muted px-3.5 text-body-lg font-semibold text-text-secondary"
        >+381</span
      >
      <input
        [id]="inputId()"
        type="tel"
        inputmode="tel"
        autocomplete="tel-national"
        placeholder="64 123 4567"
        class="min-w-0 flex-1 bg-transparent px-4 text-body-lg focus:outline-none"
        [value]="value()"
        [attr.aria-invalid]="invalid() || null"
        [attr.aria-describedby]="inputId() + '-msg'"
        (input)="onInput($event)"
      />
      @if (valid()) {
        <span class="flex items-center pr-3.5 text-success-fg"
          ><app-icon name="check" [size]="20"
        /></span>
      }
    </div>
  `,
})
export class PhoneInput {
  readonly value = model('');
  readonly inputId = input.required<string>();
  readonly invalid = input(false);

  protected readonly valid = computed(() => isValidPhone(this.value()));

  protected onInput(event: Event) {
    const el = event.target as HTMLInputElement;
    const formatted = formatPhoneDigits(el.value);
    el.value = formatted;
    this.value.set(formatted);
  }
}
