import { booleanAttribute, Component, input } from '@angular/core';
import { Icon } from '../icon/icon';

/** Label above, control in the middle, hint or error below. */
@Component({
  selector: 'app-field',
  imports: [Icon],
  template: `
    @if (label()) {
      <label [attr.for]="for()" class="font-semibold" [class.text-disabled-fg]="disabled()">
        {{ label() }}
        @if (optional()) {
          <span class="font-normal text-text-muted">(nije obavezno)</span>
        }
      </label>
    }
    <ng-content />
    @if (error()) {
      <span [id]="for() + '-msg'" class="flex items-start gap-1.5 text-danger-fg" role="alert">
        <app-icon name="circle-alert" [size]="20" class="mt-0.5" />{{ error() }}
      </span>
    } @else if (success()) {
      <span [id]="for() + '-msg'" class="text-caption text-success-fg">{{ success() }}</span>
    } @else if (hint()) {
      <span [id]="for() + '-msg'" class="text-caption text-text-muted">{{ hint() }}</span>
    }
  `,
  host: { class: 'flex flex-col gap-1.5' },
})
export class Field {
  readonly label = input<string>();
  /** The id of the control inside. */
  readonly for = input<string>();
  readonly hint = input<string>();
  readonly error = input<string | null>();
  readonly success = input<string>();
  readonly optional = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
}
