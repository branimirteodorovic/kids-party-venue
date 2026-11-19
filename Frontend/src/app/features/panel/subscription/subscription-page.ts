import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PLAN_LABEL, PLAN_PRICE, SubscriptionApi } from '../../../core/api/subscription-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { Toggle } from '../../../shared/ui/form/toggle';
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

const FEATURES = [
  { label: 'Profil sa slikama, paketima i cenama', free: true },
  { label: 'Upiti od roditelja', free: true },
  { label: 'Kalendar i slobodni termini u pretrazi', free: true },
  { label: 'Last minute i posebne ponude', free: false },
  { label: 'Kalendar za vaš sajt', free: false },
  { label: 'Statistika: koliko vas gleda i šalje upite', free: false },
  { label: 'Predlozi za poboljšanje profila', free: false },
  { label: 'Bolja pozicija u pretrazi', free: false },
];

/** /panel/pretplata — the plan, how to pay, invoices. The profile is never deleted. */
@Component({
  selector: 'app-subscription-page',
  imports: [RouterLink, Icon, Badge, Toggle, Chip],
  templateUrl: './subscription-page.html',
})
export class SubscriptionPage {
  protected readonly api = inject(SubscriptionApi);
  private readonly toast = inject(ToastService);

  protected readonly sub = this.api.current;
  protected readonly today = todayIso();
  protected readonly features = FEATURES;
  protected readonly proFeatures = FEATURES.filter((f) => !f.free).map(
    (f) => f.label.split(':')[0],
  );
  protected readonly promo = signal('');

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
          line: `Aktivan do ${formatDayMonthGenitive(s.until)}${s.plan === 'pro-yearly' ? ' ' + s.until.slice(0, 4) + '.' : ''}.`,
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

  protected toggleAuto(on: boolean) {
    this.api.setAutoRenew(on);
    this.toast.show(
      on ? 'Automatsko produženje je uključeno.' : 'Automatsko produženje je isključeno.',
      {
        undo: () => this.api.setAutoRenew(!on),
      },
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
