import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { VenueTile } from '../shared/venue-tile';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';

/** /sacuvano — venues the parent marked with the heart. Kept on this device. */
@Component({
  selector: 'app-saved',
  imports: [RouterLink, VenueTile, EmptyState],
  template: `
    <div
      class="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 pt-6 pb-16 tablet:px-6 desktop:px-8"
    >
      <div>
        <h1 class="text-h1">Sačuvano</h1>
        <p class="text-text-secondary">
          Prostori koje ste sačuvali. Čuvamo ih na ovom uređaju, bez naloga.
        </p>
      </div>
      @if (saved().length) {
        <div class="grid gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
          @for (p of saved(); track p.id) {
            <app-venue-tile [provider]="p" showFavorite showChips />
          }
        </div>
      } @else {
        <app-empty-state
          heading="Još niste ništa sačuvali"
          message="Dodirnite srce na kartici prostora da ga sačuvate za kasnije."
          icon="heart"
        >
          <a
            routerLink="/"
            class="flex h-12 items-center justify-center rounded-md bg-primary-600 font-bold text-white no-underline hover:text-white"
            >Pronađi rođendaonicu</a
          >
        </app-empty-state>
      }
    </div>
  `,
})
export class Saved {
  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  protected readonly saved = computed(() =>
    this.store.providers().filter((p) => this.session.favorites().includes(p.id)),
  );
}
