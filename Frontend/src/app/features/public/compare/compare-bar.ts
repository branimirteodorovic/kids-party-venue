import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { CompareState } from './compare-state';

/** Dark bar over the list while venues are picked for comparison. */
@Component({
  selector: 'app-compare-bar',
  imports: [RouterLink],
  template: `
    @if (compare.ids().length) {
      <div
        role="region"
        aria-label="Poređenje"
        class="flex flex-wrap items-center gap-3 rounded-lg bg-ink py-2.5 pr-2.5 pl-[18px] text-white shadow-window"
      >
        <span class="min-w-[200px] flex-1">
          Izabrano za poređenje: <strong>{{ names() }}</strong>
          @if (compare.ids().length < 2) {
            · izaberite još 1–2
          }
        </span>
        <button
          type="button"
          class="h-11 rounded-[10px] px-3.5 font-bold text-primary-200 hover:bg-white/10"
          (click)="compare.clear()"
        >
          Obriši
        </button>
        <a
          routerLink="/uporedi"
          class="inline-flex h-11 items-center rounded-[10px] px-[18px] font-bold no-underline"
          [class]="
            compare.ids().length > 1
              ? 'bg-primary-600 text-white hover:bg-primary-700 hover:text-white'
              : 'pointer-events-none bg-text-secondary text-border-strong'
          "
          [attr.aria-disabled]="compare.ids().length < 2 || null"
          >Uporedi ({{ compare.ids().length }})</a
        >
      </div>
    }
  `,
  host: { class: 'block' },
})
export class CompareBar {
  protected readonly compare = inject(CompareState);
  private readonly store = inject(DemoStore);

  protected readonly names = computed(() =>
    this.compare
      .ids()
      .map((id) => this.store.providers().find((p) => p.id === id)?.name)
      .filter(Boolean)
      .join(', '),
  );
}
