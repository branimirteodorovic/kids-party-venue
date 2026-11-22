import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { InquiriesApi } from '../../../core/api/inquiries-api';
import { InvitationsApi } from '../../../core/api/invitations-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Chip } from '../../../shared/ui/chip/chip';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { BadgeTone } from '../../../shared/ui/badge/badge';
import { InquiryStatus } from '../../../shared/domain/inquiry-status';
import { packageOf } from '../../../core/domain/pricing';
import { freeSlots } from '../../../core/domain/availability';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import {
  addDays,
  daysBetween,
  formatClock,
  formatDayLong,
  formatDayMonth,
  formatOn,
  formatShort,
  formatUntil,
  formatWeekdayDayMonth,
  todayIso,
  dateOf,
  weekdayName,
} from '../../../shared/util/dates';
import { bankAccount, partyTitle } from './party-text';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { PartyPhotos } from './party-photos';

interface StatusView {
  tone: BadgeTone;
  icon: string;
  badge: string;
  box: string;
  border: string;
}

const STATUS_VIEW: Partial<Record<InquiryStatus, StatusView>> & { default: StatusView } = {
  New: {
    tone: 'info',
    icon: 'mail',
    badge: 'Upit poslat',
    box: 'bg-info-bg',
    border: 'border-info-border',
  },
  Seen: {
    tone: 'info',
    icon: 'eye',
    badge: 'Vlasnik je pročitao upit',
    box: 'bg-info-bg',
    border: 'border-info-border',
  },
  AwaitingDeposit: {
    tone: 'warning',
    icon: 'hourglass',
    badge: 'Prihvaćeno · čeka se kapara',
    box: 'bg-warning-bg',
    border: 'border-warning-border',
  },
  DepositPaid: {
    tone: 'success',
    icon: 'circle-check',
    badge: 'Potvrđeno',
    box: 'bg-success-bg',
    border: 'border-success-border',
  },
  PaidInFull: {
    tone: 'paid',
    icon: 'banknote',
    badge: 'Plaćeno u celosti',
    box: 'bg-paid-bg',
    border: 'border-paid-border',
  },
  Completed: {
    tone: 'completed',
    icon: 'flag',
    badge: 'Održano',
    box: 'bg-completed-bg',
    border: 'border-completed-border',
  },
  CancelledRefunded: {
    tone: 'refunded',
    icon: 'undo-2',
    badge: 'Otkazano · kapara vraćena',
    box: 'bg-refunded-bg',
    border: 'border-refunded-border',
  },
  CancelledForfeited: {
    tone: 'danger',
    icon: 'circle-x',
    badge: 'Otkazano · kapara zadržana',
    box: 'bg-danger-bg',
    border: 'border-danger-border',
  },
  Declined: {
    tone: 'muted',
    icon: 'circle-minus',
    badge: 'Odbijeno',
    box: 'bg-surface-muted',
    border: 'border-border',
  },
  Expired: {
    tone: 'muted',
    icon: 'clock',
    badge: 'Isteklo',
    box: 'bg-surface-muted',
    border: 'border-border',
  },
  default: {
    tone: 'muted',
    icon: 'archive',
    badge: 'Otkazano',
    box: 'bg-surface-muted',
    border: 'border-border',
  },
};

const BADGE_CLASSES: Record<string, string> = {
  info: 'border-info-border text-info-fg',
  warning: 'border-warning-border text-warning-fg',
  success: 'border-success-border text-success-fg',
  paid: 'border-paid-border text-paid-fg',
  completed: 'border-completed-border text-completed-fg',
  refunded: 'border-refunded-border text-refunded-fg',
  danger: 'border-danger-border text-danger-fg',
  muted: 'border-dashed border-border-input text-text-muted',
};

/** /pracenje/:token — the parent's view of one inquiry, without an account. */
@Component({
  selector: 'app-tracking',
  imports: [RouterLink, Icon, Sheet, Chip, EmptyState, OfferBadge, PartyPhotos],
  templateUrl: './tracking.html',
})
export class Tracking {
  readonly token = input.required<string>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(InquiriesApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly invitations = inject(InvitationsApi);

  protected readonly cancelOpen = signal(false);
  protected readonly cancelReason = signal<string | undefined>(undefined);
  protected readonly draft = signal('');
  protected readonly paymentOpen = signal(false);

  protected readonly inquiry = computed(() =>
    this.store.inquiries().find((i) => i.token === this.token()),
  );
  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.id === this.inquiry()?.providerId),
  );
  protected readonly view = computed(
    () => STATUS_VIEW[this.inquiry()?.status ?? 'New'] ?? STATUS_VIEW.default,
  );
  protected readonly badgeClass = computed(
    () => BADGE_CLASSES[this.view().tone] ?? BADGE_CLASSES['muted'],
  );
  protected readonly title = computed(() => {
    const q = this.inquiry();
    return q ? partyTitle(q.childName, q.childAge) : '';
  });
  protected readonly pkg = computed(() => {
    const q = this.inquiry();
    const p = this.provider();
    return q && p ? packageOf(p, q.packageId) : undefined;
  });
  protected readonly packageName = computed(() => {
    const q = this.inquiry();
    const pkg = this.pkg();
    const variant = pkg?.variants?.find((v) => v.id === q?.variantId);
    return [pkg?.name, variant?.name, q?.activity].filter(Boolean).join(' · ');
  });
  protected readonly account = computed(() => bankAccount(this.provider()?.id ?? ''));
  protected readonly today = todayIso();
  protected readonly daysToParty = computed(() =>
    daysBetween(this.today, this.inquiry()?.date ?? this.today),
  );
  protected readonly freeCancelUntil = computed(() => {
    const q = this.inquiry();
    const p = this.provider();
    return q && p ? addDays(q.date, -p.deposit.freeCancelDays) : this.today;
  });
  protected readonly changeKidsUntil = computed(() => {
    const q = this.inquiry();
    const p = this.provider();
    return q && p ? addDays(q.date, -p.deposit.changeKidsDays) : this.today;
  });
  protected readonly canCancelFree = computed(() => this.today <= this.freeCancelUntil());
  /** Confirmed venue bookings get a digital invitation for the guests. */
  protected readonly canInvite = computed(() => {
    const q = this.inquiry();
    const p = this.store.providers().find((x) => x.id === q?.providerId);
    return (
      !!q &&
      p?.category === 'venue' &&
      (q.status === 'DepositPaid' || q.status === 'PaidInFull') &&
      q.date >= todayIso()
    );
  });
  protected readonly invitation = computed(() =>
    this.invitations.byInquiry().get(this.inquiry()?.id ?? ''),
  );
  protected readonly cancellable = computed(() =>
    ['New', 'Seen', 'AwaitingDeposit', 'DepositPaid', 'PaidInFull'].includes(
      this.inquiry()?.status ?? '',
    ),
  );
  protected readonly depositLeft = computed(() => {
    const due = this.inquiry()?.depositDueAt;
    if (!due) return undefined;
    const ms = new Date(due).getTime() - Date.now();
    if (ms <= 0) return { text: 'Rok je istekao', pct: 100 };
    const hours = Math.floor(ms / 3_600_000);
    const days = Math.floor(hours / 24);
    const total = (this.provider()?.deposit.dueDays ?? 3) * 24;
    return {
      text:
        days > 0
          ? `Još ${days} ${days === 1 ? 'dan' : 'dana'} i ${hours % 24} ${hours % 24 === 1 ? 'sat' : 'sati'}`
          : `Još ${hours} sati`,
      pct: Math.min(100, Math.max(4, Math.round(100 - (hours / total) * 100))),
    };
  });

  protected readonly timeline = computed(() => {
    const q = this.inquiry();
    if (!q) return [];
    const done = (s: string | undefined) => !!s;
    const steps = [
      { label: 'Upit poslat', when: this.stamp(q.createdAt), state: 'done' as const },
      {
        label:
          q.status === 'Declined'
            ? 'Odbijen'
            : q.status === 'Expired'
              ? 'Istekao bez odgovora'
              : 'Prihvaćen',
        when: q.acceptedAt
          ? this.stamp(q.acceptedAt)
          : q.status === 'New' || q.status === 'Seen'
            ? `odgovor do ${this.stamp(q.respondBy)}`
            : '',
        state: done(q.acceptedAt)
          ? ('done' as const)
          : q.status === 'New' || q.status === 'Seen'
            ? ('now' as const)
            : ('todo' as const),
      },
      {
        label: 'Kapara uplaćena',
        when: q.depositPaidAt
          ? this.stamp(q.depositPaidAt)
          : q.depositDueAt
            ? `rok: ${this.stamp(q.depositDueAt)}`
            : '',
        state: done(q.depositPaidAt)
          ? ('done' as const)
          : q.status === 'AwaitingDeposit'
            ? ('now' as const)
            : ('todo' as const),
      },
      {
        label: 'Proslava',
        when: `${formatShort(q.date)} u ${q.start}`,
        state: q.status === 'Completed' ? ('done' as const) : ('todo' as const),
      },
    ];
    return steps;
  });

  /** Free venues at the same time, for "Odbijeno" and "Isteklo". */
  protected readonly alternatives = computed(() => {
    const q = this.inquiry();
    const p = this.provider();
    if (!q || !p) return [];
    const data = this.store.availability();
    return this.store
      .providers()
      .filter(
        (x) =>
          x.id !== p.id &&
          x.category === 'venue' &&
          x.status === 'published' &&
          x.cityId === p.cityId &&
          x.kidsCapacity >= q.kids,
      )
      .filter((x) => freeSlots(x, q.date, data).some((s) => s.start === q.start))
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 2);
  });

  protected din = formatDin;
  protected range = formatTimeRange;
  protected short = formatShort;
  protected long = formatDayLong;
  protected weekdayDate = formatWeekdayDayMonth;
  protected until = formatUntil;
  protected dayMonth = formatDayMonth;
  protected weekday = weekdayName;
  protected on = formatOn;
  protected dayOf = dateOf;

  protected stamp(ts: string): string {
    return `${formatShort(dateOf(ts))} u ${formatClock(ts)}`;
  }

  protected clock(ts: string) {
    return formatClock(ts);
  }

  protected messageDay(ts: string) {
    return formatShort(dateOf(ts));
  }

  protected copy(text: string) {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    this.toast.show('Kopirano.');
  }

  protected notifyPaid() {
    const q = this.inquiry();
    if (!q) return;
    this.api.notifyPayment(q.id);
    this.toast.show('Javili smo rođendaonici. Potvrdiće kad vidi uplatu.');
  }

  protected send() {
    const q = this.inquiry();
    const text = this.draft().trim();
    if (!q || !text) return;
    this.api.sendMessage(q.id, text, 'parent');
    this.draft.set('');
  }

  protected cancel() {
    const q = this.inquiry();
    if (!q) return;
    this.api.cancel(q.id, this.today);
    this.cancelOpen.set(false);
    this.toast.show('Proslava je otkazana. Rođendaonica je obaveštena.');
  }

  protected sendSame(slug: string) {
    const q = this.inquiry();
    if (!q) return;
    this.router.navigate(['/upit', slug], {
      queryParams: { datum: q.date, termin: q.start, deca: q.kids, odrasli: q.adults },
    });
  }

  /** "Dodaj u kalendar": downloads an .ics file. */
  protected addToCalendar() {
    const q = this.inquiry();
    const p = this.provider();
    if (!q || !p) return;
    const d = q.date.replace(/-/g, '');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      `DTSTART:${d}T${q.start.replace(':', '')}00`,
      `DTEND:${d}T${q.end.replace(':', '')}00`,
      `SUMMARY:${this.title()} · ${p.name}`,
      `LOCATION:${p.address}, ${p.area}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'proslava.ics';
    a.click();
    URL.revokeObjectURL(url);
  }
}
