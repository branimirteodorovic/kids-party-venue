import { booleanAttribute, Component, input } from '@angular/core';

/** The balloon mark. `inverse` is the white square for dark surfaces. */
@Component({
  selector: 'app-logo-mark',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 64 64" aria-hidden="true">
      @if (inverse()) {
        <rect width="64" height="64" rx="18" fill="#FFFFFF" />
        <ellipse cx="32" cy="27" rx="13" ry="15" fill="#5B3CC4" />
        <path d="M29 41.5h6l-3 4z" fill="#5B3CC4" />
      } @else {
        <rect width="64" height="64" rx="18" fill="#5B3CC4" />
        <ellipse cx="32" cy="27" rx="13" ry="15" fill="#FF8A4C" />
        <ellipse cx="27" cy="21" rx="3" ry="5" fill="#FFFFFF" opacity="0.55" />
        <path d="M29 41.5h6l-3 4z" fill="#FF8A4C" />
        <path
          d="M32 45.5c-3 3 3 5 0 9"
          stroke="#FFFFFF"
          stroke-width="2.5"
          fill="none"
          stroke-linecap="round"
        />
      }
    </svg>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class LogoMark {
  readonly size = input(32);
  readonly inverse = input(false, { transform: booleanAttribute });
}

/** Mark + "Slavljenik.rs". */
@Component({
  selector: 'app-logo',
  imports: [LogoMark],
  template: `
    <app-logo-mark [size]="size()" [inverse]="inverse()" />
    <span
      class="font-heading font-extrabold tracking-tight"
      [class.text-white]="inverse()"
      [style.font-size.px]="textSize()"
      >Slavljenik.rs</span
    >
  `,
  host: { class: 'inline-flex items-center gap-2.5 text-text' },
})
export class Logo {
  readonly size = input(40);
  readonly textSize = input(24);
  readonly inverse = input(false, { transform: booleanAttribute });
}
