import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { PlanApi } from '../../../core/api/plan-api';
import { InvitationsApi, rsvpCounts } from '../../../core/api/invitations-api';
import { Inquiry, Provider } from '../../../core/models';
import { PLAN_SECTIONS } from '../../../core/domain/plan';
import { AccountOffer } from '../account/account-offer';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import {
  daysBetween,
  formatAgo,
  formatClock,
  formatDayLong,
  formatShort,
  todayIso,
} from '../../../shared/util/dates';

interface PlanStatus {
  label: string;
  tone: BadgeTone;
  group: 'confirmed' | 'deposit' | 'waiting' | 'declined' | 'cancelled';
}

export function planStatus(q: Inquiry): PlanStatus {
  if (q.changeRequest?.status === 'pending') {
    return { label: 'Izmena čeka odgovor', tone: 'info', group: 'confirmed' };
  }
  switch (q.status) {
    case 'New':
    case 'Seen':
      return { label: 'Čeka odgovor', tone: 'info', group: 'waiting' };
    case 'AwaitingDeposit':
      return { label: 'Prihvaćeno · čeka se kapara', tone: 'warning', group: 'deposit' };
    case 'DepositPaid':
    case 'PaidInFull':
    case 'Completed':
      return { label: 'Potvrđeno', tone: 'success', group: 'confirmed' };
    case 'Declined':
    case 'Expired':
      return {
        label: q.status === 'Declined' ? 'Odbijeno' : 'Isteklo',
        tone: 'danger',
        group: 'declined',
      };
    default:
      return { label: 'Otkazano', tone: 'muted', group: 'cancelled' };
  }
}

interface Row {
  inquiry: Inquiry;
  provider: Provider;
  category: string;
  status: PlanStatus;
  detail: string;
}

/** /plan/:token — every inquiry from the plan on one page, as providers answer. */
@Component({
  selector: 'app-plan-tracking',
  imports: [RouterLink, Icon, Badge, EmptyState, AccountOffer],
  template: `
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pt-4 pb-16 desktop:pt-8">
      @if (!plan()) {
        <app-empty-state
          class="mt-8"
          icon="link"
          heading="Plan nije pronađen"
          message="Proverite da li ste otvorili ceo link iz SMS-a."
        >
          <a routerLink="/moje-proslave" class="font-bold">Moje proslave</a>
        </app-empty-state>
      } @else {
        @let pl = plan()!;
        @if (poslato() && justSent()) {
          <section
            class="flex flex-col items-center gap-3 rounded-lg bg-success-bg px-4 py-6 text-center"
            role="status"
          >
            <span
              class="flex size-16 items-center justify-center rounded-full bg-success-fg text-white"
              ><app-icon name="check" [size]="34"
            /></span>
            <h1 class="text-[26px] leading-8">Poslato {{ rows().length }} upita</h1>
            <p class="max-w-[440px] text-ink-soft">
              Ponuđači odgovaraju obično istog dana. Javljamo vam SMS-om za svaki odgovor.
            </p>
            <div class="flex max-w-[460px] gap-2.5 rounded-[14px] bg-surface p-3.5 text-left">
              <app-icon name="info" [size]="20" class="mt-0.5 shrink-0 text-info-fg" />
              <span
                ><strong>Šta sledi</strong><br />Kad prva rođendaonica potvrdi, ostale otkazujete
                jednim dodirom. Kaparu uplaćujete tek posle potvrde, direktno ponuđaču.</span
              >
            </div>
            <span class="text-sm text-text-secondary"
              >Link za praćenje stiže i SMS-om na {{ maskedPhone() }}.</span
            >
          </section>
          <app-account-offer />
        }

        <h1 class="text-[26px] leading-8" [class.sr-only]="poslato() && justSent()">
          Vaš plan proslave
        </h1>

        <section class="flex flex-col gap-1.5 rounded-lg border border-border bg-surface p-4">
          <span class="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
            <span class="inline-flex items-center gap-1.5"
              ><app-icon name="calendar-days" [size]="18" class="text-primary-600" />{{
                long(pl.date!)
              }}
              {{ range(pl.start!, pl.end!) }}</span
            >
            <span>{{ pl.kids }} dece · {{ pl.adults }} odraslih</span>
            @if (pl.childName) {
              <span>{{ pl.childName }} puni {{ pl.childAge }}</span>
            }
          </span>
          <span class="text-sm text-text-secondary"
            >Proslava je za {{ daysLeft() }} {{ daysLeft() === 1 ? 'dan' : 'dana' }}.</span
          >
        </section>

        @if (chosen(); as c) {
          @if (otherVenues().length) {
            <section
              class="flex flex-col gap-2 rounded-lg border-[1.5px] border-success-border bg-success-bg p-4"
            >
              <strong class="flex items-center gap-2 text-lg text-success-fg"
                ><app-icon name="party-popper" [size]="22" />{{ c.provider.name }} je prihvatila vaš
                upit!</strong
              >
              <p class="text-ink-soft">
                @for (o of otherVenues(); track o.inquiry.id; let last = $last) {
                  {{ o.provider.name }}{{ last ? '' : ', ' }}
                }
                još {{ otherVenues().length === 1 ? 'nije odgovorio' : 'nisu odgovorili' }}. Ako
                ostajete kod {{ c.provider.name }}, otkažite ostale upite — ništa ne plaćate.
              </p>
              <button
                type="button"
                class="flex h-12 items-center justify-center rounded-[12px] bg-success-fg px-4 font-bold text-white hover:opacity-90 tablet:self-start"
                (click)="choose(c)"
              >
                Biram {{ c.provider.name }}, otkaži ostale ({{ otherVenues().length }})
              </button>
            </section>
          }
        }

        @if (changeLink(); as link) {
          <a
            [routerLink]="link"
            class="flex min-h-[52px] items-center justify-between rounded-md border-[1.5px] border-border-input bg-surface px-4 font-semibold text-text no-underline hover:border-primary-600 hover:text-text"
            ><span class="inline-flex items-center gap-2"
              ><app-icon name="users" [size]="20" class="text-primary-600" />Promeni broj
              gostiju</span
            ><app-icon name="chevron-right" [size]="20" class="text-text-muted"
          /></a>
        }

        @if (invitation(); as inv) {
          <a
            [routerLink]="['/pozivnica', inv.id, 'gosti']"
            class="flex min-h-[52px] items-center justify-between gap-3 rounded-md border-[1.5px] border-border-input bg-surface px-4 py-2 text-text no-underline hover:border-primary-600 hover:text-text"
            ><span class="inline-flex items-center gap-2 leading-5"
              ><app-icon name="mail" [size]="20" class="shrink-0 text-primary-600" /><span
                ><strong>Pozivnica i gosti</strong><br /><span
                  class="text-sm text-text-secondary"
                  >{{ rsvpLine() }}</span
                ></span
              ></span
            ><app-icon name="chevron-right" [size]="20" class="text-text-muted"
          /></a>
        } @else if (changeLink()) {
          <a
            [routerLink]="['/pozivnica', 'nova']"
            [queryParams]="{ upit: changeLink()![1] }"
            class="flex min-h-[52px] items-center justify-between rounded-md border-[1.5px] border-border-input bg-surface px-4 font-semibold text-text no-underline hover:border-primary-600 hover:text-text"
            ><span class="inline-flex items-center gap-2"
              ><app-icon name="mail" [size]="20" class="text-primary-600" />Napravi pozivnicu za
              goste</span
            ><app-icon name="chevron-right" [size]="20" class="text-text-muted"
          /></a>
        }

        <ul class="grid grid-cols-2 gap-2 tablet:grid-cols-4" aria-label="Stanje upita">
          @for (c of counts(); track c.label) {
            <li class="flex flex-col rounded-[14px] bg-surface-muted px-3 py-2.5">
              <strong class="font-heading text-2xl tabular-nums">{{ c.count }}</strong>
              <span class="text-sm text-text-secondary">{{ c.label }}</span>
            </li>
          }
        </ul>

        <section class="flex flex-col gap-2" aria-label="Ponuđači">
          @for (r of rows(); track r.inquiry.id) {
            <a
              [routerLink]="['/pracenje', r.inquiry.token]"
              class="flex flex-col gap-1.5 rounded-lg border border-border bg-surface p-4 text-text no-underline hover:border-primary-600 hover:text-text"
              [class.opacity-60]="r.status.group === 'cancelled'"
            >
              <span class="flex flex-wrap items-center justify-between gap-2">
                <span class="leading-5"
                  ><span class="text-sm text-text-muted">{{ r.category }}</span
                  ><br /><strong class="text-lg">{{ r.provider.name }}</strong></span
                >
                <app-badge [tone]="r.status.tone">{{ r.status.label }}</app-badge>
              </span>
              <span class="text-[15px] text-ink-soft">{{ r.detail }}</span>
              @if (r.status.group === 'deposit') {
                <span class="inline-flex items-center gap-1 font-bold text-primary-700"
                  >Podaci za uplatu<app-icon name="chevron-right" [size]="18"
                /></span>
              }
            </a>
          }
        </section>

        <section
          class="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"
        >
          <strong>{{ chosen() ? 'Ukupno sa ' + chosen()!.provider.name : 'Ukupno' }}</strong>
          <strong class="font-heading text-xl tabular-nums">{{ total() }}</strong>
        </section>
      }
    </div>
  `,
})
export class PlanTracking {
  readonly token = input.required<string>();
  readonly poslato = input<string>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(PlanApi);
  private readonly toast = inject(ToastService);
  private readonly invitations = inject(InvitationsApi);

  protected readonly plan = computed(() => this.api.byToken(this.token()));
  protected readonly daysLeft = computed(() =>
    daysBetween(todayIso(), this.plan()?.date ?? todayIso()),
  );
  /** The "sent" header only right after sending, not on a later visit. */
  protected readonly justSent = computed(() =>
    this.rows().every((r) => r.status.group === 'waiting'),
  );
  protected readonly maskedPhone = computed(() => {
    const d = (this.plan()?.parentPhone ?? '').replace(/\D/g, '');
    return d ? `0${d.slice(0, 2)} ••• ${d.slice(-4, -2)} ${d.slice(-2)}` : '';
  });

  protected readonly rows = computed<Row[]>(() => {
    const plan = this.plan();
    if (!plan) return [];
    const order = PLAN_SECTIONS.map((s) => s.category);
    return this.store
      .inquiries()
      .filter((q) => q.planId === plan.id)
      .map((q) => {
        const provider = this.store.providers().find((p) => p.id === q.providerId)!;
        return {
          inquiry: q,
          provider,
          category: PLAN_SECTIONS.find((s) => s.category === provider.category)?.label ?? '',
          status: planStatus(q),
          detail: this.detail(q, provider),
        };
      })
      .sort((a, b) => order.indexOf(a.provider.category) - order.indexOf(b.provider.category));
  });

  /** The venue that said yes first. */
  protected readonly chosen = computed(() =>
    this.rows().find(
      (r) =>
        r.provider.category === 'venue' &&
        (r.status.group === 'deposit' || r.status.group === 'confirmed'),
    ),
  );
  protected readonly otherVenues = computed(() =>
    this.rows().filter(
      (r) =>
        r.provider.category === 'venue' &&
        r !== this.chosen() &&
        (r.status.group === 'waiting' || r.status.group === 'deposit'),
    ),
  );

  protected readonly counts = computed(() => {
    const n = (g: PlanStatus['group']) => this.rows().filter((r) => r.status.group === g).length;
    return [
      { label: 'potvrđeno', count: n('confirmed') },
      { label: 'čeka kaparu', count: n('deposit') },
      { label: 'čeka odgovor', count: n('waiting') },
      { label: 'odbijeno', count: n('declined') },
    ];
  });

  protected readonly total = computed(() => {
    const live = this.rows().filter(
      (r) => r.status.group !== 'declined' && r.status.group !== 'cancelled',
    );
    const venues = live.filter((r) => r.provider.category === 'venue');
    const rest = live
      .filter((r) => r.provider.category !== 'venue')
      .reduce((s, r) => s + r.inquiry.total, 0);
    const chosen = this.chosen();
    if (chosen) return formatDin(rest + chosen.inquiry.total);
    if (!venues.length) return formatDin(rest);
    const t = venues.map((v) => v.inquiry.total);
    const min = Math.min(...t) + rest;
    const max = Math.max(...t) + rest;
    return min === max ? formatDin(min) : `${formatDin(min)} – ${formatDin(max)}`;
  });

  /** Once the venue is confirmed, the guest count changes for the whole party at once. */
  protected readonly changeLink = computed(() => {
    const v = this.rows().find(
      (r) => r.provider.category === 'venue' && r.inquiry.status === 'DepositPaid',
    );
    return v && this.daysLeft() >= 0 ? ['/pracenje', v.inquiry.token, 'izmena'] : undefined;
  });

  protected readonly invitation = computed(() => {
    const venue = this.rows().find((r) => r.provider.category === 'venue');
    return venue ? this.invitations.byInquiry().get(venue.inquiry.id) : undefined;
  });
  protected readonly rsvpLine = computed(() => {
    const inv = this.invitation();
    if (!inv) return '';
    const c = rsvpCounts(inv);
    return `Dolaze ${c.kids} dece · ${c.adults} odraslih${c.waiting ? ` · ${c.waiting} porodica nije odgovorilo` : ''}`;
  });

  protected long = formatDayLong;
  protected range = formatTimeRange;

  protected choose(c: Row) {
    const n = this.otherVenues().length;
    this.api.chooseVenue(this.plan()!, c.inquiry.id);
    this.toast.show(
      `${n === 1 ? 'Ostali upit je otkazan' : `Otkazano ${n} upita`}. Ostajete kod ${c.provider.name}.`,
    );
  }

  private detail(q: Inquiry, p: Provider): string {
    const amount =
      p.category === 'catering'
        ? `${q.kidsPortions ?? q.kids} dečjih${q.adultPortions ? ` + ${q.adultPortions} za odrasle` : ''}`
        : p.category === 'cake'
          ? `Torta ${String(q.kg ?? 2).replace('.', ',')} kg`
          : '';
    switch (planStatus(q).group) {
      case 'waiting':
        return `Poslato ${formatAgo(q.createdAt)} · odgovor do ${formatShort(q.respondBy.slice(0, 10))} u ${formatClock(q.respondBy)}`;
      case 'deposit':
        return [
          amount,
          `Kapara ${formatDin(q.deposit)} do ${formatShort(q.depositDueAt ?? todayIso())} · račun ili gotovina`,
        ]
          .filter(Boolean)
          .join(' · ');
      case 'confirmed':
        return [
          amount || p.address,
          q.deposit ? `kapara ${formatDin(q.deposit)} uplaćena` : 'bez kapare',
        ]
          .filter(Boolean)
          .join(' · ');
      case 'declined':
        return q.declineReason ?? 'Ponuđač nije mogao da prihvati';
      default:
        return 'Otkazano — ništa se ne plaća';
    }
  }
}
