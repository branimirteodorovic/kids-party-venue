import {
  booleanAttribute,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * - `sheet`: bottom sheet on a phone, 440 px side panel from tablet up.
 * - `bottom`: bottom sheet on a phone, centered window from tablet up.
 * - `modal`: centered window everywhere; only for irreversible actions.
 */
export type SheetVariant = 'sheet' | 'bottom' | 'modal';

const VARIANT_CLASSES: Record<SheetVariant, string> = {
  sheet:
    'mt-auto mb-0 w-full max-w-none max-h-[92dvh] rounded-t-3xl ' +
    'tablet:my-0 tablet:mr-0 tablet:ml-auto tablet:h-dvh tablet:max-h-none tablet:w-[440px] tablet:rounded-none',
  bottom:
    'mt-auto mb-0 w-full max-w-none max-h-[92dvh] rounded-t-3xl ' +
    'tablet:m-auto tablet:w-[min(560px,calc(100vw-48px))] tablet:max-h-[88dvh] tablet:rounded-3xl',
  modal: 'm-auto w-[calc(100vw-32px)] max-w-[420px] rounded-3xl',
};

const WIDE_BOTTOM_CLASSES =
  'mt-auto mb-0 w-full max-w-none max-h-[92dvh] rounded-t-3xl ' +
  'tablet:m-auto tablet:w-[min(800px,calc(100vw-48px))] tablet:max-h-[88dvh] tablet:rounded-3xl';

/** One container for dialogs: same content, the right shape per screen size. Built on <dialog>. */
@Component({
  selector: 'app-sheet',
  imports: [Icon],
  template: `
    <dialog
      #dialog
      class="flex-col overflow-hidden bg-surface p-0 text-text shadow-window outline-none backdrop:bg-ink/45 open:flex"
      [class]="dialogClass()"
      [attr.aria-label]="heading()"
      tabindex="-1"
      (close)="open.set(false)"
      (keydown.escape)="open.set(false)"
      (click)="onBackdropClick($event)"
    >
      @if (open()) {
        @if (variant() !== 'modal') {
          <div class="flex justify-center pt-2 tablet:hidden" aria-hidden="true">
            <span class="h-1 w-10 rounded-full bg-border-strong"></span>
          </div>
        }
        @if (heading() && !bare()) {
          <div
            class="flex items-center justify-between gap-2 py-1 pr-2 pl-5 tablet:border-b tablet:border-surface-sunken tablet:py-3 tablet:pl-6"
          >
            <strong class="font-heading text-h3">{{ heading() }}</strong>
            <button
              type="button"
              class="flex size-12 items-center justify-center rounded-full hover:bg-surface-sunken"
              aria-label="Zatvori"
              (click)="open.set(false)"
            >
              <app-icon name="x" [size]="20" />
            </button>
          </div>
        }
        <div
          class="flex-1 overflow-y-auto"
          [class]="bare() ? '' : 'px-5 pt-2 pb-4 tablet:px-6 tablet:pt-5'"
        >
          <ng-content />
        </div>
        <div
          class="flex gap-2 border-t border-surface-sunken px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] empty:hidden tablet:px-6 tablet:pb-4"
        >
          <ng-content select="[sheetFooter]" />
        </div>
      }
    </dialog>
  `,
})
export class Sheet {
  readonly open = model(false);
  readonly heading = input<string>();
  readonly variant = input<SheetVariant>('sheet');
  /** No header or padding; the content draws everything. */
  readonly bare = input(false, { transform: booleanAttribute });
  /** A wider centered window from tablet up, for two-column content (`bottom` only). */
  readonly wide = input(false, { transform: booleanAttribute });

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly dialogClass = computed(() =>
    this.wide() && this.variant() === 'bottom'
      ? WIDE_BOTTOM_CLASSES
      : VARIANT_CLASSES[this.variant()],
  );

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      if (this.open() && !el.open) {
        el.showModal();
      } else if (!this.open() && el.open) {
        el.close();
      }
    });
  }

  protected onBackdropClick(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) {
      this.open.set(false);
    }
  }
}

export type ConfirmTone = 'danger' | 'primary';

/** "Otkazati rezervaciju za 14. novembar?" Title is a question; buttons say exactly what they do. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [Sheet, Icon],
  template: `
    <app-sheet [(open)]="open" variant="modal" [heading]="heading()" bare>
      <div class="flex flex-col gap-3 p-6">
        @if (icon()) {
          <span
            class="flex size-12 items-center justify-center rounded-full"
            [class]="
              tone() === 'danger' ? 'bg-danger-bg text-danger-fg' : 'bg-primary-50 text-primary-600'
            "
          >
            <app-icon [name]="icon()!" [size]="24" />
          </span>
        }
        <strong class="font-heading text-[22px] leading-[30px] font-extrabold">{{
          heading()
        }}</strong>
        <div class="text-text-secondary"><ng-content /></div>
        <div class="mt-2 flex flex-col gap-2">
          <button
            type="button"
            class="h-14 rounded-md text-button font-bold text-white"
            [class]="
              tone() === 'danger'
                ? 'bg-danger-fg hover:bg-danger-hover'
                : 'bg-primary-600 hover:bg-primary-700'
            "
            (click)="confirm()"
          >
            {{ confirmLabel() }}
          </button>
          <button
            type="button"
            class="h-14 rounded-md border-2 border-primary-200 bg-surface text-button font-bold text-primary-700 hover:bg-primary-50"
            (click)="open.set(false)"
          >
            {{ cancelLabel() }}
          </button>
        </div>
      </div>
    </app-sheet>
  `,
})
export class ConfirmDialog {
  readonly open = model(false);
  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input('Odustani');
  readonly tone = input<ConfirmTone>('danger');
  readonly icon = input<string | undefined>('triangle-alert');
  readonly confirmed = output<void>();

  protected confirm() {
    this.confirmed.emit();
    this.open.set(false);
  }
}
