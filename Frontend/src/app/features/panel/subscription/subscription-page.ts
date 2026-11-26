import { afterNextRender, Component, computed, inject, Injector, signal } from '@angular/core';
import { PLAN_LABEL, PLAN_PRICE, SubscriptionApi } from '../../../core/api/subscription-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Chip } from '../../../shared/ui/chip/chip';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDin } from '../../../shared/util/format';
import {
  addDays,
  daysBetween,
  formatDayMonthGenitive,
  formatShort,
  todayIso,
} from '../../../shared/util/dates';
import { chance } from '../../../demo/seed/random';
import { Invoice, PlanId } from '../../../core/models';

const FEATURES = [
  { label: 'Profil sa slikama, paketima i cenama', free: true },
  { label: 'Upiti od roditelja', free: true },
  { label: 'Kalendar i slobodni termini u pretrazi', free: true },
  { label: 'Last minute i posebne ponude', free: false },
  { label: 'Kalendar za vaš sajt', free: false },
  { label: 'Statistika: koliko vas gleda i šalje upite', free: false },
  { label: 'Predlozi za poboljšanje profila', free: false, paidOnly: true },
  { label: 'Bolja pozicija u pretrazi', free: false },
];

/** /panel/pretplata — the plan, how to pay, invoices. The profile is never deleted. */
@Component({
  selector: 'app-subscription-page',
  imports: [Icon, Badge, Chip, Sheet],
  templateUrl: './subscription-page.html',
})
export class SubscriptionPage {
  protected readonly api = inject(SubscriptionApi);
  private readonly toast = inject(ToastService);

  protected readonly sub = this.api.current;
  protected readonly today = todayIso();
  protected readonly features = FEATURES;
  /** The trial has every Pro feature except profile suggestions. */
  protected readonly proFeatures = computed(() =>
    FEATURES.filter((f) => !f.free && !(f.paidOnly && this.sub().plan === 'trial')).map(
      (f) => f.label.split(':')[0],
    ),
  );
  protected readonly promo = signal('');
  private readonly injector = inject(Injector);

  // Plan choice
  protected readonly plansOpen = signal(false);
  protected readonly choice = signal<PlanId>('pro-monthly');
  protected readonly plans: { id: PlanId; note: string }[] = [
    { id: 'pro-monthly', note: 'Faktura stiže svakog meseca. Otkazujete kad hoćete.' },
    { id: 'pro-yearly', note: 'Jedna faktura za 12 meseci — dva meseca gratis.' },
  ];
  /** When the chosen plan starts, said in the sheet. */
  protected readonly startNote = computed(() => {
    const s = this.sub();
    if (s.plan === 'free') return 'Pro se uključuje čim uplata stigne.';
    if (s.plan === 'trial')
      return `Pro se nastavlja posle probe, od ${formatDayMonthGenitive(s.until)}.`;
    return `Godišnji plan počinje ${formatDayMonthGenitive(s.until)}, kad istekne mesečni.`;
  });
  protected readonly primary =
    'flex h-14 flex-1 items-center justify-center rounded-[14px] bg-primary-600 px-5 font-bold text-white hover:bg-primary-700';
  protected readonly secondary =
    'flex h-14 flex-1 items-center justify-center rounded-[14px] border-2 border-primary-200 bg-surface px-5 font-bold text-primary-700 hover:bg-primary-50';

  protected readonly isPro = computed(() => this.sub().plan !== 'free');
  protected readonly daysLeft = computed(() => daysBetween(this.today, this.sub().until));
  protected readonly openInvoice = computed(() =>
    this.sub().invoices.find((i) => i.status !== 'paid'),
  );
  protected readonly state = computed<{
    badge: string;
    tone: BadgeTone;
    line: string;
    box: string;
  }>(() => {
    const s = this.sub();
    if (s.overdue) {
      return {
        badge: 'Kasni plaćanje',
        tone: 'danger',
        box: 'border-danger-border bg-danger-bg',
        line: `Kasni plaćanje — profil prelazi na besplatni plan za 7 dana.`,
      };
    }
    switch (s.plan) {
      case 'trial':
        return {
          badge: 'Probni period',
          tone: 'info',
          box: 'border-info-border bg-info-bg',
          line: `Probni period do ${formatDayMonthGenitive(s.until)}.`,
        };
      case 'free':
        return {
          badge: 'Besplatni plan',
          tone: 'neutral',
          box: 'border-border bg-surface',
          line: 'Profil je objavljen i roditelji vam šalju upite.',
        };
      default:
        return {
          badge: 'Aktivan',
          tone: this.daysLeft() <= 7 ? 'warning' : 'success',
          box:
            this.daysLeft() <= 7
              ? 'border-warning-border bg-warning-bg'
              : 'border-success-border bg-success-bg',
          line: `Aktivan do ${formatDayMonthGenitive(s.until)}${s.plan === 'pro-yearly' ? ' ' + s.until.slice(0, 4) + '.' : '.'}`,
        };
    }
  });

  /** A believable IPS code: a deterministic grid of squares. */
  protected readonly qr = computed(() => {
    const cells: { x: number; y: number }[] = [];
    const key = this.openInvoice()?.number ?? 'pro';
    for (let y = 0; y < 25; y++) {
      for (let x = 0; x < 25; x++) {
        const finder = (x < 7 && y < 7) || (x > 17 && y < 7) || (x < 7 && y > 17);
        if (finder) {
          const fx = x > 17 ? x - 18 : x;
          const fy = y > 17 ? y - 18 : y;
          if (
            fx === 0 ||
            fx === 6 ||
            fy === 0 ||
            fy === 6 ||
            (fx > 1 && fx < 5 && fy > 1 && fy < 5)
          )
            cells.push({ x, y });
        } else if (chance(`${key}|${x}|${y}`) < 0.47) {
          cells.push({ x, y });
        }
      }
    }
    return cells;
  });

  protected din = formatDin;
  protected short = formatShort;
  protected label = PLAN_LABEL;
  protected price = PLAN_PRICE;
  protected genitive = formatDayMonthGenitive;
  protected graceUntil = computed(() => formatShort(addDays(this.sub().until, 7)));

  protected copy(text: string) {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    this.toast.show('Kopirano.');
  }

  /** Renewal invoices are issued a week before the period ends. */
  protected readonly nextInvoice = computed(() => addDays(this.sub().until, -7));

  protected due(inv: Invoice) {
    return inv.due ?? this.sub().until;
  }

  protected openPlans(plan: PlanId) {
    this.choice.set(plan);
    this.plansOpen.set(true);
  }

  protected issue() {
    const inv = this.api.choosePlan(this.choice());
    this.plansOpen.set(false);
    this.toast.show(`Faktura ${inv.number} je izdata.`);
    this.toPayment();
  }

  protected paid() {
    this.api.demoPaid();
    this.toast.show('Uplata je evidentirana.');
  }

  /** The payment details, once they are on the page. */
  protected toPayment() {
    afterNextRender(
      () =>
        document.getElementById('placanje')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      { injector: this.injector },
    );
  }

  protected applyPromo() {
    if (!this.promo().trim()) return;
    this.toast.show(
      `Kod „${this.promo().trim().toUpperCase()}“ je primenjen — popust ide na sledeću fakturu.`,
    );
    this.promo.set('');
  }

  protected pdf() {
    this.toast.show('Faktura je preuzeta (demo).');
  }
}
