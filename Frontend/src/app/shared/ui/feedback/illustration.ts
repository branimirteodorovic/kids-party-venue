import { Component, input } from '@angular/core';

export type IllustrationName = 'empty-calendar' | 'success' | 'link' | 'lock';

/** The design's small drawings: an empty calendar with balloons, a big green check. */
@Component({
  selector: 'app-illustration',
  template: `
    @switch (name()) {
      @case ('empty-calendar') {
        <svg width="132" height="104" viewBox="0 0 132 104" aria-hidden="true">
          <rect
            x="22"
            y="28"
            width="88"
            height="68"
            rx="14"
            fill="#FFFFFF"
            stroke="#CFC6BB"
            stroke-width="2"
          />
          <path d="M22 46h88" stroke="#CFC6BB" stroke-width="2" />
          <path d="M44 20v14M88 20v14" stroke="#A79D92" stroke-width="3" stroke-linecap="round" />
          <circle cx="50" cy="64" r="5" fill="#E4DDD4" />
          <circle cx="66" cy="64" r="5" fill="#E4DDD4" />
          <circle cx="82" cy="64" r="5" fill="#E4DDD4" />
          <circle cx="50" cy="80" r="5" fill="#E4DDD4" />
          <ellipse cx="108" cy="22" rx="11" ry="13" fill="#FF8A4C" />
          <path
            d="M108 35c-3 5 4 8 0 14"
            stroke="#A79D92"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
          />
          <ellipse cx="18" cy="30" rx="8" ry="10" fill="#A996EE" />
          <path
            d="M18 40c3 4-3 6 0 10"
            stroke="#A79D92"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('success') {
        <svg width="120" height="96" viewBox="0 0 120 96" aria-hidden="true">
          <circle cx="60" cy="54" r="30" fill="#1E7A46" />
          <path
            d="M46 54l10 10 18-20"
            stroke="#FFFFFF"
            stroke-width="6"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <ellipse cx="20" cy="26" rx="10" ry="12" fill="#FF8A4C" />
          <path
            d="M20 38c-3 5 3 8 0 13"
            stroke="#A996EE"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
          />
          <ellipse cx="100" cy="20" rx="9" ry="11" fill="#A996EE" />
          <path
            d="M100 31c3 5-3 8 0 13"
            stroke="#FFB98A"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
          />
          <circle cx="38" cy="12" r="3" fill="#FFB98A" />
          <circle cx="84" cy="86" r="3" fill="#8467E2" />
          <rect
            x="92"
            y="60"
            width="6"
            height="6"
            rx="1"
            fill="#FF8A4C"
            transform="rotate(20 95 63)"
          />
        </svg>
      }
      @case ('link') {
        <svg width="120" height="96" viewBox="0 0 120 96" aria-hidden="true">
          <circle cx="60" cy="50" r="34" fill="#F3F0FD" />
          <path d="M52 58l16-16" stroke="#5B3CC4" stroke-width="5" stroke-linecap="round" />
          <path
            d="M56 40l6-6a10 10 0 0 1 14 14l-6 6M64 60l-6 6a10 10 0 0 1-14-14l6-6"
            stroke="#5B3CC4"
            stroke-width="5"
            fill="none"
            stroke-linecap="round"
          />
          <ellipse cx="100" cy="20" rx="9" ry="11" fill="#FF8A4C" />
          <path
            d="M100 31c3 5-3 8 0 13"
            stroke="#A996EE"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
          />
        </svg>
      }
      @case ('lock') {
        <svg width="120" height="96" viewBox="0 0 120 96" aria-hidden="true">
          <circle cx="60" cy="50" r="34" fill="#F2EDE6" />
          <rect x="42" y="44" width="36" height="28" rx="6" fill="#A79D92" />
          <path d="M48 44v-6a12 12 0 0 1 24 0v6" stroke="#A79D92" stroke-width="5" fill="none" />
          <circle cx="60" cy="58" r="4" fill="#FFFFFF" />
        </svg>
      }
    }
  `,
  host: { class: 'inline-flex' },
})
export class Illustration {
  readonly name = input.required<IllustrationName>();
}
