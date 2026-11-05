import { computed, inject, Injectable } from '@angular/core';
import { DemoStore, delay, newId } from '../../demo/demo-store';
import { SessionService } from '../session';
import { PlanId, Subscription } from '../models';
import { addDays, todayIso } from '../../shared/util/dates';

export const PLAN_PRICE: Record<PlanId, number> = {
  free: 0,
  trial: 0,
  'pro-monthly': 1500,
  'pro-yearly': 15000,
};
export const PLAN_LABEL: Record<PlanId, string> = {
  free: 'Besplatni',
  trial: 'Pro — probni period',
  'pro-monthly': 'Pro mesečni',
  'pro-yearly': 'Pro godišnji',
};

export type CardResult = { ok: true } | { ok: false };

/** The owner's subscription. Payments are simulated: card 4000 0000 0000 0002 is always declined. */
@Injectable({ providedIn: 'root' })
export class SubscriptionApi {
  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);

  readonly current = computed<Subscription>(
    () =>
      this.store.subscriptions().find((s) => s.ownerId === this.session.owner().id) ?? {
        ownerId: this.session.owner().id,
        plan: 'free',
        until: todayIso(),
        autoRenew: false,
        invoices: [],
      },
  );

  private change(recipe: (s: Subscription) => void) {
    this.store.update((st) => {
      let sub = st.subscriptions.find((x) => x.ownerId === this.session.owner().id);
      if (!sub) {
        sub = {
          ownerId: this.session.owner().id,
          plan: 'free',
          until: todayIso(),
          autoRenew: false,
          invoices: [],
        };
        st.subscriptions.push(sub);
      }
      recipe(sub);
    });
  }

  async payByCard(plan: PlanId, card: { number: string; expires: string }): Promise<CardResult> {
    await delay(null, 1400);
    const digits = card.number.replace(/\D/g, '');
    if (digits.endsWith('0002')) return { ok: false };
    const months = plan === 'pro-yearly' ? 12 : 1;
    this.change((s) => {
      const from = s.until > todayIso() ? s.until : todayIso();
      const until = addDays(from, months === 12 ? 365 : 31);
      const open = s.invoices.find((i) => i.status !== 'paid');
      if (open) {
        open.status = 'paid';
        open.paidOn = todayIso();
        open.method = 'card';
        open.amount = PLAN_PRICE[plan];
        open.plan = plan;
      } else {
        s.invoices.unshift({
          id: newId('inv'),
          number: `R-2026-${1400 + s.invoices.length}`,
          date: todayIso(),
          amount: PLAN_PRICE[plan],
          status: 'paid',
          plan,
          period: months === 12 ? '12 meseci' : 'sledeći mesec',
          paidOn: todayIso(),
          method: 'card',
        });
      }
      s.plan = plan;
      s.until = until;
      s.overdue = false;
      s.autoRenew = true;
      s.card = { brand: 'Visa', last4: digits.slice(-4), expires: card.expires };
    });
    return { ok: true };
  }

  setAutoRenew(on: boolean) {
    this.change((s) => (s.autoRenew = on));
  }

  removeCard() {
    this.change((s) => {
      s.card = undefined;
      s.autoRenew = false;
    });
  }

  /** Demo only: show the other plan states in front of a customer. */
  demoState(state: 'active' | 'trial' | 'overdue' | 'free' | 'yearly') {
    this.change((s) => {
      s.overdue = state === 'overdue';
      s.plan =
        state === 'trial'
          ? 'trial'
          : state === 'free'
            ? 'free'
            : state === 'yearly'
              ? 'pro-yearly'
              : 'pro-monthly';
      s.until =
        state === 'yearly'
          ? addDays(todayIso(), 365)
          : state === 'trial'
            ? addDays(todayIso(), 21)
            : state === 'overdue'
              ? addDays(todayIso(), -3)
              : addDays(todayIso(), 25);
    });
  }
}
