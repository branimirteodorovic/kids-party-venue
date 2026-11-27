import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { LogoMark } from '../shared/ui/logo/logo';
import { Icon } from '../shared/ui/icon/icon';
import { SessionService } from '../core/session';
import { DemoStore } from '../demo/demo-store';
import { BottomNav, NavItem, SideNavLinks } from './nav';
import { Sheet } from '../shared/ui/feedback/sheet';
import { Photo, PhotoData } from '../shared/ui/media/photo';
import { daysBetween, todayIso } from '../shared/util/dates';
import { pluralSr } from '../shared/util/format';
import { CATEGORY_META } from '../core/models';
import { getsSuggestions } from '../core/api/subscription-api';

/** The owner's panel: sidebar on desktop, top bar + bottom tabs on phone and tablet. */
@Component({
  selector: 'app-panel-shell',
  imports: [RouterOutlet, RouterLink, LogoMark, Icon, BottomNav, SideNavLinks, Sheet, Photo],
  template: `
    <div class="flex min-h-dvh">
      <nav
        aria-label="Panel"
        class="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-border bg-surface-muted px-3 py-4 desktop:flex"
      >
        <a
          routerLink="/panel"
          class="flex items-center gap-2 px-2 pt-1 pb-3.5 text-text no-underline hover:text-text"
        >
          <app-logo-mark [size]="30" />
          <span class="font-heading text-[19px] font-extrabold">Slavljenik.rs</span>
        </a>
        <button
          type="button"
          aria-haspopup="dialog"
          class="mb-3 flex min-h-[60px] items-center gap-2.5 rounded-[14px] border-[1.5px] border-border bg-surface px-2.5 py-2 text-left hover:border-border-strong"
          (click)="pickerOpen.set(true)"
        >
          <app-photo
            [photo]="provider().photos[0] ?? noPhoto"
            [showLabel]="false"
            [showIcon]="false"
            class="size-10 shrink-0 rounded-[10px]"
          />
          <span class="flex-1 leading-[19px]">
            <strong>{{ provider().name || 'Novi prostor' }}</strong
            ><br />
            <span class="text-[13px] text-text-muted">{{ providerCountLabel() }} · promeni</span>
          </span>
          <app-icon name="chevrons-up-down" [size]="20" />
        </button>
        <app-side-nav-links [items]="sideItems()" />
        <div class="mt-auto flex flex-col gap-1 rounded-md border border-border bg-surface p-3">
          <strong>Treba vam pomoć?</strong>
          <span class="text-caption text-text-muted">Pozovite nas radnim danima 9–17 h</span>
          <a href="tel:+381211234567" class="inline-flex min-h-10 items-center font-bold"
            >021 123 4567</a
          >
        </div>
      </nav>

      <div class="flex min-w-0 flex-1 flex-col">
        <header
          class="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-surface-sunken bg-surface pr-2 pl-3 desktop:hidden"
        >
          <button
            type="button"
            class="flex h-12 items-center gap-2.5 rounded-md pr-2.5 pl-1 hover:bg-surface-sunken"
            [attr.aria-label]="'Izaberi prostor: ' + provider().name"
            (click)="pickerOpen.set(true)"
          >
            <app-photo
              [photo]="provider().photos[0] ?? noPhoto"
              [showLabel]="false"
              [showIcon]="false"
              class="size-9 shrink-0 rounded-[10px]"
            />
            <strong class="text-body-lg">{{ provider().name || 'Novi prostor' }}</strong>
            <app-icon name="chevron-down" [size]="20" />
          </button>
          <a
            [routerLink]="['/prostor', provider().slug]"
            class="flex size-12 items-center justify-center text-text"
            aria-label="Kako vas vide roditelji"
            title="Kako vas vide roditelji"
          >
            <app-icon name="eye" [size]="24" />
          </a>
        </header>

        <main id="main" class="flex-1 pb-24 desktop:pb-0">
          <router-outlet />
        </main>

        <app-bottom-nav
          [items]="bottomItems()"
          class="fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] desktop:hidden"
        />
      </div>
    </div>

    <app-sheet [(open)]="pickerOpen" heading="Izaberite prostor" variant="bottom">
      <ul class="flex flex-col">
        @for (p of providers(); track p.id) {
          <li>
            <button
              type="button"
              class="flex min-h-16 w-full items-center gap-3 border-b border-surface-sunken py-2 text-left"
              (click)="pick(p.id)"
            >
              <app-photo
                [photo]="p.photos[0] ?? noPhoto"
                [showLabel]="false"
                [showIcon]="false"
                class="size-11 shrink-0 rounded-[10px]"
              />
              <span class="flex flex-1 flex-col">
                <strong>{{ p.name || 'Novi prostor' }}</strong>
                <span class="text-caption text-text-muted">{{ statusLine(p.id) }}</span>
              </span>
              @if (p.id === provider().id) {
                <app-icon name="check" [size]="20" class="text-primary-600" />
              }
            </button>
          </li>
        }
      </ul>
      <a
        routerLink="/panel/novi-prostor"
        class="mt-3 flex min-h-12 items-center gap-2 font-semibold"
        (click)="pickerOpen.set(false)"
      >
        <app-icon name="plus" [size]="20" />Dodaj još jedan prostor ili uslugu
      </a>
    </app-sheet>
  `,
})
export class PanelShell {
  private readonly session = inject(SessionService);
  private readonly store = inject(DemoStore);

  protected readonly pickerOpen = signal(false);
  protected readonly provider = this.session.activeProvider;
  protected readonly noPhoto: PhotoData = { label: '', tone: 'sunken' };
  /** A new venue counts only once its first step is saved. */
  protected readonly providers = computed(() =>
    this.session.ownerProviders().filter((p) => !p.unsaved),
  );

  protected readonly providerCountLabel = computed(() => {
    if (this.provider().unsaved) return 'Nije sačuvan';
    const n = this.providers().length;
    return n > 1
      ? pluralSr(n, { one: 'prostor', few: 'prostora', other: 'prostora' })
      : CATEGORY_META[this.provider().category].label;
  });

  private readonly waiting = computed(
    () => this.session.newInquiryCount()[this.provider().id] ?? 0,
  );

  private readonly suggestionsNote = computed(() => {
    const sub = this.store.subscriptions().find((s) => s.ownerId === this.session.owner().id);
    return getsSuggestions(sub?.plan) ? '2 nova' : undefined;
  });

  private readonly subscriptionNote = computed(() => {
    const sub = this.store.subscriptions().find((s) => s.ownerId === this.session.owner().id);
    if (!sub) return undefined;
    const days = daysBetween(todayIso(), sub.until);
    return days <= 7 ? `za ${days} ${days === 1 ? 'dan' : 'dana'}` : undefined;
  });

  protected readonly sideItems = computed<NavItem[]>(() => [
    { label: 'Početna', icon: 'house', link: '/panel', exact: true },
    { label: 'Upiti', icon: 'inbox', link: '/panel/upiti', badge: this.waiting() },
    { label: 'Kalendar', icon: 'calendar-days', link: '/panel/kalendar' },
    { label: 'Profil', icon: 'user', link: '/panel/profil' },
    { label: 'Statistika', icon: 'chart-column', link: '/panel/statistika', secondary: true },
    { label: 'Kalendar za sajt', icon: 'code', link: '/panel/kalendar-za-sajt', secondary: true },
    {
      label: 'Predlozi',
      icon: 'lightbulb',
      link: '/panel/predlozi',
      secondary: true,
      note: this.suggestionsNote(),
    },
    {
      label: 'Pretplata',
      icon: 'credit-card',
      link: '/panel/pretplata',
      secondary: true,
      note: this.subscriptionNote(),
      noteTone: 'warning',
    },
    { label: 'Podešavanja', icon: 'settings', link: '/panel/podesavanja', secondary: true },
    { label: 'Pomoć', icon: 'circle-question-mark', link: '/panel/pomoc', secondary: true },
  ]);

  protected readonly bottomItems = computed<NavItem[]>(() => [
    { label: 'Početna', icon: 'house', link: '/panel', exact: true },
    { label: 'Upiti', icon: 'inbox', link: '/panel/upiti', badge: this.waiting() },
    { label: 'Kalendar', icon: 'calendar-days', link: '/panel/kalendar' },
    { label: 'Profil', icon: 'user', link: '/panel/profil' },
    { label: 'Više', icon: 'menu', link: '/panel/vise' },
  ]);

  protected statusLine(providerId: string): string {
    const list = this.store.inquiries().filter((q) => q.providerId === providerId);
    const fresh = list.filter((q) => q.status === 'New' || q.status === 'Seen').length;
    const deposits = list.filter((q) => q.status === 'AwaitingDeposit').length;
    const parts: string[] = [];
    if (fresh)
      parts.push(pluralSr(fresh, { one: 'novi upit', few: 'nova upita', other: 'novih upita' }));
    if (deposits) parts.push(pluralSr(deposits, { one: 'kapara', few: 'kapare', other: 'kapara' }));
    return parts.length ? parts.join(' · ') : 'Sve je sređeno';
  }

  protected pick(providerId: string) {
    this.session.setActiveProvider(providerId);
    this.pickerOpen.set(false);
  }
}
