import { Component, input, model } from '@angular/core';
import { Icon } from '../icon/icon';
import { formatTimeRange } from '../../util/format';

export type SlotState = 'free' | 'booked' | 'pending' | 'closed';

export interface SlotOption {
  id: string;
  start: string; // "17:00"
  end: string;
  state: SlotState;
  /** Owner panel only: who booked it. */
  note?: string;
  /** A free slot with an offer: "−20%". */
  offer?: string;
}

/** Big tap targets: 2 per row on a phone, 3–4 on desktop. The state is always written out. */
@Component({
  selector: 'app-slot-picker',
  imports: [Icon],
  template: `
    <div
      class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3"
      role="listbox"
      [attr.aria-label]="label()"
    >
      @for (slot of slots(); track slot.id) {
        @let selected = slot.id === value();
        @switch (selected ? 'selected' : slot.state) {
          @case ('selected') {
            <button
              type="button"
              role="option"
              aria-selected="true"
              [class]="base + ' border-2 border-primary-600 bg-primary-600 text-white'"
              (click)="value.set(undefined)"
            >
              <span class="text-body-lg font-bold tabular-nums">{{ range(slot) }}</span>
              <span class="flex items-center gap-1 text-caption"
                ><app-icon name="check" [size]="16" />Izabrano{{
                  slot.offer ? ' · ' + slot.offer : ''
                }}</span
              >
            </button>
          }
          @case ('free') {
            <button
              type="button"
              role="option"
              aria-selected="false"
              [class]="
                base +
                (slot.offer
                  ? ' border-2 border-accent-600 bg-accent-50 hover:bg-accent-100'
                  : ' border-[1.5px] border-border-input bg-surface hover:border-primary-600 hover:bg-primary-50')
              "
              (click)="value.set(slot.id)"
            >
              <span class="text-body-lg font-bold tabular-nums">{{ range(slot) }}</span>
              @if (slot.offer) {
                <span class="flex items-center gap-1 text-caption font-bold text-accent-800"
                  ><app-icon name="zap" [size]="15" />Slobodno · {{ slot.offer }}</span
                >
              } @else {
                <span class="flex items-center gap-1 text-caption text-success-fg"
                  ><span class="size-2.5 rounded-full border-[2.5px] border-current"></span
                  >Slobodno</span
                >
              }
            </button>
          }
          @case ('pending') {
            <button
              type="button"
              role="option"
              aria-selected="false"
              aria-disabled="true"
              [class]="
                base +
                ' border-[1.5px] border-dashed border-warning-icon bg-warning-bg text-warning-fg'
              "
              [title]="'Neko je poslao upit za ovaj termin. Možete se prijaviti ako se oslobodi.'"
            >
              <span class="text-body-lg font-bold tabular-nums">{{ range(slot) }}</span>
              <span class="flex items-center gap-1 text-caption"
                ><app-icon name="hourglass" [size]="16" />Na čekanju</span
              >
            </button>
          }
          @default {
            <button
              type="button"
              role="option"
              aria-selected="false"
              disabled
              [class]="base + ' border-[1.5px] border-border bg-surface-sunken text-disabled-fg'"
            >
              <span class="text-body-lg font-bold tabular-nums line-through">{{
                range(slot)
              }}</span>
              <span class="flex items-center gap-1 text-caption"
                ><app-icon name="circle-minus" [size]="16" />{{
                  slot.state === 'closed' ? 'Zatvoreno' : 'Zauzeto'
                }}</span
              >
            </button>
          }
        }
      }
    </div>
  `,
})
export class SlotPicker {
  readonly slots = input.required<SlotOption[]>();
  readonly value = model<string | undefined>();
  readonly label = input('Termini');

  protected readonly base =
    'flex min-h-[72px] flex-col items-start justify-center gap-0.5 rounded-md px-3.5 py-2.5 text-left';

  protected range(slot: SlotOption) {
    return formatTimeRange(slot.start, slot.end);
  }
}
