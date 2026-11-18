import { computed, inject, Injectable } from '@angular/core';
import { DemoStore, delay, newId } from '../../demo/demo-store';
import { Offer, OfferBenefit, OfferSlot, Provider } from '../models';
import {
  activeSpecialCount,
  hasPaidPlan,
  isSlotOpen,
  lastMinuteDates,
  liveOffers,
  MAX_SPECIAL_OFFERS,
  OfferContext,
  offerState,
  OfferState,
} from '../domain/offers';
import { todayIso } from '../../shared/util/dates';

export type OfferResult =
  { ok: true; offer: Offer } | { ok: false; reason: 'locked' | 'limit' | 'no-slots' };

export interface SpecialOfferInput {
  /** Set when editing. */
  id?: string;
  providerId: string;
  title: string;
  benefit: OfferBenefit;
  from: string;
  to: string;
  packageId?: string;
  weekdays?: number[];
  times?: string[];
}

export interface OwnerOffer {
  offer: Offer;
  state: OfferState;
  /** Last minute: the slots still open. */
  openSlots: OfferSlot[];
}

/** Last-minute and special offers. Owners create them, parents see them, the admin can remove them. */
@Injectable({ providedIn: 'root' })
export class OffersApi {
  private readonly store = inject(DemoStore);

  /** Re-read on every store change, so a booked slot drops out of its offer at once. */
  private readonly context = computed<OfferContext>(() => ({
    providers: this.store.providers(),
    subscriptions: this.store.subscriptions(),
    availability: this.store.availability(),
    today: todayIso(),
    now: new Date().toISOString(),
  }));

  /** Every offer parents can use right now. */
  readonly live = computed(() => liveOffers(this.store.offers(), this.context()));

  liveFor(providerId: string): Offer[] {
    return this.live().filter((o) => o.providerId === providerId);
  }

  /** Pro plan (or its trial): free-plan owners see offers locked. */
  canUse(providerId: string): boolean {
    const p = this.provider(providerId);
    return !!p && hasPaidPlan(p, this.store.subscriptions());
  }

  /** The owner's view: every offer of the venue with its state, newest first. */
  forProvider(providerId: string): OwnerOffer[] {
    const ctx = this.context();
    const p = this.provider(providerId);
    return this.store
      .offers()
      .filter((o) => o.providerId === providerId)
      .map((offer) => ({
        offer,
        state: offerState(offer, p, ctx),
        openSlots: p
          ? (offer.slots ?? []).filter((s) => isSlotOpen(p, s, ctx.availability, ctx.now))
          : [],
      }))
      .sort((a, b) => b.offer.createdAt.localeCompare(a.offer.createdAt));
  }

  /** The admin's view: every offer on the portal with its state, newest first. */
  all(): (OwnerOffer & { provider?: Provider })[] {
    const ctx = this.context();
    return this.store
      .offers()
      .map((offer) => {
        const p = this.provider(offer.providerId);
        return {
          offer,
          provider: p,
          state: offerState(offer, p, ctx),
          openSlots: p
            ? (offer.slots ?? []).filter((s) => isSlotOpen(p, s, ctx.availability, ctx.now))
            : [],
        };
      })
      .sort((a, b) => b.offer.createdAt.localeCompare(a.offer.createdAt));
  }

  activeSpecials(providerId: string): number {
    const p = this.provider(providerId);
    return p ? activeSpecialCount(this.store.offers(), p, this.context()) : 0;
  }

  /** Turns open slots of the next 7 days into one last-minute offer. A slot is in one offer at most. */
  async createLastMinute(
    providerId: string,
    slots: OfferSlot[],
    benefit: OfferBenefit,
  ): Promise<OfferResult> {
    await delay(null, 500);
    const p = this.provider(providerId);
    if (!p || !hasPaidPlan(p, this.store.subscriptions())) return { ok: false, reason: 'locked' };
    const ctx = this.context();
    const days = lastMinuteDates(ctx.today);
    const open = slots.filter(
      (s) => days.includes(s.date) && isSlotOpen(p, s, ctx.availability, ctx.now),
    );
    if (!open.length) return { ok: false, reason: 'no-slots' };
    const offer: Offer = {
      id: newId('of'),
      providerId,
      kind: 'lastMinute',
      title: 'Last minute',
      benefit: { type: benefit.type, value: benefit.value },
      slots: open,
      createdAt: new Date().toISOString(),
    };
    this.store.update((s) => {
      for (const other of s.offers) {
        if (other.providerId !== providerId || other.kind !== 'lastMinute' || other.endedAt)
          continue;
        other.slots = other.slots?.filter(
          (x) => !open.some((o) => o.date === x.date && o.start === x.start),
        );
      }
      s.offers.unshift(offer);
    });
    return { ok: true, offer };
  }

  /** Takes one slot out of a last-minute offer. */
  async removeSlot(offerId: string, slot: OfferSlot): Promise<void> {
    await delay(null, 300);
    this.change(offerId, (o) => {
      o.slots = o.slots?.filter((x) => x.date !== slot.date || x.start !== slot.start);
    });
  }

  /** Creates or edits a special offer. At most 3 running or upcoming per venue. */
  async saveSpecial(input: SpecialOfferInput): Promise<OfferResult> {
    await delay(null, 500);
    const p = this.provider(input.providerId);
    if (!p || !hasPaidPlan(p, this.store.subscriptions())) return { ok: false, reason: 'locked' };
    if (
      activeSpecialCount(this.store.offers(), p, this.context(), input.id) >= MAX_SPECIAL_OFFERS
    ) {
      return { ok: false, reason: 'limit' };
    }
    const existing = this.store.offers().find((o) => o.id === input.id);
    // One package, or weekdays and times: never both.
    const offer: Offer = {
      id: existing?.id ?? newId('of'),
      providerId: input.providerId,
      kind: 'special',
      title: input.title.trim() || 'Posebna ponuda',
      benefit: input.benefit,
      from: input.from,
      to: input.to,
      packageId: input.packageId,
      weekdays: input.packageId ? undefined : input.weekdays,
      times: input.packageId ? undefined : input.times,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    this.store.update((s) => {
      const i = s.offers.findIndex((o) => o.id === offer.id);
      if (i >= 0) s.offers[i] = offer;
      else s.offers.unshift(offer);
    });
    return { ok: true, offer };
  }

  /** Ends an offer. Inquiries already sent keep the price they were sent with. */
  async end(offerId: string, by: 'owner' | 'admin', reason?: string): Promise<void> {
    await delay(null, 400);
    this.change(offerId, (o) => {
      o.endedAt = new Date().toISOString();
      o.endedBy = by;
      o.endReason = reason?.trim() || undefined;
    });
  }

  /** For undo of changes that touch several offers. */
  snapshotAll(): Offer[] {
    return structuredClone(this.store.offers());
  }

  restoreAll(offers: Offer[]) {
    this.store.update((s) => (s.offers = offers));
  }

  /** Undo: put an offer back exactly as it was. */
  restore(snapshot: Offer) {
    this.store.update((s) => {
      const i = s.offers.findIndex((o) => o.id === snapshot.id);
      if (i >= 0) s.offers[i] = snapshot;
      else s.offers.unshift(snapshot);
    });
  }

  private change(offerId: string, recipe: (o: Offer) => void) {
    this.store.update((s) => {
      const o = s.offers.find((x) => x.id === offerId);
      if (o) recipe(o);
    });
  }

  private provider(id: string): Provider | undefined {
    return this.store.providers().find((p) => p.id === id);
  }
}
