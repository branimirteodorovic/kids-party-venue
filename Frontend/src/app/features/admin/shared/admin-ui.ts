import { Component, computed, input, model } from '@angular/core';
import { Badge } from '../../../shared/ui/badge/badge';
import { Icon } from '../../../shared/ui/icon/icon';
import { ProviderStatus } from '../../../core/models';
import { STATUS_META } from '../../../core/domain/admin';

/** The page frame every admin screen uses. */
export const ADMIN_PAGE =
  'mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 pt-5 pb-10 tablet:px-6 desktop:px-8 desktop:pt-6';

/** Card, table header and table cell classes from the admin design. */
export const CARD = 'rounded-lg border border-border bg-surface';
export const TH =
  'border-b border-border bg-surface-muted px-3 py-2.5 text-left text-[13px] font-bold whitespace-nowrap text-text-secondary';
export const TD = 'border-t border-surface-sunken px-3 py-2 align-middle';
export const BTN_PRIMARY =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-[12px] bg-primary-600 px-4 font-bold text-white no-underline hover:bg-primary-700 hover:text-white disabled:opacity-60';
export const BTN_SECONDARY =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-primary-200 bg-surface px-3.5 font-bold text-primary-800 no-underline hover:bg-primary-50 hover:text-primary-800';
export const BTN_QUIET =
  'inline-flex h-11 items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-border-strong bg-surface px-3.5 font-bold text-text-secondary hover:bg-surface-muted';
export const INPUT =
  'h-12 w-full rounded-[10px] border-[1.5px] border-border-input bg-surface px-3 focus:border-primary-600 focus:outline-none';

@Component({
  selector: 'app-admin-header',
  template: `
    <div class="mr-auto flex flex-col">
      <h1 class="font-heading text-[28px] leading-9 font-extrabold">{{ heading() }}</h1>
      @if (sub()) {
        <span class="text-text-muted">{{ sub() }}</span>
      }
    </div>
    <ng-content />
  `,
  host: { class: 'flex flex-wrap items-end gap-3' },
})
export class AdminHeader {
  readonly heading = input.required<string>();
  readonly sub = input<string>();
}

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

/** Underlined tabs with a count, as on "Na proveri", "Recenzije" and "Šifarnici". */
@Component({
  selector: 'app-admin-tabs',
  template: `
    <div role="tablist" [attr.aria-label]="label()" class="flex gap-1 overflow-x-auto">
      @for (t of tabs(); track t.id) {
        <button
          type="button"
          role="tab"
          class="h-12 shrink-0 border-b-[3px] px-3.5 whitespace-nowrap"
          [class]="
            selected() === t.id
              ? 'border-primary-600 font-bold text-primary-800'
              : 'border-transparent font-semibold text-text-secondary hover:text-text'
          "
          [attr.aria-selected]="selected() === t.id"
          (click)="selected.set(t.id)"
        >
          {{ t.label }}
          @if (t.count !== undefined) {
            <span
              class="font-bold"
              [class]="selected() === t.id ? 'text-primary-800' : 'text-text-muted'"
              >{{ t.count }}</span
            >
          }
        </button>
      }
    </div>
  `,
  host: { class: 'block min-w-0 max-w-full border-b border-border' },
})
export class AdminTabs<T extends string> {
  readonly tabs = input.required<TabOption<T>[]>();
  readonly selected = model.required<T>();
  readonly label = input('Prikaz');
}

@Component({
  selector: 'app-provider-status',
  imports: [Badge],
  template: `<app-badge size="sm" [tone]="meta().tone" [icon]="meta().icon">{{
    meta().label
  }}</app-badge>`,
})
export class ProviderStatusBadge {
  readonly status = input.required<ProviderStatus>();
  protected readonly meta = computed(() => STATUS_META[this.status()]);
}

/** Selected-or-not pill button for one choice among a few (Viber / SMS / Email, reasons). */
@Component({
  selector: 'app-choice-chip',
  template: `
    <button
      type="button"
      class="inline-flex h-11 items-center gap-1.5 rounded-full px-4"
      [class]="
        selected()
          ? 'border-2 border-primary-600 bg-primary-50 font-bold text-primary-800'
          : 'border-[1.5px] border-border-input bg-surface font-semibold hover:border-primary-300'
      "
      [attr.aria-pressed]="selected()"
    >
      <ng-content />
    </button>
  `,
  host: { class: 'contents' },
})
export class ChoiceChip {
  readonly selected = input(false);
}

/** Lowercase Serbian month in the locative, for "Prihod u novembru". */
export const MONTHS_LOCATIVE = [
  'januaru',
  'februaru',
  'martu',
  'aprilu',
  'maju',
  'junu',
  'julu',
  'avgustu',
  'septembru',
  'oktobru',
  'novembru',
  'decembru',
];

/** "Grad: Svi" — a pill over a native select, for table filters. */
@Component({
  selector: 'app-filter-select',
  imports: [Icon],
  template: `
    <span class="text-text-secondary">{{ label() }}:</span>
    <strong class="font-semibold">{{ current() }}</strong>
    <app-icon name="chevron-down" [size]="16" class="text-text-muted" />
    <select
      class="absolute inset-0 cursor-pointer opacity-0"
      [attr.aria-label]="label()"
      [value]="value()"
      (change)="value.set($any($event.target).value)"
    >
      @for (o of options(); track o.value) {
        <option [value]="o.value" [selected]="o.value === value()">{{ o.label }}</option>
      }
    </select>
  `,
  host: {
    class:
      'relative inline-flex h-10 items-center gap-1.5 rounded-full border-[1.5px] border-border-input bg-surface px-3.5 text-[15px] focus-within:border-primary-600 hover:border-primary-300',
    '[class.border-primary-600]': 'value() !== options()[0]?.value',
  },
})
export class FilterSelect {
  readonly label = input.required<string>();
  readonly options = input.required<{ value: string; label: string }[]>();
  readonly value = model('');
  protected readonly current = computed(
    () => this.options().find((o) => o.value === this.value())?.label ?? '',
  );
}
