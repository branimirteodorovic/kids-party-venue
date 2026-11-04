import { Component, input } from '@angular/core';

/** The three small drawings of "Kako radi". */
@Component({
  selector: 'app-how-it-works-art',
  template: `
    <svg viewBox="0 0 72 72" class="size-[72px] desktop:size-24" aria-hidden="true">
      @switch (step()) {
        @case (0) {
          <circle cx="36" cy="36" r="36" fill="#F3F0FD" />
          <rect
            x="16"
            y="20"
            width="40"
            height="34"
            rx="7"
            fill="#FFFFFF"
            stroke="#A996EE"
            stroke-width="2"
          />
          <path d="M16 30h40" stroke="#A996EE" stroke-width="2" />
          <path d="M26 15v8M46 15v8" stroke="#6A4AD6" stroke-width="3" stroke-linecap="round" />
          <circle cx="43" cy="42" r="6" fill="#5B3CC4" />
          <circle cx="26" cy="38" r="2" fill="#CDC1F6" />
          <circle cx="34" cy="38" r="2" fill="#CDC1F6" />
          <circle cx="26" cy="46" r="2" fill="#CDC1F6" />
        }
        @case (1) {
          <circle cx="36" cy="36" r="36" fill="#FFF4EC" />
          <rect
            x="13"
            y="22"
            width="30"
            height="13"
            rx="5"
            fill="#FFFFFF"
            stroke="#8F8578"
            stroke-width="1.5"
          />
          <rect x="13" y="39" width="30" height="13" rx="5" fill="#5B3CC4" />
          <path d="M47 30h11l3 4-3 4H47z" fill="#FF8A4C" />
          <circle cx="50" cy="34" r="1.5" fill="#FFFFFF" />
          <path
            d="M19 45.5l3 3 5-5"
            stroke="#FFFFFF"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        }
        @default {
          <circle cx="36" cy="36" r="36" fill="#E6F4EC" />
          <rect
            x="14"
            y="22"
            width="38"
            height="28"
            rx="6"
            fill="#FFFFFF"
            stroke="#1E7A46"
            stroke-width="2"
          />
          <path
            d="M14 26l19 13 19-13"
            stroke="#1E7A46"
            stroke-width="2"
            fill="none"
            stroke-linejoin="round"
          />
          <circle cx="52" cy="48" r="9" fill="#1E7A46" />
          <path
            d="M48 48l3 3 5-6"
            stroke="#FFFFFF"
            stroke-width="2.5"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        }
      }
    </svg>
  `,
  host: { class: 'inline-flex' },
})
export class HowItWorksArt {
  readonly step = input.required<number>();
}
