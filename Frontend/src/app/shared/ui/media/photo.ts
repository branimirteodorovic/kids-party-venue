import { Component, computed, input } from '@angular/core';
import { Icon } from '../icon/icon';

/** Placeholder colors from the design, used until a real photo exists. */
export type PhotoTone =
  'primary' | 'accent' | 'paid' | 'sunken' | 'lavender' | 'info' | 'success' | 'warning';

export interface PhotoData {
  label: string;
  tone: PhotoTone;
  url?: string;
}

const TONES: Record<PhotoTone, string> = {
  primary: 'bg-primary-100 text-primary-500',
  accent: 'bg-accent-100 text-accent-700',
  paid: 'bg-paid-bg text-paid-fg',
  sunken: 'bg-surface-sunken text-text-secondary',
  lavender: 'bg-primary-200 text-primary-700',
  info: 'bg-info-bg text-info-fg',
  success: 'bg-success-bg text-success-fg',
  warning: 'bg-warning-bg text-warning-fg',
};

/** A real photo, or the design's tinted placeholder with an icon and a caption. */
@Component({
  selector: 'app-photo',
  imports: [Icon],
  template: `
    @if (photo().url) {
      <img
        [src]="photo().url"
        [alt]="alt() ?? photo().label"
        class="size-full object-cover"
        loading="lazy"
      />
    } @else {
      <span
        class="flex flex-col items-center gap-1.5 text-caption"
        [attr.aria-label]="alt() ?? photo().label"
        role="img"
      >
        @if (showIcon()) {
          <app-icon name="image" [size]="iconSize()" />
        }
        @if (showLabel()) {
          {{ photo().label }}
        }
      </span>
    }
    <ng-content />
  `,
  host: { '[class]': 'hostClass()' },
})
export class Photo {
  readonly photo = input.required<PhotoData>();
  readonly alt = input<string>();
  readonly showLabel = input(true);
  readonly showIcon = input(true);
  readonly iconSize = input(32);

  protected readonly hostClass = computed(
    () =>
      `relative flex items-center justify-center overflow-hidden ${this.photo().url ? 'bg-surface-sunken' : TONES[this.photo().tone]}`,
  );
}
