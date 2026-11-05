import { Component, computed, input } from '@angular/core';
import { InvitationTheme } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { formatDayLong } from '../../../shared/util/dates';
import { formatTimeRange } from '../../../shared/util/format';

interface ThemeLook {
  card: string;
  accent: string;
  line: string;
}

const LOOK: Record<InvitationTheme, ThemeLook> = {
  balloons: {
    card: 'bg-[#FFF0E6] text-ink',
    accent: 'text-accent-700',
    line: 'border-[#B54A1455]',
  },
  space: { card: 'bg-[#231A4D] text-white', accent: 'text-[#FFC857]', line: 'border-[#FFC85755]' },
  jungle: { card: 'bg-success-bg text-ink', accent: 'text-success-fg', line: 'border-[#1E7A4655]' },
  confetti: { card: 'bg-page text-ink', accent: 'text-primary-600', line: 'border-[#5B3CC455]' },
};

/** The invitation as guests see it, in one of four looks. */
@Component({
  selector: 'app-invitation-card',
  imports: [Icon],
  template: `
    <article
      aria-label="Pozivnica"
      class="overflow-hidden rounded-[22px] shadow-[0_8px_28px_rgb(31_27_24/0.14)]"
      [class]="look().card"
    >
      <svg viewBox="0 0 358 112" class="block h-[112px] w-full" aria-hidden="true">
        @switch (theme()) {
          @case ('balloons') {
            <path d="M70 70 Q66 92 74 112" stroke="#B54A14" stroke-width="1.5" fill="none" />
            <path d="M178 58 Q184 86 176 112" stroke="#5B3CC4" stroke-width="1.5" fill="none" />
            <path d="M288 74 Q282 96 290 112" stroke="#1E7A46" stroke-width="1.5" fill="none" />
            <ellipse cx="70" cy="44" rx="26" ry="31" fill="#FF8A4C" />
            <ellipse cx="178" cy="32" rx="28" ry="33" fill="#8467E2" />
            <ellipse cx="288" cy="48" rx="25" ry="29" fill="#4FB37A" />
            <ellipse cx="62" cy="34" rx="6" ry="9" fill="#fff" opacity=".45" />
            <ellipse cx="170" cy="22" rx="6" ry="9" fill="#fff" opacity=".45" />
            <ellipse cx="280" cy="38" rx="6" ry="9" fill="#fff" opacity=".45" />
          }
          @case ('space') {
            @for (s of stars; track $index) {
              <circle [attr.cx]="s[0]" [attr.cy]="s[1]" [attr.r]="s[2]" fill="#FFF6D8" />
            }
            <circle cx="270" cy="56" r="30" fill="#8467E2" />
            <ellipse
              cx="270"
              cy="58"
              rx="50"
              ry="11"
              fill="none"
              stroke="#FFC857"
              stroke-width="4"
              transform="rotate(-14 270 58)"
            />
            <circle cx="70" cy="70" r="14" fill="#FF8A4C" />
          }
          @case ('jungle') {
            @for (l of leaves; track $index) {
              <ellipse
                [attr.cx]="l[0]"
                [attr.cy]="l[1]"
                rx="34"
                ry="12"
                [attr.fill]="l[3]"
                [attr.transform]="'rotate(' + l[2] + ' ' + l[0] + ' ' + l[1] + ')'"
              />
            }
          }
          @default {
            @for (c of confetti; track $index) {
              <rect
                [attr.x]="c[0]"
                [attr.y]="c[1]"
                width="10"
                height="5"
                rx="2"
                [attr.fill]="c[3]"
                [attr.transform]="'rotate(' + c[2] + ' ' + c[0] + ' ' + c[1] + ')'"
              />
            }
          }
        }
      </svg>
      <div class="flex flex-col gap-2.5 px-[22px] pt-2 pb-[22px]">
        <span class="text-sm font-bold tracking-[.06em] uppercase" [class]="look().accent"
          >Pozivnica za rođendan</span
        >
        <h2 class="font-heading text-[38px] leading-[42px] font-extrabold">
          {{ childName() || 'Slavljenik' }} puni {{ age() }}!
        </h2>
        @if (message()) {
          <p class="text-[17px] leading-[26px]">{{ message() }}</p>
        }
        <div class="flex flex-col gap-2 border-t-2 border-dashed pt-3" [class]="look().line">
          <span class="flex items-center gap-2.5 font-bold"
            ><app-icon name="calendar-days" [size]="20" [class]="look().accent" />{{ day() }}</span
          >
          <span class="flex items-center gap-2.5 font-bold"
            ><app-icon name="clock" [size]="20" [class]="look().accent" />{{ time() }}</span
          >
          <span class="flex items-start gap-2.5 leading-[22px]"
            ><app-icon name="map-pin" [size]="20" class="mt-0.5" [class]="look().accent" /><span
              ><strong>{{ venue() }}</strong
              ><br />{{ address() }}</span
            ></span
          >
        </div>
      </div>
    </article>
  `,
  host: { class: 'block' },
})
export class InvitationCard {
  readonly theme = input<InvitationTheme>('balloons');
  readonly childName = input('');
  readonly age = input(6);
  readonly message = input('');
  readonly date = input.required<string>();
  readonly start = input.required<string>();
  readonly end = input.required<string>();
  readonly venue = input.required<string>();
  readonly address = input.required<string>();

  protected readonly look = computed(() => LOOK[this.theme()]);
  protected readonly day = computed(() => formatDayLong(this.date()));
  protected readonly time = computed(() => formatTimeRange(this.start(), this.end()));

  protected readonly stars = [
    [24, 20, 1.6],
    [60, 44, 1.2],
    [110, 18, 2],
    [140, 70, 1.4],
    [190, 30, 1.8],
    [214, 88, 1.2],
    [330, 20, 1.6],
    [338, 92, 1.2],
    [96, 96, 1.6],
  ];
  protected readonly leaves = [
    [30, 20, 30, '#1E7A46'],
    [80, 8, -20, '#4FB37A'],
    [150, 24, 40, '#2E9A5B'],
    [214, 6, -30, '#1E7A46'],
    [280, 22, 20, '#4FB37A'],
    [334, 10, -40, '#2E9A5B'],
    [120, 60, -10, '#A8D8BC'],
    [250, 62, 25, '#A8D8BC'],
  ];
  protected readonly confetti = [
    [20, 24, 20, '#FF8A4C'],
    [64, 60, -30, '#8467E2'],
    [100, 18, 50, '#FFC857'],
    [140, 80, 10, '#4FB37A'],
    [180, 34, -40, '#FF8A4C'],
    [220, 70, 30, '#5B3CC4'],
    [262, 22, -15, '#4FB37A'],
    [300, 64, 45, '#FFC857'],
    [336, 30, -25, '#8467E2'],
    [44, 92, 15, '#5B3CC4'],
    [250, 96, -50, '#FF8A4C'],
  ];
}
