import { booleanAttribute, Component, computed, input, numberAttribute } from '@angular/core';
import { ICON_NAMES } from '../../../core/icons';
import { LucideDynamicIcon } from '@lucide/angular';

@Component({
  selector: 'app-icon',
  imports: [LucideDynamicIcon],
  template: `
    <svg
      [lucideIcon]="safeName()"
      [size]="size()"
      [attr.aria-hidden]="label() ? null : 'true'"
      [attr.aria-label]="label() ?? null"
      [attr.role]="label() ? 'img' : null"
      [attr.fill]="filled() ? 'currentColor' : 'none'"
    ></svg>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class Icon {
  /** A registered Lucide icon name, e.g. 'calendar-days'. */
  readonly name = input.required<string>();
  readonly size = input(24, { transform: numberAttribute });
  /** Only for an icon that stands alone and means something. Icons next to text get no label. */
  readonly label = input<string>();
  readonly filled = input(false, { transform: booleanAttribute });

  protected readonly safeName = computed(() => {
    const name = this.name();
    if (ICON_NAMES.has(name)) return name;
    console.warn(`Icon '${name}' is not registered in core/icons.ts`);
    return 'circle';
  });
}
