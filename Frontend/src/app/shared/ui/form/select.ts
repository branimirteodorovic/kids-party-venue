import { Component, computed, ElementRef, inject, input, model, signal } from '@angular/core';
import { Icon } from '../icon/icon';

export interface SelectOption<T = string> {
  value: T;
  label: string;
}

/** A dropdown for 6+ options. The list opens under the field. */
@Component({
  selector: 'app-select',
  imports: [Icon],
  template: `
    <button
      type="button"
      [id]="selectId()"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open()"
      [attr.aria-invalid]="invalid() || null"
      [disabled]="disabled()"
      class="flex h-14 w-full items-center justify-between gap-2 rounded-md bg-surface pr-3 pl-4 text-left text-body-lg"
      [class]="fieldClass()"
      (click)="open.set(!open())"
      (keydown.escape)="open.set(false)"
    >
      <span [class.text-disabled-fg]="!selected()">{{ selected()?.label ?? placeholder() }}</span>
      <app-icon [name]="open() ? 'chevron-up' : 'chevron-down'" [size]="20" />
    </button>
    @if (open()) {
      <div
        role="listbox"
        class="absolute top-full right-0 left-0 z-30 mt-1 flex max-h-80 flex-col overflow-y-auto rounded-md border border-border bg-surface py-1.5 shadow-popover"
      >
        @for (option of options(); track option.value) {
          @let isSelected = option.value === value();
          <button
            type="button"
            role="option"
            [attr.aria-selected]="isSelected"
            class="flex min-h-12 items-center justify-between px-4 text-left hover:bg-surface-muted"
            [class]="isSelected ? 'bg-primary-50 font-semibold text-primary-700' : ''"
            (click)="pick(option.value)"
          >
            {{ option.label }}
            @if (isSelected) {
              <app-icon name="check" [size]="20" />
            }
          </button>
        }
      </div>
    }
  `,
  host: {
    class: 'relative block',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class Select<T = string> {
  readonly options = input.required<SelectOption<T>[]>();
  readonly value = model<T>();
  readonly selectId = input<string>();
  readonly placeholder = input('Izaberite');
  readonly invalid = input(false);
  readonly disabled = input(false);

  protected readonly open = signal(false);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly selected = computed(() =>
    this.options().find((o) => o.value === this.value()),
  );
  protected readonly fieldClass = computed(() => {
    if (this.disabled()) return 'border-[1.5px] border-border bg-surface-sunken! text-disabled-fg';
    if (this.invalid()) return 'border-2 border-danger-fg';
    if (this.open())
      return 'border-2 border-primary-600 shadow-[0_0_0_4px_var(--color-primary-100)]';
    return 'border-[1.5px] border-border-input';
  });

  protected pick(value: T) {
    this.value.set(value);
    this.open.set(false);
  }

  protected onDocumentClick(event: MouseEvent) {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
