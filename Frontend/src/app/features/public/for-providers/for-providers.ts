import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { Icon } from '../../../shared/ui/icon/icon';

/** /za-ponudjace — venues from anywhere in Serbia sign up; their profile goes live when the city opens. */
@Component({
  selector: 'app-for-providers',
  imports: [RouterLink, Icon],
  template: `
    <div
      class="mx-auto grid w-full max-w-[1120px] gap-10 px-4 pt-8 pb-24 tablet:px-8 desktop:grid-cols-[minmax(0,1fr)_440px] desktop:gap-16 desktop:pt-16"
    >
      <section class="flex flex-col gap-5">
        <span
          class="inline-flex items-center gap-1.5 self-start rounded-full bg-primary-50 px-3 py-1 text-sm font-bold text-primary-800"
          ><app-icon name="map-pin" [size]="16" />Za rođendaonice iz cele Srbije</span
        >
        <h1 class="text-[34px] leading-[42px] desktop:text-[48px] desktop:leading-[56px]">
          Dodajte svoju rođendaonicu
        </h1>
        <p class="text-body-lg text-ink-soft">
          Roditelji vide vaše slobodne termine i šalju upit — vi samo prihvatite. Osnovni profil je
          besplatan.
        </p>
        <div class="flex gap-3 rounded-lg border-[1.5px] border-info-border bg-info-bg p-4">
          <app-icon name="info" [size]="22" class="mt-0.5 shrink-0 text-info-fg" />
          <p>
            Gradove otvaramo jedan po jedan. Prijavite se već sada: vaš profil postaje vidljiv
            roditeljima čim otvorimo vaš grad. Trenutno otvoreno: <strong>{{ openNames() }}</strong
            >.
          </p>
        </div>
        <div class="flex flex-col gap-3 tablet:flex-row tablet:items-center">
          <a
            routerLink="/registracija"
            class="flex h-14 items-center justify-center rounded-[14px] bg-primary-600 px-6 text-button font-bold text-white no-underline hover:bg-primary-700 hover:text-white"
            >Prijavite rođendaonicu</a
          >
          <span class="text-center text-text-secondary tablet:text-left"
            >Već imate nalog? <a routerLink="/prijava" class="font-semibold">Prijava</a></span
          >
        </div>
      </section>
      <section class="flex flex-col gap-4">
        <h2 class="text-h2">Kako izgleda</h2>
        <ol class="flex flex-col gap-3">
          @for (s of steps; track s.title; let i = $index) {
            <li class="flex gap-4 rounded-lg border border-border bg-surface p-4">
              <span
                class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-600 font-heading text-lg font-extrabold text-white"
                >{{ i + 1 }}</span
              >
              <span class="flex flex-col gap-0.5"
                ><strong class="text-lg">{{ s.title }}</strong
                ><span class="text-text-secondary">{{ s.text }}</span></span
              >
            </li>
          }
        </ol>
        <p class="text-text-secondary">
          Ketering i poslastičarnice dodajemo uskoro.
          <a href="mailto:info@slavljenik.rs" class="font-semibold">Pišite nam</a> ako želite da vam
          javimo.
        </p>
      </section>
    </div>
  `,
})
export class ForProviders {
  private readonly store = inject(DemoStore);
  protected readonly openNames = computed(() =>
    this.store
      .cities()
      .filter((c) => c.open)
      .map((c) => c.name)
      .join(', '),
  );
  protected readonly steps = [
    { title: 'Popunite profil', text: 'Slike, paketi, cene i pravila — sve se čuva samo od sebe.' },
    { title: 'Podesite kalendar', text: 'Izaberete gotov raspored i označite šta je već zauzeto.' },
    {
      title: 'Primajte upite',
      text: 'Roditelji šalju upit za slobodan termin, vi prihvatate jednim dodirom.',
    },
  ];
}
