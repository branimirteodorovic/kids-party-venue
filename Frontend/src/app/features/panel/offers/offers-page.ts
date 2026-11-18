import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../../core/session';
import { OffersApi } from '../../../core/api/offers-api';
import { Offer } from '../../../core/models';
import {
  benefitLabel,
  benefitText,
  MAX_SPECIAL_OFFERS,
  offerPackagePrice,
  periodText,
  scopeText,
} from '../../../core/domain/offers';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, OfferBadge } from '../../../shared/ui/badge/badge';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Banner } from '../../../shared/ui/feedback/banner';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { OfferLock } from './offer-lock';
import { SpecialOfferSheet } from './special-offer-sheet';
import { formatDin, pluralSr } from '../../../shared/util/format';
import { addDays, dateOf, formatDayMonth, formatShort, todayIso } from '../../../shared/util/dates';

const SLOT_FORMS = { one: 'termin', few: 'termina', other: 'termina' };

/** /panel/profil/ponude — special offers (at most 3 active) and the running last-minute ones. */
@Component({
  selector: 'app-offers-page',
  imports: [RouterLink, Icon, Badge, Banner, OfferBadge, Sheet, OfferLock, SpecialOfferSheet],
  template: `
    @let p = provider();
    <div
      class="mx-auto flex w-full max-w-[860px] flex-col gap-6 px-4 pt-3 pb-32 tablet:px-6 desktop:pt-6 desktop:pb-12"
    >
      <a
        routerLink="/panel/profil"
        class="-mb-3 inline-flex min-h-11 items-center gap-1 self-start font-semibold"
        ><app-icon name="chevron-left" [size]="20" />Profil</a
      >
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-[28px] leading-9">Ponude</h1>
          <span class="text-text-secondary">{{ p.name }}</span>
        </div>
        @if (canUse()) {
          <button
            type="button"
            class="inline-flex h-12 items-center gap-2 rounded-[14px] px-4 font-bold"
            [class]="
              full()
                ? 'bg-border text-disabled-fg'
                : 'bg-primary-600 text-white hover:bg-primary-700'
            "
            [disabled]="full()"
            (click)="create()"
          >
            <app-icon name="plus" [size]="20" />Nova ponuda
          </button>
        }
      </div>

      @for (o of removedByAdmin(); track o.id) {
        <app-banner
          tone="warning"
          icon="triangle-alert"
          [heading]="'Tim Slavljenik.rs je uklonio ponudu „' + o.title + '“'"
        >
          {{ o.endReason ? 'Razlog: ' + o.endReason + '.' : '' }} Roditelji je više ne vide. Ako
          mislite da je greška, pišite nam na podrska&#64;slavljenik.rs.
        </app-banner>
      }

      @if (!canUse()) {
        <div class="rounded-lg border border-border bg-surface p-5">
          <app-offer-lock
            >Posebne ponude za jedan paket ili za radne dane, i last minute popusti za slobodne
            termine. Roditelji vide staru cenu precrtanu pored nove — na vašem profilu, u pretrazi i
            na početnoj strani.</app-offer-lock
          >
        </div>
      } @else {
        <p class="-mt-2 text-text-secondary">
          Ponuda važi za jedan paket ili za izabrane dane i termine, u periodu koji odredite.
          Roditelji vide staru cenu precrtanu pored nove. Na jedan upit važi samo jedna ponuda — ona
          povoljnija za roditelja.
        </p>

        <section aria-labelledby="of-special" class="flex flex-col gap-3">
          <div class="flex items-baseline justify-between gap-3">
            <h2 id="of-special" class="text-[21px]">Posebne ponude</h2>
            <span
              class="text-caption font-bold"
              [class]="full() ? 'text-warning-fg' : 'text-text-muted'"
              >{{ specials().length }} od {{ max }} aktivne</span
            >
          </div>
          @for (o of specials(); track o.offer.id) {
            <article class="flex flex-col gap-3 rounded-[18px] border border-border bg-surface p-4">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <strong class="text-body-lg">{{ o.offer.title }}</strong>
                <app-offer-badge kind="special" [label]="label(o.offer)" />
              </div>
              <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px] leading-[21px]">
                <dt class="text-text-muted">Važi za</dt>
                <dd>{{ scope(o.offer) }}</dd>
                <dt class="text-text-muted">Period</dt>
                <dd class="flex flex-wrap items-center gap-2">
                  {{ period(o.offer) }}
                  @if (o.state === 'scheduled') {
                    <app-badge tone="info" size="sm">Još ne važi</app-badge>
                  }
                </dd>
                <dt class="text-text-muted">Pogodnost</dt>
                <dd>{{ text(o.offer) }}</dd>
              </dl>
              @if (example(o.offer); as ex) {
                <span class="rounded-md bg-surface-muted px-3 py-2 text-[15px]"
                  >{{ ex.name }}:
                  <span class="text-text-muted line-through">{{ din(ex.price) }}</span>
                  <strong class="text-accent-700"> {{ din(ex.offer) }}</strong> po detetu</span
                >
              }
              <div class="grid grid-cols-2 gap-2 tablet:flex tablet:justify-end">
                <button
                  type="button"
                  class="h-12 rounded-[14px] border-2 border-border-strong bg-surface px-5 font-bold text-text-secondary hover:bg-surface-muted"
                  (click)="askEnd(o.offer)"
                >
                  Završi
                </button>
                <button
                  type="button"
                  class="h-12 rounded-[14px] border-2 border-primary-200 bg-primary-50 px-5 font-bold text-primary-800 hover:bg-primary-100"
                  (click)="edit(o.offer)"
                >
                  Izmeni
                </button>
              </div>
            </article>
          } @empty {
            <div
              class="flex flex-col items-center gap-3 rounded-lg bg-surface-muted px-4 py-6 text-center"
            >
              <app-icon name="tag" [size]="28" class="text-accent-700" />
              <p class="max-w-[420px] text-text-secondary">
                Još nemate posebnih ponuda. Npr. popust radnim danima, kad je mirnije, ili poklon uz
                najveći paket.
              </p>
              <button
                type="button"
                class="h-12 rounded-[14px] bg-primary-600 px-5 font-bold text-white hover:bg-primary-700"
                (click)="create()"
              >
                Nova ponuda
              </button>
            </div>
          }
          @if (full()) {
            <span class="flex gap-2 text-caption text-text-secondary"
              ><app-icon name="info" [size]="18" class="shrink-0" />Najviše 3 aktivne ponude.
              Završite jednu da biste dodali novu.</span
            >
          }
        </section>

        <section aria-labelledby="of-lm" class="flex flex-col gap-3">
          <div class="flex items-baseline justify-between gap-3">
            <h2 id="of-lm" class="text-[21px]">Last minute</h2>
            <a
              routerLink="/panel/kalendar"
              [queryParams]="{ lastminute: '7' }"
              class="inline-flex min-h-11 items-center gap-1 font-semibold"
              ><app-icon name="zap" [size]="18" />Nova u kalendaru</a
            >
          </div>
          @for (o of lastMinute(); track o.offer.id) {
            <article class="flex flex-col gap-3 rounded-[18px] border border-border bg-surface p-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <app-offer-badge [label]="label(o.offer)" />
                <span class="text-caption text-text-muted">{{
                  slotCount(o.openSlots.length)
                }}</span>
              </div>
              <ul class="flex flex-wrap gap-2">
                @for (s of o.openSlots; track s.date + s.start) {
                  <li
                    class="inline-flex h-9 items-center rounded-md bg-accent-50 px-3 font-semibold text-accent-800 tabular-nums"
                  >
                    {{ short(s.date) }} · {{ s.start }}
                  </li>
                }
              </ul>
              <div class="flex justify-end">
                <button
                  type="button"
                  class="h-12 rounded-[14px] border-2 border-border-strong bg-surface px-5 font-bold text-text-secondary hover:bg-surface-muted"
                  (click)="askEnd(o.offer)"
                >
                  Završi
                </button>
              </div>
            </article>
          } @empty {
            <p class="rounded-lg bg-surface-muted px-4 py-4 text-text-secondary">
              Nema aktivnih last minute ponuda. Slobodne termine u narednih 7 dana pretvarate u
              ponudu iz kalendara.
            </p>
          }
        </section>

        @if (ended().length) {
          <details class="rounded-lg bg-surface-muted px-4 py-2">
            <summary class="flex min-h-12 cursor-pointer items-center font-bold">
              Završene ponude ({{ ended().length }})
            </summary>
            <ul class="flex flex-col gap-2 pt-1 pb-2">
              @for (o of ended(); track o.offer.id) {
                <li class="flex flex-col gap-0.5 rounded-md bg-surface px-3.5 py-2.5">
                  <span
                    ><strong>{{ o.offer.title }}</strong> · {{ label(o.offer) }}</span
                  >
                  <span class="text-caption text-text-muted">{{ endedText(o.offer) }}</span>
                </li>
              }
            </ul>
          </details>
        }

        <span class="flex gap-2 text-caption text-text-secondary"
          ><app-icon name="info" [size]="18" class="mt-0.5 shrink-0" />Upiti koji su već poslati
          zadržavaju cenu sa ponudom, i kad ponudu izmenite ili završite.</span
        >
      }
    </div>

    <app-sheet [(open)]="endOpen" variant="modal" heading="Završi ponudu">
      @if (ending(); as o) {
        <div class="flex flex-col gap-3">
          <p>
            Završavate <strong>„{{ o.title }}“</strong> ({{ label(o) }}). Roditelji je od sada više
            ne vide.
          </p>
          <p class="text-text-secondary">Upiti koji su već poslati zadržavaju cenu sa ponudom.</p>
        </div>
      }
      <ng-container sheetFooter>
        <button
          type="button"
          class="h-14 rounded-md px-4 font-semibold text-text-secondary"
          (click)="endOpen.set(false)"
        >
          Nazad
        </button>
        <button
          type="button"
          class="h-14 flex-1 rounded-md bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
          (click)="confirmEnd()"
        >
          Završi ponudu
        </button>
      </ng-container>
    </app-sheet>

    @if (editorOpen()) {
      <app-special-offer-sheet [(open)]="editorOpen" [provider]="p" [offer]="editing()" />
    }
  `,
})
export class OffersPage {
  private readonly session = inject(SessionService);
  private readonly api = inject(OffersApi);
  private readonly toast = inject(ToastService);
  private readonly today = todayIso();

  protected readonly provider = this.session.activeProvider;
  protected readonly max = MAX_SPECIAL_OFFERS;
  protected readonly canUse = computed(() => this.api.canUse(this.provider().id));
  private readonly all = computed(() => this.api.forProvider(this.provider().id));
  protected readonly specials = computed(() =>
    this.all().filter((o) => o.offer.kind === 'special' && o.state !== 'ended'),
  );
  protected readonly lastMinute = computed(() =>
    this.all().filter((o) => o.offer.kind === 'lastMinute' && o.state === 'live'),
  );
  protected readonly ended = computed(() => this.all().filter((o) => o.state === 'ended'));
  protected readonly full = computed(() => this.specials().length >= MAX_SPECIAL_OFFERS);
  /** Offers the portal team took down in the last 14 days. */
  protected readonly removedByAdmin = computed(() =>
    this.ended()
      .map((o) => o.offer)
      .filter(
        (o) => o.endedBy === 'admin' && o.endedAt && dateOf(o.endedAt) >= addDays(this.today, -14),
      ),
  );

  protected readonly editorOpen = signal(false);
  protected readonly editing = signal<Offer | undefined>(undefined);
  protected readonly endOpen = signal(false);
  protected readonly ending = signal<Offer | undefined>(undefined);

  protected din = formatDin;
  protected short = formatShort;

  protected label(o: Offer) {
    return benefitLabel(o.benefit);
  }
  protected scope(o: Offer) {
    return scopeText(o, this.provider());
  }
  protected period(o: Offer) {
    return periodText(o, this.today);
  }
  protected text(o: Offer) {
    return benefitText(o.benefit, this.provider());
  }
  protected slotCount(n: number) {
    return pluralSr(n, SLOT_FORMS);
  }

  /** "Sa animatorom: 1.300 → 1.105 din po detetu", for percent offers on a per-child package. */
  protected example(o: Offer) {
    if (o.benefit.type !== 'percent') return undefined;
    const p = this.provider();
    const pkg = o.packageId
      ? p.packages.find((x) => x.id === o.packageId)
      : (p.packages.find((x) => x.popular) ?? p.packages[0]);
    if (!pkg || pkg.pricing !== 'perChild') return undefined;
    return { name: pkg.name, price: pkg.price, offer: offerPackagePrice(pkg.price, o.benefit) };
  }

  protected endedText(o: Offer): string {
    if (o.endedAt) {
      const when = `Završena ${formatDayMonth(dateOf(o.endedAt))}`;
      return o.endedBy === 'admin'
        ? `${when} · uklonio tim Slavljenik.rs${o.endReason ? ': ' + o.endReason : ''}`
        : when;
    }
    if (o.kind === 'lastMinute') {
      const first = o.slots?.[0];
      return first
        ? `Termin ${formatShort(first.date)} u ${first.start} je prošao ili je zauzet`
        : 'Nema više termina';
    }
    return `Istekla ${o.to ? formatDayMonth(o.to) : ''}`;
  }

  protected create() {
    if (this.full()) return;
    this.editing.set(undefined);
    this.editorOpen.set(true);
  }

  protected edit(o: Offer) {
    this.editing.set(o);
    this.editorOpen.set(true);
  }

  protected askEnd(o: Offer) {
    this.ending.set(o);
    this.endOpen.set(true);
  }

  protected async confirmEnd() {
    const o = this.ending();
    if (!o) return;
    const before = structuredClone(o);
    this.endOpen.set(false);
    await this.api.end(o.id, 'owner');
    this.toast.show(`Ponuda „${o.title}“ je završena.`, { undo: () => this.api.restore(before) });
  }
}
