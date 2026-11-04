import { booleanAttribute, Component, input } from '@angular/core';
import { Icon } from '../icon/icon';
import { Illustration, IllustrationName } from '../feedback/illustration';

export type HeadingLevel = 'h2' | 'h3';

/** Always offers a next step — never only "Nema rezultata". Actions go in the content. */
@Component({
  imports: [Icon, Illustration],
  selector: 'app-empty-state',
  templateUrl: './empty-state.html',
  host: {
    class: 'flex flex-col items-center justify-center gap-3 rounded-lg px-2 py-6 text-center',
    '[class.bg-surface-muted]': '!plain()',
  },
})
export class EmptyState {
  readonly heading = input.required<string>();
  readonly message = input<string>();
  readonly icon = input<string>();
  readonly illustration = input<IllustrationName>();
  readonly headingLevel = input<HeadingLevel>('h3');
  readonly plain = input(false, { transform: booleanAttribute });
}
