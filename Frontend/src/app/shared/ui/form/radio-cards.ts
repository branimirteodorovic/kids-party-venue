import { Component, input, model } from '@angular/core';
import { Icon } from '../icon/icon';

export interface RadioCardOption<T = string> {
  value: T;
  title: string;
  description?: string;
  /** Right column, e.g. "1.800 din". */
  price?: string;
  priceNote?: string;
  /** Shown under the description when selected, e.g. "najčešći izbor". */
  selectedNote?: string;
  disabled?: boolean;
  disabledNote?: string;
}

/** Pick one of 2–5 options with an explanation and a price. */
@Component({
  selector: 'app-radio-cards',
  imports: [Icon],
  template: `
    <div role="radiogroup" [attr.aria-label]="label()" class="flex flex-col gap-3">
      @for (option of options(); track option.value) {
        @let selected = option.value === value();
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="selected"
          [disabled]="option.disabled"
          class="flex gap-3.5 rounded-lg text-left transition-colors"
          [class]="
            option.disabled
              ? 'border-[1.5px] border-dashed border-border bg-surface-muted p-4 text-disabled-fg'
              : selected
                ? 'border-[2.5px] border-primary-600 bg-primary-50 p-[15px]'
                : 'border-[1.5px] border-border-strong bg-surface p-4 hover:border-primary-300'
          "
          (click)="value.set(option.value)"
        >
          <span
            class="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2"
            [class]="
              selected
                ? 'border-primary-600'
                : option.disabled
                  ? 'border-border-strong'
                  : 'border-border-input'
            "
          >
            @if (selected) {
              <span class="size-3 rounded-full bg-primary-600"></span>
            }
          </span>
          <span class="flex flex-1 flex-col">
            <strong class="text-body-lg">{{ option.title }}</strong>
            @if (option.disabled && option.disabledNote) {
              <span>{{ option.disabledNote }}</span>
            } @else if (option.description) {
              <span [class]="selected ? 'text-text-secondary' : 'text-text-muted'">{{
                option.description
              }}</span>
            }
            @if (selected && option.selectedNote) {
              <span class="mt-1.5 flex items-center gap-1 text-caption font-bold text-primary-700">
                <app-icon name="check" [size]="16" />Izabrano · {{ option.selectedNote }}
              </span>
            }
          </span>
          @if (option.price) {
            <span class="font-bold whitespace-nowrap tabular-nums">
              {{ option.price }}
              @if (option.priceNote) {
                <span class="block text-right text-caption font-normal text-text-muted">{{
                  option.priceNote
                }}</span>
              }
            </span>
          }
        </button>
      }
    </div>
  `,
})
export class RadioCards<T = string> {
  readonly options = input.required<RadioCardOption<T>[]>();
  readonly value = model<T>();
  readonly label = input<string>();
}
