import { Component, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { OwnerApi } from '../../../core/api/owner-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Banner } from '../../../shared/ui/feedback/banner';
import { Illustration } from '../../../shared/ui/feedback/illustration';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { OwnerInquiryCard } from '../shared/owner-inquiry-card';
import { CityWaiting } from '../shared/city-waiting';
import { InquiryActions } from '../inquiries/inquiry-actions';
import { packageOf } from '../../../core/domain/pricing';
import { formatDin, pluralSr } from '../../../shared/util/format';
import {
  addDays,
  dateOf,
  daysBetween,
  formatDayMonth,
  formatShort,
  todayIso,
} from '../../../shared/util/dates';
import { dayTag, dueText, greeting } from '../shared/panel-format';
import { Inquiry } from '../../../core/models';
import { OffersApi } from '../../../core/api/offers-api';
import { slotsFor } from '../../../core/domain/availability';
import {
  benefitLabel,
  isSlotOpen,
  lastMinuteDates,
  thisWeekend,
} from '../../../core/domain/offers';
import { OfferBadge } from '../../../shared/ui/badge/badge';

interface UpcomingItem {
  id: string;
  date: string;
  start: string;
  title: string;
  note: string;
  status: 'confirmed' | 'paid' | 'phone';
  link: unknown[];
}

const INQUIRY_FORMS = { one: 'upit', few: 'upita', other: 'upita' };
const FREE_SLOT_FORMS = {
  one: 'slobodan termin',
  few: 'slobodna termina',
  other: 'slobodnih termina',
};
const LM_SLOT_FORMS = { one: 'termin', few: 'termina', other: 'termina' };

/** /panel — "what needs me now": inquiries to answer, deposits, change requests, the next parties. */
@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    Icon,
    Banner,
    Illustration,
    OwnerInquiryCard,
    InquiryActions,
    CityWaiting,
    OfferBadge,
  ],
  template: `
    @if (waitingCity(); as c) {
      <app-city-waiting [city]="c" />
    } @else {
      <div
        class="mx-auto flex w-full max-w-[1180px] flex-col gap-7 px-4 pt-[18px] pb-32 tablet:px-6 desktop:px-10 desktop:pt-7 desktop:pb-12"
      >
        @if (subscriptionDays() !== undefined && subscriptionDays()! <= 7) {
          <app-banner
            tone="warning"
            [heading]="'Pretplata ističe za ' + subscriptionDays() + ' dana'"
          >
            Posle {{ subscriptionUntil() }} prelazite na besplatni plan. Roditelji vas i dalje vide
            i šalju upite, ali gubite kalendar, statistiku i ostale napredne funkcije.
            <a
              bannerActions
              routerLink="/panel/pretplata"
              class="inline-flex min-h-11 items-center rounded-md bg-primary-600 px-4 font-bold text-white no-underline hover:text-white"
              >Plati pretplatu</a
            >
          </app-banner>
        }

        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 class="text-[26px] leading-8 desktop:text-[32px] desktop:leading-10">
              {{ hello }}, {{ owner().name }}
            </h1>
            <p class="mt-1 text-[17px] text-ink-soft desktop:text-body-lg">
              @if (waiting().length || deposits().length) {
                @if (waiting().length) {
                  <strong>{{ inquiryCount(waiting().length) }}</strong>
                  {{ waiting().length === 1 ? 'čeka' : 'čekaju' }} vaš odgovor
                }
                @if (waiting().length && deposits().length) {
                  i
                }
                @if (deposits().length) {
                  <strong
                    >{{ deposits().length }}
                    {{ deposits().length === 1 ? 'kapara' : 'kapare' }}</strong
                  >
                  {{ depositSoon() }}
                }
                .
              } @else {
                Sve je sređeno. Javićemo vam čim stigne nešto novo.
              }
            </p>
          </div>
          <a
            routerLink="/panel/kalendar"
            [queryParams]="{ zauzmi: 1 }"
            class="hidden h-[52px] items-center gap-2 rounded-[14px] border-2 border-primary-200 bg-surface pr-5 pl-4 text-[17px] font-bold text-primary-800 no-underline hover:bg-primary-50 desktop:inline-flex"
          >
            <app-icon name="plus" [size]="22" />Zauzmi termin
          </a>
        </div>

        @if (lastMinute(); as lm) {
          @if (lm.free) {
            <section
              aria-labelledby="db-lm"
              class="-mt-2 flex flex-col gap-3 rounded-[18px] border border-accent-200 bg-accent-50 p-4 tablet:flex-row tablet:items-center tablet:gap-4 desktop:px-5"
            >
              <span class="flex items-start gap-3 tablet:flex-1 tablet:items-center">
                <span
                  class="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface text-accent-700"
                  ><app-icon name="zap" [size]="24"
                /></span>
                <span class="flex flex-col gap-0.5">
                  <h2 id="db-lm" class="font-sans text-body-lg leading-6 font-bold">
                    {{ lm.heading }}
                  </h2>
                  <span class="text-[15px] leading-[21px] text-text-secondary">{{
                    lm.canUse
                      ? 'Napravite last minute ponudu — roditelji je vide na početnoj strani i u pretrazi.'
                      : 'Popunite ih last minute ponudom. Ponude su deo Pro plana.'
                  }}</span>
                </span>
              </span>
              @if (lm.canUse) {
                <a
                  routerLink="/panel/kalendar"
                  [queryParams]="{ lastminute: lm.weekend ? 'vikend' : '7' }"
                  class="flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-[14px] bg-primary-600 px-5 font-bold text-white no-underline hover:bg-primary-700 hover:text-white"
                  ><app-icon name="zap" [size]="20" />Napravi last minute ponudu</a
                >
              } @else {
                <a
                  routerLink="/panel/pretplata"
                  class="flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-[14px] border-2 border-primary-200 bg-surface px-5 font-bold text-primary-800 no-underline hover:bg-primary-50"
                  ><app-icon name="lock" [size]="18" />Pogledaj Pro plan</a
                >
              }
            </section>
          }
          @if (lm.offered) {
            <a
              routerLink="/panel/kalendar"
              class="-mt-3 flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2.5 text-text no-underline hover:border-border-strong hover:text-text"
            >
              <span
                class="flex min-w-0 flex-1 flex-col items-start gap-1.5 tablet:flex-row tablet:items-center tablet:gap-3"
              >
                <app-offer-badge [label]="lm.label" />
                <span
                  ><strong>{{ lm.offered }}</strong> u ponudi · roditelji vide popust na početnoj
                  strani</span
                >
              </span>
              <app-icon name="chevron-right" [size]="20" class="shrink-0 text-text-muted" />
            </a>
          }
        }

        <div class="grid gap-7 desktop:grid-cols-[1fr_380px] desktop:items-start">
          <div class="flex flex-col gap-7">
            @if (!waiting().length && !deposits().length && !changes().length) {
              <div
                class="flex flex-col items-center gap-3 rounded-lg bg-success-bg px-4 py-6 text-center"
              >
                <app-illustration name="success" />
                <h2 class="text-h3">Sve je sređeno!</h2>
                <p class="max-w-[360px] text-text-secondary">
                  Nema novih upita ni kapara koje čekaju. Javićemo vam čim stigne nešto novo.
                </p>
              </div>
            }

            @if (waiting().length) {
              <section aria-labelledby="db-waiting" class="flex flex-col gap-3">
                <div class="flex items-center gap-2">
                  <span
                    class="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-info-fg px-2 text-[15px] font-bold text-white"
                    >{{ waiting().length }}</span
                  >
                  <h2 id="db-waiting" class="text-[21px]">Čeka vaš odgovor</h2>
                </div>
                <div class="grid gap-3 tablet:grid-cols-2">
                  @for (q of waiting(); track q.id) {
                    <app-owner-inquiry-card
                      [inquiry]="q"
                      (accept)="actions().openAccept($event)"
                      (decline)="actions().openDecline($event)"
                    />
                  }
                </div>
              </section>
            }

            @if (deposits().length) {
              <section aria-labelledby="db-deposit" class="flex flex-col gap-3">
                <div class="flex items-center gap-2">
                  <span
                    class="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-warning-icon px-2 text-[15px] font-bold text-ink"
                    >{{ deposits().length }}</span
                  >
                  <h2 id="db-deposit" class="text-[21px]">Čeka se kapara</h2>
                </div>
                <div class="grid gap-3 tablet:grid-cols-2">
                  @for (q of deposits(); track q.id) {
                    <app-owner-inquiry-card
                      [inquiry]="q"
                      compact
                      (deposit)="actions().openDeposit($event)"
                    />
                  }
                </div>
                <span class="-mt-1 text-caption text-text-muted"
                  >Ako kapara ne stigne, termin se sam oslobađa.</span
                >
              </section>
            }

            @if (changes().length) {
              <section aria-labelledby="db-changes" class="flex flex-col gap-3">
                <h2 id="db-changes" class="text-[21px]">Zahtevi za izmenu</h2>
                @for (q of changes(); track q.id) {
                  <article
                    class="flex flex-col gap-2.5 rounded-[18px] border border-border bg-surface p-4"
                  >
                    <span class="leading-6"
                      ><strong>{{ q.parentName }}</strong> · {{ short(q.date) }} u
                      {{ q.start }}</span
                    >
                    <span class="text-body-lg">
                      Broj dece:
                      <span class="text-text-muted line-through">{{
                        q.changeRequest!.kidsFrom
                      }}</span>
                      → <strong>{{ q.changeRequest!.kidsTo }}</strong>
                      <span class="text-[15px] text-text-muted"
                        >(+{{ din(q.changeRequest!.priceDelta) }})</span
                      >
                    </span>
                    <div class="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        class="h-[52px] rounded-[14px] border-2 border-border-strong bg-surface font-bold text-text-secondary hover:bg-surface-muted"
                        (click)="answer(q, false)"
                      >
                        Odbij
                      </button>
                      <button
                        type="button"
                        class="h-[52px] rounded-[14px] border-2 border-primary-200 bg-primary-50 font-bold text-primary-800 hover:bg-primary-100"
                        (click)="answer(q, true)"
                      >
                        Prihvati izmenu
                      </button>
                    </div>
                  </article>
                }
              </section>
            }
          </div>

          <aside class="flex flex-col gap-5">
            <section aria-labelledby="db-next" class="flex flex-col gap-3">
              <div class="flex items-baseline justify-between">
                <h2 id="db-next" class="text-[21px] desktop:text-[22px]">
                  <span class="desktop:hidden">Naredne proslave</span
                  ><span class="hidden desktop:inline">Narednih 7 dana</span>
                </h2>
                <a
                  routerLink="/panel/kalendar"
                  class="inline-flex min-h-11 items-center font-semibold"
                  >Kalendar</a
                >
              </div>
              @if (upcoming().length) {
                <ul class="overflow-hidden rounded-[18px] border border-border bg-surface">
                  @for (u of upcoming(); track u.id; let first = $first) {
                    <li [class.border-t]="!first" [class.border-surface-sunken]="!first">
                      <a
                        [routerLink]="u.link"
                        class="flex items-center gap-3.5 px-3.5 py-3 text-text no-underline hover:bg-surface-muted hover:text-text"
                      >
                        <span class="w-[52px] shrink-0 text-center leading-[18px]">
                          <span
                            class="text-[13px] font-bold"
                            [class]="isSoon(u.date) ? 'text-primary-600' : 'text-text-muted'"
                            >{{ tag(u.date) }}</span
                          ><br />
                          <strong class="text-body-lg">{{ u.start }}</strong>
                        </span>
                        <span class="flex-1 leading-[21px]"
                          ><strong>{{ u.title }}</strong
                          ><br /><span class="text-caption text-text-muted">{{
                            u.note
                          }}</span></span
                        >
                        @switch (u.status) {
                          @case ('paid') {
                            <span class="flex items-center gap-1 text-[13px] font-bold text-paid-fg"
                              ><app-icon name="banknote" [size]="15" />Plaćeno</span
                            >
                          }
                          @case ('phone') {
                            <span
                              class="flex items-center gap-1 text-[13px] font-bold text-text-muted"
                              ><app-icon name="phone" [size]="15" />Telefonom</span
                            >
                          }
                          @default {
                            <span
                              class="flex items-center gap-1 text-[13px] font-bold text-success-fg"
                              ><app-icon name="circle-check" [size]="15" />Potvrđeno</span
                            >
                          }
                        }
                      </a>
                    </li>
                  }
                </ul>
              } @else {
                <p class="rounded-lg bg-surface-muted px-4 py-3 text-text-secondary">
                  Nema proslava u narednih 7 dana.
                </p>
              }
              @if (!waiting().length && !deposits().length) {
                <span class="text-caption text-text-secondary"
                  >Neko je zakazao telefonom? Dodajte ga dugmetom „Zauzmi termin“ da se ne bi dvaput
                  rezervisalo.</span
                >
              }
            </section>

            <a
              routerLink="/panel/profil"
              class="flex flex-col gap-2 rounded-lg border border-border bg-surface px-4 py-3.5 text-text no-underline hover:border-border-strong hover:text-text"
            >
              <span class="flex justify-between font-semibold"
                ><span>Profil je popunjen</span
                ><span>{{ provider().profileCompletion }} %</span></span
              >
              <span class="h-2 rounded-full bg-primary-100"
                ><span
                  class="block h-full rounded-full bg-primary-600"
                  [style.width.%]="provider().profileCompletion"
                ></span
              ></span>
              @if (provider().profileCompletion < 100) {
                <span class="flex items-center justify-between font-bold text-primary-600"
                  >Dodajte cene za vikend<app-icon name="chevron-right" [size]="20"
                /></span>
              }
            </a>
            <a
              routerLink="/panel/predlozi"
              class="flex items-center gap-3 rounded-lg bg-surface-muted px-3.5 py-3 text-text no-underline hover:bg-surface-sunken hover:text-text"
            >
              <app-icon name="lightbulb" [size]="22" class="text-text-muted" />
              <span class="flex-1 text-[15px] leading-[21px]"
                ><strong>2 nova predloga</strong><br /><span class="text-text-secondary"
                  >Roditelji traže nedelju pre podne</span
                ></span
              >
              <app-icon name="chevron-right" [size]="20" class="text-text-muted" />
            </a>
          </aside>
        </div>
      </div>
    }

    <a
      routerLink="/panel/kalendar"
      [queryParams]="{ zauzmi: 1 }"
      class="fixed right-4 bottom-[104px] z-20 flex h-14 items-center gap-2 rounded-full bg-ink pr-5 pl-4 text-[17px] font-bold text-white no-underline shadow-[0_8px_24px_rgb(31_27_24/0.3)] hover:text-white desktop:hidden"
    >
      <app-icon name="plus" [size]="24" />Zauzmi termin
    </a>

    <app-inquiry-actions />
  `,
})
export class Dashboard {
  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(OwnerApi);
  private readonly toast = inject(ToastService);
  private readonly offers = inject(OffersApi);
  protected readonly actions = viewChild.required(InquiryActions);

  protected readonly owner = this.session.owner;
  protected readonly provider = this.session.activeProvider;
  protected readonly hello = greeting();
  private readonly today = todayIso();

  /** The city isn't open to parents yet: show what's ready instead of an empty inbox. */
  protected readonly waitingCity = computed(() => {
    const c = this.store.cities().find((x) => x.id === this.provider().cityId);
    return c && !c.open && this.provider().status !== 'draft' ? c : undefined;
  });

  private readonly mine = computed(() =>
    this.store.inquiries().filter((q) => q.providerId === this.provider().id),
  );

  protected readonly waiting = computed(() =>
    this.mine()
      .filter((q) => q.status === 'New' || q.status === 'Seen')
      .sort((a, b) => a.respondBy.localeCompare(b.respondBy)),
  );
  protected readonly deposits = computed(() =>
    this.mine()
      .filter((q) => q.status === 'AwaitingDeposit')
      .sort((a, b) => (a.depositDueAt ?? '').localeCompare(b.depositDueAt ?? '')),
  );
  protected readonly changes = computed(() =>
    this.mine().filter((q) => q.changeRequest?.status === 'pending'),
  );

  protected readonly upcoming = computed<UpcomingItem[]>(() => {
    const p = this.provider();
    const end = addDays(this.today, 7);
    const parties: UpcomingItem[] = this.mine()
      .filter(
        (q) =>
          (q.status === 'DepositPaid' || q.status === 'PaidInFull') &&
          q.date >= this.today &&
          q.date <= end,
      )
      .map((q) => ({
        id: q.id,
        date: q.date,
        start: q.start,
        title: `${q.childName}, ${q.childAge} god.`,
        note: `${q.kids} dece · ${packageOf(p, q.packageId).name}`,
        status: q.status === 'PaidInFull' ? ('paid' as const) : ('confirmed' as const),
        link: ['/panel/upiti', q.id],
      }));
    const phone: UpcomingItem[] = this.store
      .blocks()
      .filter(
        (b) =>
          b.providerId === p.id &&
          b.kind === 'booked' &&
          b.start &&
          b.date >= this.today &&
          b.date <= end,
      )
      .map((b) => ({
        id: b.id,
        date: b.date,
        start: b.start!,
        title: (b.note ?? 'Zauzeto').replace('Telefonom · ', ''),
        note: 'zakazano telefonom',
        status: 'phone' as const,
        link: ['/panel/kalendar'],
      }));
    return [...parties, ...phone]
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
      .slice(0, 6);
  });

  private readonly subscription = computed(() =>
    this.store.subscriptions().find((s) => s.ownerId === this.owner().id),
  );
  protected readonly subscriptionDays = computed(() => {
    const s = this.subscription();
    return s ? daysBetween(this.today, s.until) : undefined;
  });
  protected readonly subscriptionUntil = computed(() =>
    formatDayMonth(this.subscription()?.until ?? this.today),
  );

  /** Free slots of the next 7 days not in a last-minute offer yet, and the ones that are. */
  protected readonly lastMinute = computed(() => {
    const p = this.provider();
    if (p.category !== 'venue' || p.status !== 'published') return undefined;
    const data = this.store.availability();
    const now = new Date().toISOString();
    const live = this.offers.liveFor(p.id).filter((o) => o.kind === 'lastMinute');
    const offered = live.flatMap((o) => o.slots ?? []);
    const free = lastMinuteDates(this.today).flatMap((date) =>
      slotsFor(p, date, data).filter(
        (s) =>
          s.status === 'free' &&
          !offered.some((x) => x.date === date && x.start === s.start) &&
          isSlotOpen(p, s, data, now),
      ),
    );
    const weekendDays = thisWeekend(this.today);
    const weekend = free.filter((s) => weekendDays.includes(s.date)).length;
    return {
      canUse: this.offers.canUse(p.id),
      free: free.length,
      weekend,
      heading: weekend
        ? `${pluralSr(weekend, FREE_SLOT_FORMS)} ovog vikenda`
        : `${pluralSr(free.length, FREE_SLOT_FORMS)} u narednih 7 dana`,
      offered: offered.length ? pluralSr(offered.length, LM_SLOT_FORMS) : '',
      label: live[0] ? benefitLabel(live[0].benefit) : '',
    };
  });

  protected readonly depositSoon = computed(() => {
    const first = this.deposits()[0]?.depositDueAt;
    return first ? `ističe ${dueText(first)}` : '';
  });

  protected din = formatDin;
  protected short = formatShort;
  protected tag = dayTag;
  protected inquiryCount(n: number) {
    return pluralSr(n, INQUIRY_FORMS);
  }
  protected isSoon(date: string) {
    return daysBetween(this.today, date) <= 1;
  }

  protected answer(q: Inquiry, accept: boolean) {
    const before = structuredClone(q);
    this.api.answerChange(q.id, accept);
    this.toast.show(
      accept ? 'Izmena je prihvaćena. Roditelj je obavešten.' : 'Izmena je odbijena.',
      { undo: () => this.api.restore(before) },
    );
  }

  protected readonly dateOf = dateOf;
}
