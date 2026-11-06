import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Logo, LogoMark } from '../shared/ui/logo/logo';
import { Icon } from '../shared/ui/icon/icon';
import { SessionService } from '../core/session';
import { Sheet } from '../shared/ui/feedback/sheet';
import { DemoStore } from '../demo/demo-store';
import { PlanPill } from '../features/public/plan/plan-pill';

/** Header, page and footer of the public site. */
@Component({
  selector: 'app-public-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo, LogoMark, Icon, Sheet, PlanPill],
  template: `
    <header class="border-b border-surface-sunken bg-surface">
      <div
        class="mx-auto flex h-[60px] max-w-[1200px] items-center justify-between gap-1 pr-1 pl-4 tablet:h-[72px] tablet:gap-4 tablet:px-6 desktop:px-8"
      >
        <a routerLink="/" class="no-underline hover:text-text" aria-label="Slavljenik.rs, početna">
          <span class="desktop:hidden"><app-logo [size]="32" [textSize]="20" /></span>
          <span class="hidden desktop:inline"><app-logo [size]="40" [textSize]="24" /></span>
        </a>
        <nav aria-label="Glavna" class="flex items-center tablet:gap-1">
          @if (favorites() > 0) {
            <a
              routerLink="/sacuvano"
              routerLinkActive="bg-primary-50"
              [class]="navLink + ' hidden desktop:inline-flex'"
            >
              <app-icon name="heart" [size]="20" />Sačuvano ({{ favorites() }})
            </a>
          }
          <a
            routerLink="/moje-proslave"
            routerLinkActive="bg-primary-50"
            [class]="navLink + ' inline-flex px-2.5 tablet:px-3.5'"
            aria-label="Moje proslave"
          >
            <app-icon name="calendar-days" [size]="20" /><span class="max-[359px]:hidden"
              >Moje proslave</span
            >
          </a>
          @if (accountName(); as name) {
            <a
              routerLink="/nalog"
              routerLinkActive="bg-primary-50"
              [class]="navLink + ' hidden tablet:inline-flex'"
              ><app-icon name="circle-user" [size]="20" />{{ name }}</a
            >
          }
          <a
            routerLink="/za-ponudjace"
            routerLinkActive="bg-primary-50"
            [class]="navLink + ' hidden tablet:inline-flex'"
            >Za ponuđače</a
          >
          <a
            routerLink="/prijava"
            class="ml-2 hidden h-12 items-center rounded-md border-2 border-primary-200 px-5 font-semibold text-primary-700 no-underline hover:bg-primary-50 tablet:inline-flex"
            >Prijava</a
          >
          <button
            type="button"
            class="flex size-11 items-center justify-center rounded-full hover:bg-surface-sunken tablet:hidden"
            aria-label="Meni: Za ponuđače, Prijava"
            (click)="menuOpen.set(true)"
          >
            <app-icon name="menu" [size]="24" />
          </button>
        </nav>
      </div>
    </header>

    <main id="main" class="min-h-[60vh]">
      <router-outlet />
    </main>
    <app-plan-pill />

    <footer class="bg-ink text-surface-sunken">
      <div
        class="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 pt-8 pb-10 tablet:gap-10 tablet:px-6 tablet:pt-14 tablet:pb-12 desktop:px-8"
      >
        <div
          class="flex flex-col gap-3 rounded-lg bg-ink-soft p-5 tablet:flex-row tablet:flex-wrap tablet:items-center tablet:justify-between tablet:gap-x-6 tablet:gap-y-4 tablet:rounded-[20px] tablet:px-8 tablet:py-7"
        >
          <span class="flex flex-col gap-1">
            <strong class="text-body-lg text-white tablet:text-[22px]">Imate rođendaonicu?</strong>
            <span class="hidden text-border-strong tablet:block"
              >Roditelji vam šalju upite za slobodne termine — vi samo prihvatite.</span
            >
          </span>
          <a
            routerLink="/za-ponudjace"
            class="flex h-12 items-center justify-center rounded-md bg-white px-6 font-bold text-primary-800 no-underline hover:text-primary-900 tablet:h-14 tablet:text-body-lg"
            >Dodajte svoju rođendaonicu</a
          >
        </div>
        <div class="grid gap-8 tablet:grid-cols-4">
          <div class="hidden flex-col gap-3 tablet:flex">
            <span class="flex items-center gap-2.5">
              <app-logo-mark [size]="32" inverse />
              <span class="font-heading text-xl font-extrabold text-white">Slavljenik.rs</span>
            </span>
            <span class="text-border-strong">Slobodne rođendaonice za vaš datum.</span>
          </div>
          @for (group of footerLinks; track group.title) {
            <nav [attr.aria-label]="group.title" class="flex flex-col">
              <strong class="mb-1 hidden text-white tablet:block">{{ group.title }}</strong>
              @for (link of group.links; track link.label) {
                <a
                  [routerLink]="link.to"
                  class="flex min-h-12 items-center font-semibold text-surface-sunken no-underline hover:text-white tablet:min-h-11 tablet:font-normal"
                  >{{ link.label }}</a
                >
              }
            </nav>
          }
        </div>
        <div
          class="flex flex-wrap items-center justify-between gap-4 border-t border-ink-soft pt-4 text-caption text-text-disabled"
        >
          <span class="flex items-center gap-1.5">
            <app-icon name="map-pin" [size]="16" />Trenutno smo u:
            @for (city of openCities(); track city.id; let last = $last) {
              <a
                [routerLink]="['/rodjendaonice', city.slug]"
                class="text-inherit underline underline-offset-[3px] hover:text-white"
                >{{ city.name }}</a
              >{{ last ? '' : ',' }}
            }
          </span>
          <span>© 2026. Slavljenik.rs</span>
        </div>
      </div>
    </footer>

    <app-sheet [(open)]="menuOpen" heading="Meni" variant="sheet">
      <nav aria-label="Meni" class="flex flex-col pb-2">
        <a routerLink="/" [class]="menuLink"
          ><app-icon name="party-popper" [size]="22" />Rođendaonice</a
        >
        <a routerLink="/sacuvano" [class]="menuLink"
          ><app-icon name="heart" [size]="22" />Sačuvano ({{ favorites() }})</a
        >
        <a routerLink="/moje-proslave" [class]="menuLink"
          ><app-icon name="calendar-days" [size]="22" />Moje proslave</a
        >
        <a routerLink="/nalog" [class]="menuLink"
          ><app-icon name="circle-user" [size]="22" />{{ accountName() ?? 'Moj nalog' }}</a
        >
        <a routerLink="/za-ponudjace" [class]="menuLink"
          ><app-icon name="store" [size]="22" />Za ponuđače</a
        >
        <a routerLink="/prijava" [class]="menuLink"
          ><app-icon name="log-out" [size]="22" class="rotate-180" />Prijava za ponuđače</a
        >
      </nav>
    </app-sheet>
  `,
  host: { class: 'flex min-h-dvh flex-col' },
})
export class PublicShell {
  private readonly session = inject(SessionService);
  private readonly store = inject(DemoStore);

  protected readonly menuOpen = signal(false);
  protected readonly accountName = computed(() => this.store.account()?.name);

  constructor() {
    const sub = inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.menuOpen.set(false);
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }
  protected readonly favorites = computed(() => this.session.favorites().length);
  protected readonly openCities = computed(() => this.store.cities().filter((c) => c.open));

  protected readonly navLink =
    'h-12 items-center gap-2 rounded-md px-3.5 font-semibold whitespace-nowrap text-text no-underline hover:bg-surface-sunken hover:text-text';
  protected readonly menuLink =
    'flex min-h-14 items-center gap-3 border-b border-surface-sunken text-body-lg font-semibold text-text no-underline hover:text-primary-700';

  protected readonly footerLinks = [
    {
      title: 'Za roditelje',
      links: [
        { label: 'Moje proslave', to: '/moje-proslave' },
        { label: 'Saveti za proslave', to: '/saveti' },
      ],
    },
    {
      title: 'Za ponuđače',
      links: [
        { label: 'Dodajte svoju rođendaonicu', to: '/za-ponudjace' },
        { label: 'Prijava', to: '/prijava' },
      ],
    },
    {
      title: 'Pravno',
      links: [
        { label: 'Uslovi korišćenja', to: '/uslovi' },
        { label: 'Privatnost', to: '/privatnost' },
      ],
    },
  ];
}
