import { Component, computed, effect, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SessionService } from '../../../core/session';
import { OwnerApi } from '../../../core/api/owner-api';
import { DemoStore } from '../../../demo/demo-store';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { Banner } from '../../../shared/ui/feedback/banner';
import { Progress } from '../../../shared/ui/feedback/progress';
import { formatDin, pluralSr } from '../../../shared/util/format';
import { CATEGORY_META } from '../../../core/models';
import { dueText } from '../shared/panel-format';
import { WIZARD_STEPS } from './profile-wizard';
import { CityWaitingNote } from '../shared/city-waiting';
import { OffersApi } from '../../../core/api/offers-api';
import { MAX_SPECIAL_OFFERS } from '../../../core/domain/offers';
import { cakeAllowed, cakeFee, faqAnswered } from '../../../core/domain/faq';

/** /panel/profil — settings once published; "Na proveri" or "Vraćeno na doradu" while in review. */
@Component({
  selector: 'app-profile-page',
  imports: [RouterLink, Icon, Badge, Banner, Progress, CityWaitingNote],
  template: `
    @let p = provider();
    <div
      class="mx-auto flex w-full max-w-[860px] flex-col gap-5 px-4 pt-5 pb-32 tablet:px-6 desktop:pt-8 desktop:pb-12"
    >
      @switch (p.status) {
        @case ('review') {
          <app-badge tone="info" icon="clock">Na proveri</app-badge>
          <h1 class="text-[28px]">Proveravamo vaš profil</h1>
          <p class="text-text-secondary">
            Obično u roku od 24 sata. Javićemo vam SMS-om čim bude objavljen.
          </p>
          <ol class="flex flex-col rounded-lg border border-border bg-surface p-4">
            <li class="flex gap-3 pb-4">
              <span
                class="flex size-7 items-center justify-center rounded-full bg-success-fg text-white"
                ><app-icon name="check" [size]="16" /></span
              ><span
                ><strong>Poslato</strong><br /><span class="text-caption text-text-muted">{{
                  submitted()
                }}</span></span
              >
            </li>
            <li class="flex gap-3 pb-4">
              <span class="size-7 rounded-full border-[3px] border-warning-icon"></span
              ><span
                ><strong>Provera</strong><br /><span class="text-caption text-text-muted"
                  >proveravamo slike, opis i cene</span
                ></span
              >
            </li>
            <li class="flex gap-3">
              <span class="size-7 rounded-full border-2 border-border-strong"></span
              ><span
                ><strong>Objavljeno</strong><br /><span class="text-caption text-text-muted"
                  >roditelji vas vide u pretrazi</span
                ></span
              >
            </li>
          </ol>
          <app-banner tone="neutral" heading="Dok čekate"
            >Možete podesiti kalendar ili dodati još slika. Izmene ulaze u istu proveru.</app-banner
          >
          <div class="grid gap-2 tablet:grid-cols-2">
            <a
              routerLink="/panel/kalendar/podesavanje"
              class="flex h-14 items-center justify-center rounded-[14px] bg-primary-600 font-bold text-white no-underline hover:text-white"
              >Podesi kalendar</a
            >
            <a
              [routerLink]="['/panel/profil/korak', 8]"
              class="flex h-14 items-center justify-center rounded-[14px] border-2 border-primary-200 font-bold text-primary-700 no-underline"
              >Pogledaj profil</a
            >
          </div>
        }
        @case ('returned') {
          <app-badge tone="warning" icon="pencil">Vraćeno na doradu</app-badge>
          <h1 class="text-[28px]">
            Još {{ issues().length === 1 ? 'jedna sitnica' : issues().length + ' sitnice' }} i
            objavljujemo
          </h1>
          @if (p.reviewComment) {
            <blockquote class="rounded-lg border-l-4 border-warning-icon bg-warning-bg p-4">
              „{{ p.reviewComment }}“<br /><span class="text-caption text-text-muted"
                >Tim Slavljenik.rs</span
              >
            </blockquote>
          }
          <strong>Šta treba popraviti:</strong>
          @for (issue of issues(); track issue) {
            <a
              [routerLink]="['/panel/profil/korak', stepOf(issue)]"
              class="flex min-h-14 items-center justify-between rounded-lg border border-border bg-surface px-4 font-semibold text-text no-underline hover:border-primary-600 hover:text-text"
            >
              {{ issue }}<app-icon name="chevron-right" [size]="20" class="text-text-muted" />
            </a>
          }
          <button
            type="button"
            class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="resubmit()"
          >
            Pošalji ponovo
          </button>
        }
        @default {
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 class="text-[28px] leading-9">Profil</h1>
              <span class="text-text-secondary">{{ p.name }} · {{ category() }}</span>
            </div>
            @if (p.status === 'published' && waitingCity()) {
              <app-badge tone="info" icon="clock">Objavljen · čeka otvaranje grada</app-badge>
            } @else if (p.status === 'paused') {
              <app-badge tone="refunded" icon="eye-off">Sakriven</app-badge>
            } @else {
              <app-badge
                [tone]="p.status === 'published' ? 'success' : 'neutral'"
                [icon]="p.status === 'published' ? 'circle-check' : 'pencil'"
              >
                {{ p.status === 'published' ? 'Objavljeno' : 'U pripremi' }}
              </app-badge>
            }
          </div>
          @if (p.admin?.hidden; as h) {
            <app-banner tone="warning" heading="Profil je sakriven" icon="eye-off"
              >Razlog: {{ h.reason }}. Roditelji ga ne vide u pretrazi. Pišite nam na
              podrska&#64;slavljenik.rs i vraćamo ga čim sve bude u redu.</app-banner
            >
          }
          @if (p.status === 'published' && p.reviewComment) {
            <app-banner tone="warning" heading="Izmene su vraćene na doradu" icon="pencil">
              „{{ p.reviewComment }}“ Roditelji do tada vide prethodnu verziju.
            </app-banner>
            @for (issue of issues(); track issue) {
              <a
                [routerLink]="['/panel/profil/korak', stepOf(issue)]"
                class="flex min-h-14 items-center justify-between rounded-lg border border-border bg-surface px-4 font-semibold text-text no-underline hover:border-primary-600 hover:text-text"
              >
                {{ issue }}<app-icon name="chevron-right" [size]="20" class="text-text-muted" />
              </a>
            }
            <button
              type="button"
              class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
              (click)="resubmit()"
            >
              Pošalji izmene ponovo
            </button>
          }
          @if (p.status === 'published' && waitingCity(); as c) {
            <app-city-waiting-note [city]="c" />
          }
          @if (p.status === 'published') {
            <a
              [routerLink]="['/prostor', p.slug]"
              class="inline-flex min-h-11 items-center gap-2 self-start font-semibold"
              ><app-icon name="eye" [size]="20" />Pogledaj kako vas vide roditelji</a
            >
          }
          <app-progress [value]="p.profileCompletion" label="Profil je popunjen" />
          @if (p.pendingChanges) {
            <app-banner tone="info" heading="Izmene čekaju proveru"
              >Naziv, adresa i slike prolaze kratku proveru. Do tada roditelji vide prethodnu
              verziju.</app-banner
            >
          }
          <ul class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
            @for (s of sections(); track s.title; let first = $first) {
              <li [class.border-t]="!first" [class.border-surface-sunken]="!first">
                <a
                  [routerLink]="s.link ?? ['/panel/profil/korak', s.step]"
                  class="flex min-h-[72px] items-center gap-3 px-4 py-3 text-text no-underline hover:bg-surface-muted hover:text-text"
                >
                  <span class="flex flex-1 flex-col">
                    <strong>{{ s.title }}</strong>
                    <span
                      class="text-caption"
                      [class]="s.missing ? 'font-semibold text-warning-fg' : 'text-text-secondary'"
                      >{{ s.summary }}</span
                    >
                  </span>
                  @if (s.locked) {
                    <app-icon name="lock" [size]="18" class="text-accent-700" />
                  }
                  <span class="font-semibold text-primary-600">Izmeni</span>
                </a>
              </li>
            }
          </ul>
          <span class="flex gap-2 text-caption text-text-secondary"
            ><app-icon name="info" [size]="18" class="mt-0.5" />Izmene naziva, adrese i slika
            prolaze kratku proveru pre objave. Sve ostalo se vidi odmah.</span
          >
          @if (p.status === 'draft') {
            <a
              [routerLink]="['/panel/profil/korak', 1]"
              class="flex h-14 items-center justify-center rounded-[14px] bg-primary-600 font-bold text-white no-underline hover:text-white"
              >Nastavi popunjavanje</a
            >
          }
        }
      }
    </div>
  `,
})
export class ProfilePage {
  private readonly session = inject(SessionService);
  private readonly api = inject(OwnerApi);
  private readonly store = inject(DemoStore);
  private readonly offers = inject(OffersApi);

  protected readonly provider = this.session.activeProvider;
  protected readonly waitingCity = computed(() => {
    const c = this.store.cities().find((x) => x.id === this.provider().cityId);
    return c && !c.open ? c : undefined;
  });
  protected readonly category = computed(() => CATEGORY_META[this.provider().category].label);
  protected readonly submitted = computed(() =>
    this.provider().submittedAt ? dueText(this.provider().submittedAt!) : 'danas',
  );
  protected readonly issues = computed(
    () => this.provider().reviewIssues ?? ['Osnovno · Kratak opis'],
  );

  protected readonly sections = computed(() => {
    const p = this.provider();
    const amenities = p.amenityIds.length;
    const answered = faqAnswered(p);
    const weekly = p.schedule.reduce((n, d) => n + d.length, 0);
    const minPrice = p.packages.length ? Math.min(...p.packages.map((x) => x.price)) : 0;
    const sections: {
      step: number;
      title: string;
      summary: string;
      missing: boolean;
      link?: string[];
      locked?: boolean;
    }[] = [
      {
        step: 1,
        title: 'Osnovno',
        summary: [this.category(), p.name, [p.address, p.area].filter(Boolean).join(', ')]
          .filter(Boolean)
          .join(' · '),
        missing: !p.name || !p.address,
      },
      {
        step: 2,
        title: 'Slike',
        summary: p.photos.length
          ? `${pluralSr(p.photos.length, { one: 'slika', few: 'slike', other: 'slika' })} · naslovna: ${p.photos[0].label}`
          : 'Nema slika',
        missing: p.photos.length < 3,
      },
      {
        step: 3,
        title: 'Kapacitet i pogodnosti',
        summary: `do ${p.kidsCapacity} dece i ${p.adultsCapacity} odraslih · ${p.minAge}–${p.maxAge} god. · ${pluralSr(amenities, { one: 'pogodnost', few: 'pogodnosti', other: 'pogodnosti' })}`,
        missing: !amenities,
      },
      {
        step: 4,
        title: 'Paketi',
        summary: `${pluralSr(p.packages.length, { one: 'paket', few: 'paketa', other: 'paketa' })}, od ${formatDin(minPrice)} · ${pluralSr(p.extras.length, { one: 'dodatak', few: 'dodatka', other: 'dodataka' })}`,
        missing: !p.packages.length,
      },
      ...(p.category === 'venue' ? [this.offersSection()] : []),
      {
        step: 5,
        title: 'Česta pitanja',
        summary: answered
          ? `Torta: ${cakeAllowed(p) ? 'da' + (cakeFee(p) ? ` (${formatDin(cakeFee(p))})` : '') : 'ne'} · ${pluralSr(answered, { one: 'odgovor', few: 'odgovora', other: 'odgovora' })}`
          : 'Nije popunjeno',
        missing: !answered,
      },
      {
        step: 6,
        title: 'Kapara i otkazivanje',
        summary: p.deposit.amount
          ? `Kapara ${formatDin(p.deposit.amount)} za ${p.deposit.dueDays} dana · besplatno otkazivanje ${p.deposit.freeCancelDays} dana ranije`
          : p.depositMode === 'none'
            ? 'Bez kapare'
            : 'Nije popunjeno',
        missing: !p.deposit.amount && p.depositMode !== 'none',
      },
      {
        step: 7,
        title: 'Termini',
        summary: weekly
          ? `${pluralSr(weekly, { one: 'termin', few: 'termina', other: 'termina' })} nedeljno · podešeno`
          : 'Kalendar nije podešen',
        missing: !weekly,
      },
    ];
    return sections;
  });

  /** "Ponude", next to the packages: how many are running, or locked on the free plan. */
  private offersSection() {
    const id = this.provider().id;
    const base = { step: 0, title: 'Ponude', missing: false, link: ['/panel/profil/ponude'] };
    if (!this.offers.canUse(id)) {
      return { ...base, summary: 'Last minute i posebne ponude · Pro plan', locked: true };
    }
    const mine = this.offers.forProvider(id).filter((o) => o.state !== 'ended');
    const specials = mine.filter((o) => o.offer.kind === 'special').length;
    const slots = mine
      .filter((o) => o.offer.kind === 'lastMinute')
      .reduce((n, o) => n + o.openSlots.length, 0);
    const parts = [`${specials} od ${MAX_SPECIAL_OFFERS} aktivne`];
    if (slots)
      parts.push(
        `last minute: ${pluralSr(slots, { one: 'termin', few: 'termina', other: 'termina' })}`,
      );
    return { ...base, summary: parts.join(' · ') };
  }

  constructor() {
    // A fresh draft goes straight to the wizard.
    const router = inject(Router);
    effect(() => {
      const p = this.provider();
      if (p.status === 'draft' && !p.name)
        router.navigate(['/panel/profil/korak', 1], { replaceUrl: true });
    });
  }

  protected stepOf(issue: string): number {
    const section = issue.split(' · ')[0];
    return WIZARD_STEPS.find((s) => s.label === section)?.id ?? 1;
  }

  protected resubmit() {
    this.api.submitForReview(this.provider().id);
  }

  protected readonly storeRef = this.store;
}

/** /panel/novi-prostor — creates a draft venue and opens the wizard. */
@Component({
  selector: 'app-new-provider',
  template: ``,
})
export class NewProvider {
  constructor() {
    const api = inject(OwnerApi);
    const session = inject(SessionService);
    const router = inject(Router);
    api.createDraft(session.owner().id);
    router.navigate(['/panel/profil/korak', 1], { replaceUrl: true });
  }
}
