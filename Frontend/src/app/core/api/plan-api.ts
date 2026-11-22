import { computed, inject, Injectable } from '@angular/core';
import { DemoStore, delay, newId } from '../../demo/demo-store';
import { Inquiry, Provider } from '../models';
import {
  adultsMenu,
  itemQuote,
  newItem,
  PartyPlan,
  PLAN_SECTIONS,
  PlanItem,
  recommendedKg,
} from '../domain/plan';
import { slotsFor } from '../domain/availability';
import { token as makeToken } from '../../demo/seed/random';
import { addDays, nextWeekday, todayIso } from '../../shared/util/dates';

export type PlanBasics = Pick<
  PartyPlan,
  'date' | 'start' | 'end' | 'kids' | 'adults' | 'childName' | 'childAge'
>;

export interface AddResult {
  added: boolean;
  /** The provider it took the place of (one caterer, one cake …). */
  replaced?: string;
  full?: boolean;
}

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

/** The parent's party plan: add providers, set the date and guests once, send all inquiries. */
@Injectable({ providedIn: 'root' })
export class PlanApi {
  private readonly store = inject(DemoStore);

  /** The plan being put together (not sent yet). */
  readonly draft = computed(() => {
    const id = this.store.session().planId;
    return this.store.plans().find((p) => p.id === id && !p.sentAt);
  });
  readonly count = computed(() => this.draft()?.items.length ?? 0);

  byToken(token: string): PartyPlan | undefined {
    return this.store.plans().find((p) => p.token === token);
  }

  has(providerId: string): boolean {
    return !!this.draft()?.items.some((i) => i.providerId === providerId);
  }

  provider(id: string): Provider {
    return this.store.providers().find((p) => p.id === id)!;
  }

  /** Starts a plan from the parent's search when there isn't one. */
  ensureDraft(from: { date?: string; kids: number; adults: number }): PartyPlan {
    const existing = this.draft();
    if (existing) return existing;
    const id = newId('plan');
    const plan: PartyPlan = {
      id,
      token: makeToken(id),
      date: from.date ?? nextWeekday(todayIso(), 5, false),
      start: '15:00',
      end: '17:00',
      kids: from.kids,
      adults: from.adults,
      childName: '',
      items: [],
      createdAt: new Date().toISOString(),
    };
    this.store.update((s) => {
      s.plans.push(plan);
      s.session.planId = id;
    });
    return plan;
  }

  /** A ready combination (from the planning assistant) replaces the plan being put together. */
  startFrom(basics: PlanBasics, items: PlanItem[]): PartyPlan {
    const id = newId('plan');
    const plan: PartyPlan = {
      id,
      token: makeToken(id),
      ...basics,
      items: structuredClone(items),
      createdAt: new Date().toISOString(),
    };
    this.store.update((s) => {
      s.plans = s.plans.filter((p) => p.sentAt || p.id !== s.session.planId);
      s.plans.push(plan);
      s.session.planId = id;
    });
    return plan;
  }

  add(providerId: string, from: { date?: string; kids: number; adults: number }): AddResult {
    const plan = this.ensureDraft(from);
    const p = this.provider(providerId);
    if (plan.items.some((i) => i.providerId === providerId)) return { added: false };
    const section = PLAN_SECTIONS.find((x) => x.category === p.category)!;
    const same = plan.items.filter((i) => this.provider(i.providerId).category === p.category);
    if (same.length >= section.max && section.max > 1) return { added: false, full: true };
    const replaced = section.max === 1 ? same[0]?.providerId : undefined;
    this.store.update((s) => {
      const draft = s.plans.find((x) => x.id === plan.id)!;
      draft.items = draft.items.filter((i) => i.providerId !== replaced);
      draft.items.push(newItem(p, draft.kids, draft.adults));
    });
    return { added: true, replaced };
  }

  remove(providerId: string) {
    this.patchDraft((d) => (d.items = d.items.filter((i) => i.providerId !== providerId)));
  }

  /** Puts back an item exactly as it was (for "Poništi"). */
  restoreItems(items: PlanItem[]) {
    this.patchDraft((d) => (d.items = structuredClone(items)));
  }

  replace(oldId: string, newId: string) {
    this.patchDraft((d) => {
      const i = d.items.findIndex((x) => x.providerId === oldId);
      if (i >= 0) d.items[i] = newItem(this.provider(newId), d.kids, d.adults);
    });
  }

  updateItem(providerId: string, patch: Partial<PlanItem>) {
    this.patchDraft((d) => {
      const item = d.items.find((i) => i.providerId === providerId);
      if (item) Object.assign(item, patch);
    });
  }

  /** Date and guests are shared by every item; portions and cake size follow the guests. */
  updateBasics(basics: PlanBasics) {
    this.patchDraft((d) => {
      Object.assign(d, basics);
      for (const item of d.items) {
        const p = this.provider(item.providerId);
        if (p.category === 'catering') {
          item.kidsPortions = d.kids;
          item.adultPortions = adultsMenu(p) ? d.adults : 0;
        }
        if (p.category === 'cake') item.kg = recommendedKg(d.kids, d.adults);
      }
    });
  }

  /** Sends one inquiry per item. Venues whose slot is taken are skipped. */
  async send(
    parentName: string,
    parentPhone: string,
  ): Promise<{ plan: PartyPlan; skipped: string[] }> {
    await delay(null, 900);
    const plan = structuredClone(this.draft()!);
    const data = this.store.availability();
    const now = new Date().toISOString();
    const hasCake = plan.items.some((i) => this.provider(i.providerId).category === 'cake');
    const skipped: string[] = [];
    const created: Inquiry[] = [];
    const childName = plan.childName || 'Slavljenik';
    for (const item of plan.items) {
      const p = this.provider(item.providerId);
      if (p.category === 'venue') {
        const slot = slotsFor(p, plan.date!, data).find(
          (s) => s.start === plan.start && s.status === 'free',
        );
        if (!slot) {
          skipped.push(p.name);
          continue;
        }
      }
      const q = itemQuote(p, item, plan.kids, plan.adults, hasCake, plan.date);
      const id = newId('q');
      created.push({
        id,
        token: makeToken(id),
        providerId: p.id,
        packageId: item.packageId,
        extraIds: [],
        date: plan.date!,
        start: plan.start!,
        end: plan.end!,
        kids: plan.kids,
        adults: plan.adults,
        childName,
        childAge: plan.childAge ?? 0,
        parentName,
        parentPhone,
        message: `Upit iz plana proslave · ${q.amount}`,
        status: 'New',
        createdAt: now,
        respondBy: hoursFromNow(24),
        total: q.total,
        deposit:
          p.category === 'cake'
            ? 0
            : p.category === 'catering'
              ? Math.round(q.total / 2)
              : Math.min(p.deposit.amount, q.total),
        history: [
          { at: now, text: 'Upit je poslat iz plana proslave', actor: 'parent' },
          { at: now, text: 'Broj telefona je potvrđen SMS kodom', actor: 'system' },
        ],
        messages: [],
        planId: plan.id,
        kidsPortions: item.kidsPortions,
        adultPortions: item.adultPortions,
        kg: item.kg,
      });
      item.inquiryId = id;
    }
    this.store.update((s) => {
      s.inquiries.unshift(...created);
      const d = s.plans.find((x) => x.id === plan.id)!;
      d.items = plan.items.filter((i) => i.inquiryId);
      d.sentAt = now;
      d.parentName = parentName;
      d.parentPhone = parentPhone;
      s.session.parentPhone = parentPhone;
      s.session.planId = undefined;
    });
    return { plan: this.byToken(plan.token)!, skipped };
  }

  /** "Biram Balončić, otkaži ostale": cancels the other venue inquiries, free of charge. */
  chooseVenue(plan: PartyPlan, inquiryId: string) {
    this.store.update((s) => {
      const at = new Date().toISOString();
      for (const q of s.inquiries) {
        if (q.planId !== plan.id || q.id === inquiryId) continue;
        const p = s.providers.find((x) => x.id === q.providerId)!;
        if (p.category !== 'venue') continue;
        if (['New', 'Seen', 'AwaitingDeposit'].includes(q.status)) {
          q.status = 'Archived';
          q.cancelledAt = at;
          q.history.push({ at, text: 'Roditelj je izabrao drugu rođendaonicu', actor: 'parent' });
        }
      }
    });
  }

  /** Demo: providers answer the plan the way they usually do. */
  simulateReplies(plan: PartyPlan) {
    this.store.update((s) => {
      const at = new Date().toISOString();
      let venues = 0;
      for (const q of s.inquiries.filter((x) => x.planId === plan.id)) {
        const p = s.providers.find((x) => x.id === q.providerId)!;
        if (q.status !== 'New' && q.status !== 'Seen') continue;
        const accept = () => {
          q.status = 'AwaitingDeposit';
          q.seenAt = at;
          q.acceptedAt = at;
          const due = addDays(todayIso(), Math.min(3, p.deposit.dueDays));
          const dayBefore = addDays(q.date, -1);
          q.depositDueAt = due < dayBefore ? due : dayBefore < todayIso() ? todayIso() : dayBefore;
          q.history.push({ at, text: 'Ponuđač je prihvatio upit', actor: 'provider' });
        };
        if (p.category === 'venue') {
          venues++;
          if (venues === 1) accept();
          else if (venues === 2) {
            q.status = 'Seen';
            q.seenAt = at;
          } else {
            q.status = 'Declined';
            q.declineReason = 'Termin je zauzet';
            q.history.push({ at, text: 'Ponuđač je odbio upit', actor: 'provider' });
          }
        } else if (p.category === 'cake') {
          q.status = 'DepositPaid';
          q.acceptedAt = at;
          q.history.push({
            at,
            text: 'Poslastičarnica je potvrdila porudžbinu',
            actor: 'provider',
          });
        } else if (p.category === 'catering') {
          accept();
        }
      }
    });
  }

  private patchDraft(recipe: (d: PartyPlan) => void) {
    const id = this.draft()?.id;
    if (!id) return;
    this.store.update((s) => {
      const d = s.plans.find((x) => x.id === id);
      if (d) recipe(d);
    });
  }
}
