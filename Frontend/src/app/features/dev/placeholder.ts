import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { buttonClasses } from '../../shared/ui/button/button';

/** A screen that isn't built yet. */
@Component({
  selector: 'app-placeholder',
  imports: [EmptyState, RouterLink],
  template: `
    <div class="mx-auto max-w-page px-4 py-16 tablet:px-8">
      <app-empty-state
        [heading]="title()"
        message="Ovaj ekran je u izradi."
        illustration="empty-calendar"
        headingLevel="h2"
      >
        <a routerLink="/" [class]="link">Na početnu</a>
      </app-empty-state>
    </div>
  `,
})
export class Placeholder {
  protected readonly title = toSignal(
    inject(ActivatedRoute).data.pipe(map((d) => (d['title'] as string) ?? 'Uskoro')),
    {
      initialValue: 'Uskoro',
    },
  );
  protected readonly link = buttonClasses('secondary');
}
