import {
  booleanAttribute,
  Component,
  computed,
  HostAttributeToken,
  inject,
  input,
} from '@angular/core';
import { Icon } from '../icon/icon';

export type ButtonVariant =
  'primary' | 'secondary' | 'text' | 'quiet' | 'danger' | 'danger-outline';
export type ButtonSize = 'md' | 'lg';

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-semibold no-underline transition-colors ' +
  'disabled:cursor-not-allowed aria-disabled:pointer-events-none';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-600 text-white hover:bg-primary-700 hover:text-white hover:shadow-[0_2px_8px_rgb(74_47_163/0.3)] active:bg-primary-800 ' +
    'disabled:bg-border disabled:text-disabled-fg disabled:shadow-none',
  secondary:
    'border-2 border-primary-200 bg-surface text-primary-700 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 active:bg-primary-100 ' +
    'disabled:border-border disabled:bg-surface disabled:text-text-disabled',
  text: 'px-3! text-primary-600 hover:bg-primary-50 hover:text-primary-700 hover:underline disabled:bg-transparent disabled:text-text-disabled disabled:no-underline',
  quiet: 'text-text-secondary hover:bg-surface-sunken hover:text-text disabled:text-text-disabled',
  danger:
    'bg-danger-fg text-white hover:bg-danger-hover hover:text-white disabled:bg-border disabled:text-disabled-fg',
  'danger-outline':
    'border-2 border-danger-border bg-surface text-danger-fg hover:bg-danger-bg hover:text-danger-fg',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-12 px-5 text-label',
  lg: 'min-h-14 px-6 text-button font-bold',
};

/** Exported so links that look like buttons can reuse it. */
export function buttonClasses(
  variant: ButtonVariant,
  size: ButtonSize = 'md',
  fullWidth = false,
): string {
  return `${BASE} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''}`;
}

/** `<button appButton>` and `<a appButton routerLink>`. */
@Component({
  selector: 'button[appButton], a[appButton]',
  imports: [Icon],
  template: `
    @if (loading()) {
      <app-icon name="loader-circle" [size]="20" class="animate-spin" />
    } @else if (icon()) {
      <app-icon [name]="icon()!" [size]="20" />
    }
    <ng-content />
    @if (trailingIcon()) {
      <app-icon [name]="trailingIcon()!" [size]="20" />
    }
  `,
  host: {
    '[class]': 'classes()',
    '[attr.disabled]': 'disabled() ? "" : null',
    '[attr.aria-busy]': 'loading() || null',
    '[class.pointer-events-none]': 'loading()',
  },
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly icon = input<string>();
  readonly trailingIcon = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly fullWidth = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(() =>
    buttonClasses(this.variant(), this.size(), this.fullWidth()),
  );
}

export type IconButtonVariant = 'outline' | 'filled' | 'ghost' | 'overlay';

const ICON_BUTTON_CLASSES: Record<IconButtonVariant, string> = {
  outline: 'border-2 border-border bg-surface text-text hover:bg-surface-muted',
  filled: 'bg-surface-sunken text-text hover:bg-border',
  ghost: 'text-text hover:bg-surface-sunken',
  overlay: 'bg-white/95 text-text shadow-sm hover:bg-white',
};

/** Round 48 px button with only an icon. Always give it an aria-label; it doubles as the tooltip. */
@Component({
  selector: 'button[appIconButton], a[appIconButton]',
  imports: [Icon],
  template: `<app-icon [name]="icon()" [size]="iconSize()" [filled]="filled()" />`,
  host: {
    '[class]': 'classes()',
    '[attr.title]': 'label',
  },
})
export class IconButton {
  readonly icon = input.required<string>();
  protected readonly label = inject(new HostAttributeToken('aria-label'), { optional: true });
  readonly variant = input<IconButtonVariant>('ghost');
  readonly iconSize = input(20);
  readonly filled = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(
    () =>
      'inline-flex size-12 shrink-0 items-center justify-center rounded-full transition-colors ' +
      ICON_BUTTON_CLASSES[this.variant()],
  );
}
