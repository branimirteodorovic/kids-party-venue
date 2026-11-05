import { Component, computed, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { PlanApi } from '../../../core/api/plan-api';
import { Icon } from '../../../shared/ui/icon/icon';

/** "Plan: 4" floating over the public pages while the parent is collecting providers. */
@Component({
  selector: 'app-plan-pill',
  imports: [RouterLink, Icon],
  template: `
    @if (visible()) {
      <a
        routerLink="/plan"
        class="fixed bottom-[108px] left-4 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-primary-700 pr-5 pl-4 font-bold text-white no-underline shadow-window hover:bg-primary-800 hover:text-white desktop:bottom-6 desktop:left-6"
        [attr.aria-label]="'Plan proslave, ' + plan.count() + ' ponuđača'"
      >
        <app-icon name="clipboard-list" [size]="20" />Plan: {{ plan.count() }}
      </a>
    }
  `,
})
export class PlanPill {
  protected readonly plan = inject(PlanApi);
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly visible = computed(
    () => this.plan.count() > 0 && !this.url().startsWith('/plan'),
  );
}
