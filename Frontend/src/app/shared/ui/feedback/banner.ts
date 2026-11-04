import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

export type BannerTone = 'danger' | 'warning' | 'info' | 'success' | 'neutral';

const TONES: Record<BannerTone, { box: string; icon: string; title: string; iconName: string }> = {
  danger: {
    box: 'bg-danger-bg border-danger-border',
    icon: 'text-danger-fg',
    title: 'text-danger-fg',
    iconName: 'circle-x',
  },
  warning: {
    box: 'bg-warning-bg border-warning-border',
    icon: 'text-warning-icon',
    title: 'text-warning-fg',
    iconName: 'triangle-alert',
  },
  info: {
    box: 'bg-info-bg border-info-border',
    icon: 'text-info-fg',
    title: 'text-info-fg',
    iconName: 'info',
  },
  success: {
    box: 'bg-success-bg border-success-border',
    icon: 'text-success-fg',
    title: 'text-success-fg',
    iconName: 'circle-check',
  },
  neutral: {
    box: 'bg-surface-muted border-transparent',
    icon: 'text-info-fg',
    title: 'text-text',
    iconName: 'info',
  },
};

/** Inline, at the top of the content: what happened, and one thing to do about it. */
@Component({
  selector: 'app-banner',
  imports: [Icon],
  template: `
    <app-icon [name]="icon() ?? style.iconName" [size]="24" class="mt-0.5" [class]="style.icon" />
    <div class="flex flex-1 flex-col gap-1">
      @if (heading()) {
        <strong [class]="style.title">{{ heading() }}</strong>
      }
      <span class="text-text-secondary"><ng-content /></span>
      <div class="flex flex-wrap gap-2 empty:hidden [&:has(*)]:mt-1.5">
        <ng-content select="[bannerActions]" />
      </div>
    </div>
    @if (dismissible()) {
      <button
        type="button"
        class="-mt-3 -mr-3 flex size-12 shrink-0 items-center justify-center rounded-full hover:bg-black/5"
        aria-label="Zatvori obaveštenje"
        (click)="dismiss.emit()"
      >
        <app-icon name="x" [size]="20" />
      </button>
    }
  `,
  host: {
    '[class]': 'hostClass()',
    '[attr.role]': 'tone() === "danger" || tone() === "warning" ? "alert" : "status"',
  },
})
export class Banner {
  readonly tone = input<BannerTone>('info');
  readonly heading = input<string>();
  readonly icon = input<string>();
  readonly dismissible = input(false, { transform: booleanAttribute });
  readonly dismiss = output<void>();

  protected get style() {
    return TONES[this.tone()];
  }

  protected readonly hostClass = computed(
    () => `flex items-start gap-3 rounded-lg border p-4 ${TONES[this.tone()].box}`,
  );
}
