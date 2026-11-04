import { Component, input } from '@angular/core';
import { Illustration } from './illustration';

/** "Upit je poslat!" with numbered next steps. */
@Component({
  selector: 'app-success-panel',
  imports: [Illustration],
  template: `
    <app-illustration name="success" />
    <h1 class="text-[24px] leading-8 desktop:text-h1">{{ heading() }}</h1>
    @if (steps().length) {
      <ol class="flex max-w-[360px] flex-col gap-2 text-left text-ink-soft">
        @for (step of steps(); track $index) {
          <li class="flex gap-2.5">
            <span
              class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-600 text-caption font-bold text-white"
              >{{ $index + 1 }}</span
            >
            {{ step }}
          </li>
        }
      </ol>
    }
    <ng-content />
  `,
  host: {
    class: 'flex flex-col items-center gap-3 rounded-lg bg-primary-50 px-4 py-6 text-center',
  },
})
export class SuccessPanel {
  readonly heading = input.required<string>();
  readonly steps = input<string[]>([]);
}
