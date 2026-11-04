import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

export interface StepItem {
  label: string;
  /** Shown under a finished step, e.g. "sub, 14.11. · 17:00". */
  summary?: string;
}

/** Phone: "Korak 2 od 3" with a back button and segments. */
@Component({
  selector: 'app-steps-compact',
  imports: [Icon],
  template: `
    @if (showBack()) {
      <button
        type="button"
        class="flex size-12 shrink-0 items-center justify-center rounded-full hover:bg-surface-sunken"
        aria-label="Nazad"
        (click)="back.emit()"
      >
        <app-icon name="chevron-left" [size]="20" />
      </button>
    }
    <div class="flex flex-1 flex-col gap-1.5">
      <span class="text-caption text-text-muted"
        >Korak {{ current() + 1 }} od {{ steps().length }}</span
      >
      <strong>{{ steps()[current()].label }}</strong>
      <div
        class="grid gap-1"
        [style.grid-template-columns]="'repeat(' + steps().length + ', minmax(0, 1fr))'"
      >
        @for (step of steps(); track $index) {
          <span
            class="h-1.5 rounded-full"
            [class]="$index <= current() ? 'bg-primary-600' : 'bg-border'"
          ></span>
        }
      </div>
    </div>
  `,
  host: { class: 'flex items-center gap-2' },
})
export class StepsCompact {
  readonly steps = input.required<StepItem[]>();
  readonly current = input.required<number>();
  readonly showBack = input(true);
  readonly back = output<void>();
}

/** Tablet and desktop: every step with its name. A finished step can be clicked to edit it. */
@Component({
  selector: 'app-steps',
  imports: [Icon],
  template: `
    <ol class="flex flex-wrap items-center gap-2">
      @for (step of items(); track $index) {
        @if ($index > 0) {
          <li
            aria-hidden="true"
            class="h-0.5 w-8"
            [class]="$index <= current() ? 'bg-success-fg' : 'bg-border'"
          ></li>
        }
        <li
          class="flex items-center gap-2.5"
          [attr.aria-current]="step.state === 'current' ? 'step' : null"
        >
          @switch (step.state) {
            @case ('done') {
              <span
                class="flex size-8 items-center justify-center rounded-full bg-success-fg text-white"
              >
                <app-icon name="check" [size]="18" />
              </span>
              <span class="flex flex-col leading-5">
                <button
                  type="button"
                  class="text-left font-semibold text-primary-600 hover:underline"
                  (click)="stepSelect.emit($index)"
                >
                  {{ step.label }}
                </button>
                @if (step.summary) {
                  <span class="text-caption text-text-muted">{{ step.summary }}</span>
                }
              </span>
            }
            @case ('current') {
              <span
                class="flex size-8 items-center justify-center rounded-full bg-primary-600 font-bold text-white shadow-[0_0_0_4px_var(--color-primary-100)]"
              >
                {{ $index + 1 }}
              </span>
              <span class="font-bold">{{ step.label }}</span>
            }
            @default {
              <span
                class="flex size-8 items-center justify-center rounded-full border-2 border-border-strong font-bold text-text-muted"
              >
                {{ $index + 1 }}
              </span>
              <span class="text-text-muted">{{ step.label }}</span>
            }
          }
        </li>
      }
    </ol>
  `,
})
export class Steps {
  readonly steps = input.required<StepItem[]>();
  readonly current = input.required<number>();
  readonly stepSelect = output<number>();

  protected readonly items = computed(() =>
    this.steps().map((s, i) => ({
      ...s,
      state: i < this.current() ? 'done' : i === this.current() ? 'current' : 'todo',
    })),
  );
}
