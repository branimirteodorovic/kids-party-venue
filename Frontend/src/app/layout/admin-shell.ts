import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { LogoMark } from '../shared/ui/logo/logo';
import { Icon } from '../shared/ui/icon/icon';
import { BottomNav, NavItem, SideNavLinks } from './nav';
import { DemoStore } from '../demo/demo-store';
import { AdminApi } from '../core/api/admin-api';
import { subscriptionStatus } from '../core/domain/admin';

/** The portal owner's admin. Light sidebar with an "Admin" label so it's never mixed up with the owner panel. */
@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, LogoMark, Icon, BottomNav, SideNavLinks],
  template: `
    <div class="flex min-h-dvh">
      <nav
        aria-label="Admin"
        class="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-surface-muted px-2.5 py-3.5 desktop:flex"
      >
        <a
          routerLink="/admin"
          class="flex items-center gap-2 px-2 pt-1 pb-3.5 text-text no-underline hover:text-text"
        >
          <app-logo-mark [size]="30" />
          <span class="font-heading text-lg font-extrabold">Slavljenik.rs</span>
          <span
            class="ml-auto inline-flex h-[22px] items-center rounded-full bg-ink px-2 text-xs font-bold text-white"
            >Admin</span
          >
        </a>
        <app-side-nav-links [items]="sideItems()" />
        <div
          class="mt-auto flex items-center gap-2 border-t border-border px-2 pt-3 text-caption text-text-secondary"
        >
          <app-icon name="user" [size]="18" />Branimir · admin
        </div>
      </nav>

      <div class="flex min-w-0 flex-1 flex-col">
        <header
          class="sticky top-0 z-20 flex items-center gap-2 border-b border-surface-sunken bg-surface px-4 pt-3.5 pb-2.5 desktop:hidden"
        >
          <app-logo-mark [size]="30" />
          <strong class="flex-1 text-body-lg">Slavljenik.rs</strong>
          <span
            class="inline-flex h-6 items-center rounded-full bg-ink px-2 text-xs font-bold text-white"
            >Admin</span
          >
        </header>
        <main id="main" class="flex-1 pb-24 desktop:pb-0">
          <router-outlet />
        </main>
        <app-bottom-nav
          [items]="bottomItems()"
          label="Admin"
          class="fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] desktop:hidden"
        />
      </div>
    </div>
  `,
})
export class AdminShell {
  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);

  private readonly inReview = computed(() => this.api.queue().length);
  private readonly late = computed(
    () => this.store.subscriptions().filter((s) => subscriptionStatus(s).state === 'late').length,
  );
  private readonly reviews = computed(() => this.api.pendingReviews().length);

  protected readonly sideItems = computed<NavItem[]>(() => [
    { label: 'Pregled', icon: 'chart-column', link: '/admin', exact: true },
    { label: 'Na proveri', icon: 'clock', link: '/admin/na-proveri', badge: this.inReview() },
    { label: 'Ponuđači', icon: 'store', link: '/admin/ponudjaci' },
    { label: 'Novi ponuđač', icon: 'plus', link: '/admin/novi-ponudjac' },
    { label: 'Potencijalni ponuđači', icon: 'archive', link: '/admin/potencijalni' },
    { label: 'Pretplate i uplate', icon: 'credit-card', link: '/admin/uplate', badge: this.late() },
    {
      label: 'Recenzije',
      icon: 'star',
      link: '/admin/recenzije',
      badge: this.reviews(),
      badgeTone: 'info',
    },
    { label: 'Ponude', icon: 'tag', link: '/admin/ponude' },
    { label: 'Gradovi', icon: 'map-pin', link: '/admin/gradovi' },
    { label: 'Šifarnici', icon: 'list', link: '/admin/sifarnici' },
  ]);

  protected readonly bottomItems = computed<NavItem[]>(() => [
    { label: 'Pregled', icon: 'chart-column', link: '/admin', exact: true },
    { label: 'Provera', icon: 'clock', link: '/admin/na-proveri', badge: this.inReview() },
    { label: 'Ponuđači', icon: 'store', link: '/admin/ponudjaci' },
    { label: 'Uplate', icon: 'credit-card', link: '/admin/uplate', badge: this.late() },
    { label: 'Više', icon: 'menu', link: '/admin/vise' },
  ]);
}
