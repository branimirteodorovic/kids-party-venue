import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { CityCard } from './city-card';

/** "Slavljenik.rs još ne radi u ovom gradu." with the open cities and a hint for providers. */
@Component({
  selector: 'app-city-not-open',
  imports: [RouterLink, CityCard],
  template: `
    <div
      class="mx-auto flex max-w-[640px] flex-col items-center gap-[18px] px-5 pt-10 pb-12 text-center tablet:px-8"
    >
      <span class="font-mono text-[13px] text-text-muted"
        >slavljenik.rs/rodjendaonice/{{ slug() }}</span
      >
      <svg viewBox="0 0 200 150" width="180" height="135" aria-hidden="true">
        <path
          d="M20 120 L70 100 L130 120 L180 100 L180 140 L130 150 L70 130 L20 150z"
          fill="#F2EDE6"
        />
        <path d="M70 100v30M130 120v30" stroke="#E4DDD4" stroke-width="2" />
        <ellipse cx="100" cy="46" rx="26" ry="31" fill="#FF8A4C" />
        <ellipse cx="91" cy="35" rx="5" ry="9" fill="#FFFFFF" opacity=".5" />
        <path d="M96 77h8l-4 6z" fill="#FF8A4C" />
        <path d="M100 83c-6 8 6 14 0 24" stroke="#8F8578" stroke-width="2.5" fill="none" />
        <g transform="translate(150 70)">
          <path d="M0 26s-11-9-11-17a11 11 0 0 1 22 0C11 17 0 26 0 26z" fill="#5B3CC4" />
          <circle cx="0" cy="9" r="4" fill="#FFFFFF" />
        </g>
      </svg>
      <h1 class="text-[28px] leading-[1.2] desktop:text-4xl">
        Slavljenik.rs još ne radi {{ city() ? city()!.locative : 'u ovom gradu' }}.
      </h1>
      <p class="text-[17px] text-ink-soft">
        Gradove otvaramo jedan po jedan, kad se u njima prijavi dovoljno rođendaonica.
      </p>
      <div class="flex w-full flex-col gap-2 text-left">
        <span class="font-bold">Trenutno smo u:</span>
        @for (c of openCities(); track c.id) {
          <app-city-card [city]="c" />
        }
      </div>
      <div class="w-full rounded-[14px] bg-primary-50 px-4 py-3.5 text-left leading-[23px]">
        Imate rođendaonicu u ovom gradu? Prijavite je već sada — postaje vidljiva roditeljima čim
        otvorimo grad.
        <a routerLink="/za-ponudjace" class="font-bold">Za ponuđače</a>
      </div>
      <a routerLink="/" class="inline-flex min-h-11 items-center font-bold">Nazad na početnu</a>
    </div>
  `,
})
export class CityNotOpen {
  readonly slug = input.required<string>();
  private readonly store = inject(DemoStore);
  protected readonly city = computed(() => this.store.cities().find((c) => c.slug === this.slug()));
  protected readonly openCities = computed(() => this.store.cities().filter((c) => c.open));
}
