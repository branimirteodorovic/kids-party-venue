import { computed, inject, Injectable } from '@angular/core';
import { DemoStore, newId } from '../../demo/demo-store';
import { SessionService } from '../session';
import { Invoice, PlanId, Subscription } from '../models';
import { addDays, todayIso } from '../../shared/util/dates';
import { nextUntil } from '../domain/admin';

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

/**
 * Profile suggestions come with a paid plan only: a trial that ends unpaid would keep every
 * improvement it already made.
 */
export function getsSuggestions(plan: PlanId | undefined): boolean {
  return plan === 'pro-monthly' || plan === 'pro-yearly';
}

/**
 * The owner's subscription. It is paid by bank transfer or IPS QR against an invoice; an admin
 * records the payment. Nothing is charged automatically.
 */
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
        invoices: [],
      },
  );

  private change(recipe: (s: Subscription) => void) {
    this.store.update((st) => {
      let sub = st.subscriptions.find((x) => x.ownerId === this.session.owner().id);
      if (!sub) {
        sub = { ownerId: this.session.owner().id, plan: 'free', until: todayIso(), invoices: [] };
        st.subscriptions.push(sub);
      }
      recipe(sub);
    });
  }

  /**
   * Choosing a plan issues its invoice; the plan starts when the payment is recorded. An unpaid
   * invoice is replaced, so there is only ever one to pay.
   */
  choosePlan(plan: PlanId): Invoice {
    let issued!: Invoice;
    this.change((s) => {
      const open = s.invoices.find((i) => i.status !== 'paid');
      const due = s.plan === 'free' ? addDays(todayIso(), 8) : s.until;
      const fields = {
        amount: PLAN_PRICE[plan],
        plan,
        period:
          plan === 'pro-yearly' ? '12 meseci' : s.plan === 'free' ? 'prvi mesec' : 'sledeći mesec',
        due,
      };
      if (open) {
        Object.assign(open, fields, { date: todayIso(), status: 'open' });
        issued = open;
      } else {
        issued = {
          id: newId('inv'),
          number: `R-2026-${1400 + s.invoices.length}`,
          date: todayIso(),
          status: 'open',
          ...fields,
        };
        s.invoices.unshift(issued);
      }
    });
    return issued;
  }

  /** Demo only: the transfer arrives and the admin records it. */
  demoPaid() {
    this.change((s) => {
      const open = s.invoices.find((i) => i.status !== 'paid');
      if (!open) return;
      s.until = nextUntil(s, open.plan);
      s.plan = open.plan;
      s.overdue = false;
      open.status = 'paid';
      open.paidOn = todayIso();
      open.method = 'transfer';
    });
  }

  /** Demo only: show the other plan states in front of a customer. */
  demoState(state: 'active' | 'trial' | 'overdue' | 'free' | 'yearly') {
    this.change((s) => {
      s.overdue = state === 'overdue';
      s.invoices = s.invoices.filter((i) => i.status === 'paid');
      if (state === 'overdue') {
        s.invoices.unshift({
          id: newId('inv'),
          number: `R-2026-${1400 + s.invoices.length}`,
          date: addDays(todayIso(), -10),
          amount: PLAN_PRICE['pro-monthly'],
          status: 'overdue',
          plan: 'pro-monthly',
          period: 'sledeći mesec',
          due: addDays(todayIso(), -3),
        });
      }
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
