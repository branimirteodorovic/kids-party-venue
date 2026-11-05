import { Component, computed, inject, input } from '@angular/core';
import { DemoStore } from '../../demo/demo-store';
import { AvailabilityWidget, WidgetMode } from './availability-widget';

/** /k/:slug — the widget on its own, for an iframe on the owner's site or a link from Instagram. */
@Component({
  selector: 'app-widget-page',
  imports: [AvailabilityWidget],
  template: `
    <div class="flex min-h-dvh justify-center bg-surface-muted p-3">
      @if (provider(); as p) {
        <app-availability-widget
          [provider]="p"
          [mode]="initialMode()"
          class="w-full max-w-[880px]"
        />
      } @else {
        <p class="p-6 text-text-secondary">Kalendar nije pronađen.</p>
      }
    </div>
  `,
})
export class WidgetPage {
  readonly slug = input.required<string>();
  readonly prikaz = input<string>();

  private readonly store = inject(DemoStore);
  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.slug === this.slug()),
  );
  protected readonly initialMode = computed<WidgetMode>(() =>
    this.prikaz() === 'nedelja' ? 'week' : 'month',
  );
}
