import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';
import { SessionService } from '../../../core/session';
import { DemoStore } from '../../../demo/demo-store';
import { getsSuggestions } from '../../../core/api/subscription-api';
import { daysBetween, todayIso } from '../../../shared/util/dates';

/** /panel/vise — everything that doesn't fit in the bottom tabs. */
@Component({
  selector: 'app-panel-more',
  imports: [RouterLink, Icon],
  template: `
    <div class="mx-auto flex max-w-[640px] flex-col gap-5 px-4 pt-5 pb-32">
      <h1 class="text-[26px]">Više</h1>
      <nav
        aria-label="Više"
        class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface"
      >
        @for (item of items(); track item.link; let first = $first) {
          <a
            [routerLink]="item.link"
            class="flex min-h-14 items-center gap-3 px-4 font-semibold text-text no-underline hover:bg-surface-muted hover:text-text"
            [class.border-t]="!first"
            [class.border-surface-sunken]="!first"
          >
            <app-icon [name]="item.icon" [size]="22" class="text-text-secondary" />
            <span class="flex-1">{{ item.label }}</span>
            @if (item.note) {
              <span
                class="text-[13px] font-bold"
                [class]="item.warn ? 'text-warning-fg' : 'text-primary-700'"
                >{{ item.note }}</span
              >
            }
            <app-icon name="chevron-right" [size]="20" class="text-text-muted" />
          </a>
        }
      </nav>
      <div class="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4">
        <strong>Treba vam pomoć?</strong>
        <span class="text-caption text-text-muted">Pozovite nas radnim danima 9–17 h</span>
        <a href="tel:+381211234567" class="inline-flex min-h-11 items-center font-bold"
          >021 123 4567</a
        >
      </div>
      <button
        type="button"
        class="flex h-12 items-center justify-center gap-2 rounded-md font-semibold text-danger-fg hover:bg-danger-bg"
        (click)="signOut()"
      >
        <app-icon name="log-out" [size]="20" />Odjavi se
      </button>
    </div>
  `,
})
export class PanelMore {
  private readonly session = inject(SessionService);
  private readonly store = inject(DemoStore);
  private readonly router = inject(Router);

  protected readonly items = computed(() => {
    const sub = this.store.subscriptions().find((s) => s.ownerId === this.session.owner().id);
    const days = sub ? daysBetween(todayIso(), sub.until) : 99;
    return [
      { label: 'Statistika', icon: 'chart-column', link: '/panel/statistika' },
      {
        label: 'Predlozi',
        icon: 'lightbulb',
        link: '/panel/predlozi',
        note: getsSuggestions(sub?.plan) ? '2 nova' : undefined,
      },
      {
        label: 'Pretplata',
        icon: 'credit-card',
        link: '/panel/pretplata',
        note: days <= 7 ? `za ${days} dana` : undefined,
        warn: true,
      },
      { label: 'Kalendar za vaš sajt', icon: 'code', link: '/panel/kalendar-za-sajt' },
      { label: 'Podešavanja', icon: 'settings', link: '/panel/podesavanja' },
      { label: 'Pomoć', icon: 'circle-question-mark', link: '/panel/pomoc' },
    ];
  });

  protected signOut() {
    this.session.signOutOwner();
    this.router.navigateByUrl('/prijava');
  }
}
