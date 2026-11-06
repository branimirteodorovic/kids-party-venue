import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../shared/ui/icon/icon';

export interface NavItem {
  label: string;
  icon: string;
  link: string;
  /** Red count on the icon, e.g. inquiries waiting for an answer. */
  badge?: number;
  /** Blue for things to look at, red (the default) for things that are late. */
  badgeTone?: 'danger' | 'info';
  /** Small text on the right in the sidebar, e.g. "2 nova". */
  note?: string;
  noteTone?: 'primary' | 'warning';
  exact?: boolean;
  /** Sidebar: show after the divider, in the quieter style. */
  secondary?: boolean;
}

/** Phone and tablet: exactly 4–5 items at the bottom, always icon + label. */
@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive, Icon],
  template: `
    <nav
      [attr.aria-label]="label()"
      class="grid h-20 bg-surface px-0.5 pt-1.5 pb-3 shadow-sticky tablet:px-20"
      [style.grid-template-columns]="'repeat(' + items().length + ', minmax(0, 1fr))'"
    >
      @for (item of items(); track item.link) {
        <a
          [routerLink]="item.link"
          routerLinkActive
          #rla="routerLinkActive"
          [routerLinkActiveOptions]="{ exact: !!item.exact }"
          [attr.aria-current]="rla.isActive ? 'page' : null"
          class="flex flex-col items-center justify-center gap-[3px] text-[13px] no-underline"
          [class]="
            rla.isActive
              ? 'font-bold text-primary-800 hover:text-primary-800'
              : 'font-semibold text-text-secondary hover:text-text'
          "
        >
          <span
            class="relative flex h-[30px] w-14 items-center justify-center rounded-full"
            [class.bg-primary-100]="rla.isActive"
          >
            <app-icon [name]="item.icon" [size]="22" />
            @if (item.badge) {
              <span
                class="absolute -top-1 right-1.5 h-5 min-w-5 rounded-full bg-danger-fg px-[5px] text-center text-xs leading-5 font-bold text-white"
                [attr.aria-label]="item.badge + ' novih'"
                >{{ item.badge }}</span
              >
            }
          </span>
          {{ item.label }}
        </a>
      }
    </nav>
  `,
})
export class BottomNav {
  readonly items = input.required<NavItem[]>();
  readonly label = input('Panel');
}

/** Desktop sidebar links. */
@Component({
  selector: 'app-side-nav-links',
  imports: [RouterLink, RouterLinkActive, Icon],
  template: `
    @for (item of items(); track item.link) {
      @if (item.secondary && !items()[$index - 1]?.secondary) {
        <span class="mx-2 my-2.5 h-px bg-border"></span>
      }
      <a
        [routerLink]="item.link"
        routerLinkActive
        #rla="routerLinkActive"
        [routerLinkActiveOptions]="{ exact: !!item.exact }"
        [attr.aria-current]="rla.isActive ? 'page' : null"
        class="flex items-center gap-3 rounded-md px-3 no-underline"
        [class]="
          (item.secondary ? 'min-h-11 ' : 'min-h-12 ') +
          (rla.isActive
            ? 'bg-primary-100 font-bold text-primary-800 hover:text-primary-800'
            : item.secondary
              ? 'font-semibold text-text-secondary hover:bg-surface-sunken hover:text-text'
              : 'font-semibold text-ink-soft hover:bg-surface-sunken hover:text-text')
        "
      >
        <app-icon [name]="item.icon" [size]="20" />
        <span class="flex-1">{{ item.label }}</span>
        @if (item.badge) {
          <span
            class="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-caption text-white"
            [class]="item.badgeTone === 'info' ? 'bg-info-fg' : 'bg-danger-fg'"
            >{{ item.badge }}</span
          >
        } @else if (item.note) {
          <span
            class="text-[13px] font-bold"
            [class]="item.noteTone === 'warning' ? 'text-warning-fg' : 'text-primary-700'"
            >{{ item.note }}</span
          >
        }
      </a>
    }
  `,
  host: { class: 'flex flex-col gap-1' },
})
export class SideNavLinks {
  readonly items = input.required<NavItem[]>();
}
