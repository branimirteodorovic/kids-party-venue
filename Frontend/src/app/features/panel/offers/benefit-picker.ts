import { Component, computed, model } from '@angular/core';
import { OfferBenefit } from '../../../core/models';
import { Chip } from '../../../shared/ui/chip/chip';
import { formatDin } from '../../../shared/util/format';

const PERCENTS = [10, 15, 20, 25, 30];
const AMOUNTS = [1000, 1500, 2000, 3000];

/** 5–50 %, or 500–10.000 din. */
export function benefitValid(type: OfferBenefit['type'], value: number): boolean {
  return type === 'percent' ? value >= 5 && value <= 50 : value >= 500 && value <= 10000;
}

/** "Popust": percent or a fixed amount, the usual values as chips, or another value. */
@Component({
  selector: 'app-benefit-picker',
  imports: [Chip],
  template: `
    <fieldset class="flex flex-col gap-3">
      <legend class="pb-2.5 text-label font-bold">Popust</legend>
      <div
        role="tablist"
        aria-label="Vrsta popusta"
        class="grid grid-cols-2 rounded-[14px] bg-surface-sunken p-1"
      >
        @for (t of types; track t.id) {
          <button
            type="button"
            role="tab"
            class="h-11 rounded-[10px]"
            [attr.aria-selected]="type() === t.id"
            [class]="
              type() === t.id
                ? 'bg-surface font-bold text-text shadow-[0_1px_3px_rgb(31_27_24/0.12)]'
                : 'font-semibold text-text-secondary'
            "
            (click)="setType(t.id)"
          >
            {{ t.label }}
          </button>
        }
      </div>
      <div class="flex flex-wrap gap-2">
        @for (v of choices(); track v) {
          <button appChip size="sm" [selected]="value() === v" (click)="value.set(v)">
            {{ type() === 'percent' ? '−' + v + '%' : '−' + din(v) }}
          </button>
        }
      </div>
      <label class="flex flex-col gap-1.5">
        <span class="font-semibold"
          >Drugi iznos
          <span class="font-normal text-text-muted">{{
            type() === 'percent' ? 'od 5 do 50%' : 'u dinarima, do 10.000'
          }}</span></span
        >
        <input
          type="text"
          inputmode="numeric"
          class="h-14 rounded-md border-[1.5px] border-border-input px-4 text-body-lg focus:border-primary-600 focus:shadow-[0_0_0_0.5px_var(--color-primary-600)] focus:outline-none"
          [class.border-danger-fg]="!valid()"
          [placeholder]="type() === 'percent' ? 'npr. 35' : 'npr. 2.500'"
          [value]="choices().includes(value()) ? '' : value() || ''"
          (input)="setCustom($event)"
        />
        @if (!valid()) {
          <span class="text-caption font-semibold text-danger-fg">{{
            type() === 'percent' ? 'Unesite od 5 do 50%.' : 'Unesite od 500 do 10.000 din.'
          }}</span>
        }
      </label>
    </fieldset>
  `,
})
export class BenefitPicker {
  readonly type = model<OfferBenefit['type']>('percent');
  readonly value = model(20);

  protected readonly types = [
    { id: 'percent' as const, label: 'Procenat' },
    { id: 'amount' as const, label: 'Iznos u dinarima' },
  ];
  protected readonly choices = computed(() => (this.type() === 'percent' ? PERCENTS : AMOUNTS));
  protected readonly valid = computed(() => benefitValid(this.type(), this.value()));
  protected din = formatDin;

  protected setType(type: OfferBenefit['type']) {
    if (type === this.type()) return;
    this.type.set(type);
    this.value.set(type === 'percent' ? 20 : 1500);
  }

  protected setCustom(event: Event) {
    const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '');
    if (raw) this.value.set(Number(raw));
  }
}
