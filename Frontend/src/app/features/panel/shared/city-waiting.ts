import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../../core/session';
import { City } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { pluralSr } from '../../../shared/util/format';
import { greeting } from './panel-format';

/** The note shown while the owner's city isn't open to parents yet. */
@Component({
  selector: 'app-city-waiting-note',
  imports: [Icon],
  template: `
    <div class="flex gap-3 rounded-lg border-[1.5px] border-info-border bg-info-bg p-4">
      <app-icon name="hourglass" [size]="22" class="mt-0.5 shrink-0 text-info-fg" />
      <p class="text-[17px] leading-[25px]">
        Vaš profil je spreman, ali ga roditelji još ne vide:
        <strong>Slavljenik.rs još nije otvoren {{ city().locative }}.</strong> Javićemo vam e-poštom
        čim otvorimo.
      </p>
    </div>
  `,
})
export class CityWaitingNote {
  readonly city = input.required<City>();
}

/** /panel home while the city isn't open: the profile is ready, inquiries come later. */
@Component({
  selector: 'app-city-waiting',
  imports: [RouterLink, Icon, Badge, CityWaitingNote],
  template: `
    @let p = provider();
    <div
      class="mx-auto flex w-full max-w-[880px] flex-col gap-5 px-4 pt-[18px] pb-32 tablet:px-6 desktop:pt-7 desktop:pb-12"
    >
      <h1 class="text-[26px] leading-8 desktop:text-[32px] desktop:leading-10">
        {{ hello }}, {{ name() }}
      </h1>
      <app-city-waiting-note [city]="city()" />
      <section class="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg">Profil</h2>
          <app-badge tone="info" icon="clock">{{
            p.status === 'published' ? 'Objavljen · čeka otvaranje grada' : 'Na proveri'
          }}</app-badge>
        </div>
        <p class="text-ink-soft">
          @if (p.status === 'published') {
            Prošao je proveru. Čim otvorimo {{ city().name }}, roditelji ga vide u pretrazi — ne
            morate ništa da radite.
          } @else {
            Proveravamo ga. Kad prođe, čeka otvaranje grada — ne morate ništa da radite.
          }
        </p>
        <a
          [routerLink]="['/prostor', p.slug]"
          class="inline-flex min-h-11 items-center gap-2 self-start font-semibold"
          ><app-icon name="eye" [size]="20" />Pogledaj kako će ga videti roditelji</a
        >
      </section>
      <section class="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4">
        <h2 class="mb-1 text-lg">Sve je spremno za otvaranje</h2>
        @for (c of checks(); track c.title) {
          <a
            [routerLink]="c.link"
            class="flex min-h-14 items-center gap-3 rounded-md text-text no-underline hover:text-text"
          >
            <span
              class="flex size-8 shrink-0 items-center justify-center rounded-full"
              [class]="
                c.done
                  ? 'bg-success-fg text-white'
                  : 'border-2 border-border-strong text-text-muted'
              "
              ><app-icon [name]="c.done ? 'check' : 'minus'" [size]="18"
            /></span>
            <span class="flex flex-1 flex-col"
              ><strong>{{ c.title }}</strong
              ><span class="text-caption text-text-secondary">{{ c.note }}</span></span
            >
            <app-icon name="chevron-right" [size]="20" class="text-text-muted" />
          </a>
        }
      </section>
      <section
        class="flex flex-col gap-2 rounded-lg border border-dashed border-border-strong bg-surface-muted p-4"
      >
        <h2 class="text-lg">Upiti</h2>
        <p class="text-text-secondary">
          Upiti stižu kad otvorimo {{ city().name }}. Termine koje dogovorite telefonom već sada
          možete da zauzmete u <a routerLink="/panel/kalendar" class="font-semibold">Kalendaru</a>.
        </p>
      </section>
    </div>
  `,
})
export class CityWaiting {
  readonly city = input.required<City>();

  private readonly session = inject(SessionService);
  protected readonly provider = this.session.activeProvider;
  protected readonly name = computed(() => this.session.owner().name);
  protected readonly hello = greeting();

  protected readonly checks = computed(() => {
    const p = this.provider();
    const weekly = p.schedule.reduce((n, d) => n + d.length, 0);
    return [
      {
        title: `Profil popunjen ${p.profileCompletion}%`,
        note: 'slike, paketi, pravila, kapara',
        done: p.profileCompletion >= 100,
        link: '/panel/profil',
      },
      {
        title: weekly ? 'Kalendar podešen' : 'Kalendar nije podešen',
        note: weekly
          ? `${pluralSr(weekly, { one: 'termin', few: 'termina', other: 'termina' })} nedeljno`
          : 'izaberite gotov raspored',
        done: weekly > 0,
        link: weekly ? '/panel/kalendar' : '/panel/kalendar/podesavanje',
      },
    ];
  });
}
