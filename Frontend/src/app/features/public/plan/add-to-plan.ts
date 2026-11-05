import { booleanAttribute, Component, computed, inject, input } from '@angular/core';
import { PlanApi } from '../../../core/api/plan-api';
import { SearchState } from '../search/search-state';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { Icon } from '../../../shared/ui/icon/icon';

/** "U plan" on cards and profiles: collects providers for one party, sent together later. */
@Component({
  selector: 'app-add-to-plan',
  imports: [Icon],
  template: `
    <button
      type="button"
      class="inline-flex items-center justify-center gap-1.5 rounded-[12px] font-bold whitespace-nowrap"
      [class]="
        (large() ? 'h-12 px-4 ' : 'h-10 px-3 text-sm ') +
        (inPlan()
          ? 'border-[1.5px] border-success-border bg-success-bg text-success-fg'
          : 'border-[1.5px] border-primary-200 bg-surface text-primary-800 hover:bg-primary-50')
      "
      [attr.aria-pressed]="inPlan()"
      (click)="toggle()"
    >
      <app-icon [name]="inPlan() ? 'check' : 'clipboard-list'" [size]="large() ? 18 : 16" />{{
        inPlan() ? 'U planu' : 'U plan'
      }}
    </button>
  `,
  host: { class: 'relative z-10 inline-flex' },
})
export class AddToPlan {
  readonly providerId = input.required<string>();
  readonly large = input(false, { transform: booleanAttribute });

  private readonly plan = inject(PlanApi);
  private readonly search = inject(SearchState);
  private readonly toast = inject(ToastService);

  protected readonly inPlan = computed(() => this.plan.has(this.providerId()));

  protected toggle() {
    const id = this.providerId();
    const before = structuredClone(this.plan.draft()?.items ?? []);
    const name = this.plan.provider(id).name;
    if (this.inPlan()) {
      this.plan.remove(id);
      this.toast.show(`${name} je izbačen iz plana.`, {
        undo: () => this.plan.restoreItems(before),
      });
      return;
    }
    const c = this.search.criteria();
    const result = this.plan.add(id, { date: c.date, kids: c.kids, adults: c.adults });
    if (result.full) {
      this.toast.show('U planu su već 3 rođendaonice — izbacite jednu da dodate ovu.', {
        tone: 'warning',
      });
      return;
    }
    const replaced = result.replaced ? ` Umesto: ${this.plan.provider(result.replaced).name}.` : '';
    this.toast.show(`${name} je u planu. Isti datum i broj gostiju su već upisani.${replaced}`, {
      undo: () => this.plan.restoreItems(before),
    });
  }
}
