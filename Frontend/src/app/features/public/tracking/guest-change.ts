import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { DemoStore } from '../../../demo/demo-store';
import { InquiriesApi } from '../../../core/api/inquiries-api';
import { ChangeApi } from '../../../core/api/change-api';
import { Inquiry, Provider } from '../../../core/models';
import { PLAN_SECTIONS } from '../../../core/domain/plan';
import {
  ChangeOverrides,
  changeRow,
  ChangeRow,
  deltaText,
} from '../../../core/domain/guest-change';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { Counter } from '../../../shared/ui/form/counter';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import {
  formatClock,
  formatDayLong,
  formatDayMonth,
  formatRelativeDay,
  todayIso,
} from '../../../shared/util/dates';

interface AnswerView {
  inquiry: Inquiry;
  provider: Provider;
  category: string;
  badge: string;
  tone: BadgeTone;
  detail: string;
}

/** /pracenje/:token/izmena — fewer or more guests, sent to every provider of the party at once. */
@Component({
  selector: 'app-guest-change',
  imports: [RouterLink, NgTemplateOutlet, Icon, Badge, Counter, EmptyState],
  templateUrl: './guest-change.html',
})
export class GuestChange {
  readonly token = input.required<string>();
  /** Prefilled from the guest list: the confirmed numbers. */
  readonly deca = input<string>();
  readonly odrasli = input<string>();

  private readonly store = inject(DemoStore);
  private readonly inquiries = inject(InquiriesApi);
  private readonly api = inject(ChangeApi);
  private readonly toast = inject(ToastService);

  protected readonly today = todayIso();
  protected readonly inquiry = computed(() => this.inquiries.byToken(this.token()));
  protected readonly bookings = computed(() => {
    const q = this.inquiry();
    if (!q) return [];
    const order = PLAN_SECTIONS.map((s) => s.category);
    return this.api
      .bookingsFor(q)
      .sort(
        (a, b) =>
          order.indexOf(this.provider(a).category) - order.indexOf(this.provider(b).category),
      );
  });
  protected readonly venue = computed(
    () => this.bookings().find((b) => this.provider(b).category === 'venue') ?? this.inquiry(),
  );
  protected readonly backLink = computed(() => {
    const q = this.inquiry();
    const plan = this.store.plans().find((p) => p.id === q?.planId);
    return plan ? ['/plan', plan.token] : ['/pracenje', this.token()];
  });

  protected readonly kids = linkedSignal(() => Number(this.deca()) || (this.venue()?.kids ?? 0));
  protected readonly adults = linkedSignal(() =>
    this.odrasli() !== undefined ? Number(this.odrasli()) : (this.venue()?.adults ?? 0),
  );
  protected readonly overrides = signal<Record<string, ChangeOverrides>>({});
  protected readonly sending = signal(false);
  protected readonly newRequest = signal(false);

  /** The latest request across the party, answered or not. */
  private readonly latest = computed(() => {
    const at = this.bookings()
      .map((b) => b.changeRequest?.requestedAt ?? '')
      .sort()
      .at(-1);
    return at ? this.bookings().filter((b) => b.changeRequest?.requestedAt === at) : [];
  });
  protected readonly waiting = computed(() =>
    this.latest().some((b) => b.changeRequest?.status === 'pending'),
  );
  protected readonly answered = computed(
    () =>
      !this.waiting() &&
      !this.newRequest() &&
      this.latest().some((b) => b.changeRequest?.answeredAt),
  );
  protected readonly view = computed<'form' | 'waiting' | 'result'>(() =>
    this.waiting() ? 'waiting' : this.answered() ? 'result' : 'form',
  );

  protected readonly rows = computed<ChangeRow[]>(() =>
    this.bookings().map((b) =>
      changeRow(
        b,
        this.provider(b),
        this.kids(),
        this.adults(),
        this.today,
        this.overrides()[b.id],
      ),
    ),
  );
  protected readonly changed = computed(
    () => this.kids() !== this.venue()?.kids || this.adults() !== this.venue()?.adults,
  );
  protected readonly totals = computed(() => {
    const from = this.rows().reduce((s, r) => s + r.totalFrom, 0);
    const to = this.rows().reduce((s, r) => s + r.totalTo, 0);
    const inRequest = this.rows().filter((r) => r.mode === 'request' && r.totalTo !== r.totalFrom);
    return { from, to, delta: to - from, count: inRequest.length };
  });
  protected readonly deadlines = computed(() =>
    this.rows()
      .filter((r) => r.provider.category === 'catering' || r.provider.category === 'cake')
      .map((r) => {
        const what = r.provider.category === 'cake' ? 'torta' : 'ketering';
        return r.deadline >= this.today
          ? `${what} ${r.deadline === this.today ? 'do danas' : 'do ' + formatDayMonth(r.deadline)}`
          : `${what} je istekla ${formatDayMonth(r.deadline)}`;
      })
      .join(', '),
  );

  /** Old and new numbers of the latest request, for the waiting view. */
  protected readonly requestSummary = computed(() => {
    const cr = this.latest()[0]?.changeRequest;
    if (!cr) return undefined;
    return {
      from: `${cr.kidsFrom} dece · ${cr.adultsFrom ?? 0} odraslih`,
      to: `${cr.kidsTo} dece · ${cr.adultsTo ?? 0} odraslih`,
      sent: `${formatRelativeDay(cr.requestedAt.slice(0, 10), this.today)} u ${formatClock(cr.requestedAt)}`,
    };
  });

  protected readonly answers = computed<AnswerView[]>(() =>
    this.bookings().map((b) => {
      const p = this.provider(b);
      const cr = b.changeRequest;
      const category = this.categoryLabel(p);
      const base = { inquiry: b, provider: p, category };
      if (!cr || cr.requestedAt !== this.latest()[0]?.changeRequest?.requestedAt) {
        return {
          ...base,
          badge: 'Potvrđeno',
          tone: 'success',
          detail: 'rok za izmenu je prošao — nije u zahtevu',
        };
      }
      if (cr.noticeOnly) {
        return {
          ...base,
          badge: 'Obavešten',
          tone: 'neutral',
          detail: 'o novom broju dece · cena ista',
        };
      }
      if (cr.status === 'pending') {
        return {
          ...base,
          badge: 'Izmena čeka odgovor',
          tone: 'info',
          detail: `${this.amountLine(b, cr.kidsTo, cr.kidsPortionsTo, cr.adultPortionsTo)} · ${formatDin(b.total)} → ${formatDin(cr.totalTo ?? b.total)}`,
        };
      }
      if (cr.status === 'accepted') {
        return {
          ...base,
          badge: cr.closed && cr.proposal ? 'Predlog prihvaćen' : 'Izmena prihvaćena',
          tone: 'success',
          detail: `nova cena ${formatDin(b.total)} · ${deltaText(cr.priceDelta)}`,
        };
      }
      return {
        ...base,
        badge: cr.closed
          ? cr.proposal && b.total === cr.proposal.total
            ? 'Predlog prihvaćen'
            : 'Ostaje staro'
          : 'Izmena odbijena',
        tone: cr.closed ? 'success' : 'danger',
        detail: cr.closed ? `${formatDin(b.total)}` : (cr.reason ?? ''),
      };
    }),
  );
  protected readonly resultTitle = computed(() => {
    const live = this.latest().filter((b) => !b.changeRequest?.noticeOnly);
    const yes = live.filter((b) => b.changeRequest?.status === 'accepted').length;
    if (yes === live.length) return 'Izmena je prihvaćena';
    return yes ? 'Izmena je delimično prihvaćena' : 'Izmena nije prihvaćena';
  });
  protected readonly resultText = computed(() => {
    const live = this.latest().filter((b) => !b.changeRequest?.noticeOnly);
    const yes = live.filter((b) => b.changeRequest?.status === 'accepted');
    const no = live.filter((b) => b.changeRequest?.status === 'declined');
    const parts: string[] = [];
    if (yes.length)
      parts.push(
        `${yes.map((b) => this.provider(b).name).join(' i ')} ${yes.length === 1 ? 'je prihvatio' : 'su prihvatili'}.`,
      );
    for (const b of no) {
      parts.push(
        `${this.provider(b).name} je odbio${b.changeRequest?.proposal ? ' i predložio drugo rešenje' : ''}.`,
      );
    }
    return parts.join(' ');
  });
  protected readonly totalNow = computed(() => this.bookings().reduce((s, b) => s + b.total, 0));
  protected readonly totalBefore = computed(() =>
    this.bookings().reduce((s, b) => {
      const cr = b.changeRequest;
      const changed =
        cr && (cr.status === 'accepted' || (cr.closed && cr.proposal?.total === b.total));
      return s + (changed ? b.total - cr!.priceDelta : b.total);
    }, 0),
  );

  protected din = formatDin;
  protected delta = deltaText;
  protected range = formatTimeRange;
  protected long = formatDayLong;
  protected dayMonth = formatDayMonth;
  protected clock = formatClock;

  protected provider(q: Inquiry): Provider {
    return this.store.providers().find((p) => p.id === q.providerId)!;
  }

  protected categoryLabel(p: Provider): string {
    return PLAN_SECTIONS.find((s) => s.category === p.category)?.label ?? '';
  }

  protected tel(p: Provider) {
    return 'tel:' + p.phone.replace(/\s/g, '');
  }

  protected setPortions(r: ChangeRow, kidsPortions: number, adultPortions: number) {
    this.overrides.update((o) => ({ ...o, [r.inquiry.id]: { kidsPortions, adultPortions } }));
  }

  protected setKids(n: number) {
    this.kids.set(n);
    this.overrides.set({});
  }

  protected setAdults(n: number) {
    this.adults.set(n);
    this.overrides.set({});
  }

  protected async submit() {
    this.sending.set(true);
    await this.api.submit(this.rows(), this.kids(), this.adults());
    this.sending.set(false);
    this.newRequest.set(false);
    this.overrides.set({});
    window.scrollTo({ top: 0 });
    this.toast.show('Zahtev je poslat. Javljamo vam SMS-om kad odgovore.');
  }

  protected withdraw() {
    this.api.withdraw(this.latest());
    this.toast.show('Zahtev je povučen. Sve ostaje kao što je bilo.');
  }

  protected acceptProposal(q: Inquiry) {
    this.api.acceptProposal(q.id);
    this.toast.show(`Predlog je prihvaćen. ${this.provider(q).name} je obavešten.`);
  }

  protected keepOld(q: Inquiry) {
    this.api.keepOld(q.id);
    this.toast.show('Porudžbina ostaje kakva je bila.');
  }

  protected startNew() {
    this.newRequest.set(true);
    this.kids.set(this.venue()?.kids ?? 0);
    this.adults.set(this.venue()?.adults ?? 0);
  }

  private amountLine(q: Inquiry, kids: number, kidsPortions?: number, adultPortions?: number) {
    const p = this.provider(q);
    if (p.category === 'catering') {
      return `Porcije ${q.kidsPortions ?? q.kids}+${q.adultPortions ?? 0} → ${kidsPortions ?? kids}+${adultPortions ?? 0}`;
    }
    return `${q.kids} → ${kids} dece`;
  }
}
