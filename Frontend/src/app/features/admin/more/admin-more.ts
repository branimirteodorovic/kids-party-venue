import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';
import { AdminApi } from '../../../core/api/admin-api';
import { DemoStore } from '../../../demo/demo-store';

/** /admin/vise — the admin sections that don't fit in the phone's bottom tabs. */
@Component({
  selector: 'app-admin-more',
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
              <span class="text-[13px] font-bold text-info-fg">{{ item.note }}</span>
            }
            <app-icon name="chevron-right" [size]="20" class="text-text-muted" />
          </a>
        }
      </nav>
    </div>
  `,
})
export class AdminMore {
  private readonly api = inject(AdminApi);
  private readonly store = inject(DemoStore);

  protected readonly items = computed(() => {
    const reviews = this.api.pendingReviews().length;
    const ready = this.store
      .prospects()
      .filter((p) => p.status === 'interested' && !p.providerId).length;
    return [
      { label: 'Novi ponuđač', icon: 'plus', link: '/admin/novi-ponudjac' },
      {
        label: 'Potencijalni ponuđači',
        icon: 'archive',
        link: '/admin/potencijalni',
        note: ready ? `${ready} zainteresovana` : undefined,
      },
      {
        label: 'Recenzije',
        icon: 'star',
        link: '/admin/recenzije',
        note: reviews ? `${reviews} čeka` : undefined,
      },
      { label: 'Ponude', icon: 'tag', link: '/admin/ponude' },
      { label: 'Gradovi', icon: 'map-pin', link: '/admin/gradovi' },
      { label: 'Šifarnici', icon: 'list', link: '/admin/sifarnici' },
    ];
  });
}
