import { Offer, OfferBenefit, OfferSlot, OfferSnapshot, Provider, Subscription } from '../models';
import { AppliedOffer, quote, Quote } from './pricing';
import { AvailabilityData, slotsFor } from './availability';
import { PriceLine } from '../../shared/ui/feedback/display';
import { addDays, timestampAt, weekday } from '../../shared/util/dates';
import { formatDin } from '../../shared/util/format';

/** Active (running or starting later) special offers a venue may have. */
export const MAX_SPECIAL_OFFERS = 3;
/** A last-minute offer covers open slots from today to 6 days ahead. */
export const LAST_MINUTE_DAYS = 7;

export interface OfferContext {
  providers: Provider[];
  subscriptions: Subscription[];
  availability: AvailabilityData;
  today: string;
  /** ISO timestamp: slots that already started drop out. */
  now: string;
}

export type OfferState = 'live' | 'scheduled' | 'ended';

/** Offers are part of the Pro plan, the trial included. */
export function hasPaidPlan(provider: Provider, subscriptions: Subscription[]): boolean {
  const sub = subscriptions.find(
    (s) =>
      (provider.ownerId !== undefined && s.ownerId === provider.ownerId) ||
      s.providerId === provider.id,
  );
  return !!sub && sub.plan !== 'free';
}

/** The days a last-minute offer may cover. */
export function lastMinuteDates(today: string): string[] {
  return Array.from({ length: LAST_MINUTE_DAYS }, (_, i) => addDays(today, i));
}

/** Saturday and Sunday of this weekend; on a Sunday, only today. */
export function thisWeekend(today: string): string[] {
  const wd = weekday(today);
  if (wd === 6) return [today];
  const saturday = addDays(today, 5 - wd);
  return [saturday, addDays(saturday, 1)];
}

/** Open = still free in the calendar and not started yet. */
export function isSlotOpen(
  provider: Provider,
  slot: OfferSlot,
  data: AvailabilityData,
  now: string,
): boolean {
  const [h, m] = slot.start.split(':').map(Number);
  if (timestampAt(slot.date, h, m) <= now) return false;
  return slotsFor(provider, slot.date, data).some(
    (s) => s.start === slot.start && s.status === 'free',
  );
}

/**
 * Ended: by hand, past its last day, or (last minute) with no open slot left.
 * Scheduled: a special offer that starts later.
 */
export function offerState(
  offer: Offer,
  provider: Provider | undefined,
  ctx: OfferContext,
): OfferState {
  if (offer.endedAt || !provider) return 'ended';
  if (offer.kind === 'lastMinute') {
    return (offer.slots ?? []).some((s) => isSlotOpen(provider, s, ctx.availability, ctx.now))
      ? 'live'
      : 'ended';
  }
  if (offer.to && offer.to < ctx.today) return 'ended';
  if (offer.from && offer.from > ctx.today) return 'scheduled';
  return 'live';
}

/** Special offers that count toward the limit of 3: running or starting later. */
export function activeSpecialCount(
  offers: Offer[],
  provider: Provider,
  ctx: OfferContext,
  exceptId?: string,
): number {
  return offers.filter(
    (o) =>
      o.providerId === provider.id &&
      o.kind === 'special' &&
      o.id !== exceptId &&
      offerState(o, provider, ctx) !== 'ended',
  ).length;
}

/** What parents can use right now. Last-minute offers keep only their open slots. */
export function liveOffers(offers: Offer[], ctx: OfferContext): Offer[] {
  const result: Offer[] = [];
  for (const offer of offers) {
    const provider = ctx.providers.find((p) => p.id === offer.providerId);
    if (!provider || provider.status !== 'published') continue;
    if (!hasPaidPlan(provider, ctx.subscriptions)) continue;
    if (offerState(offer, provider, ctx) !== 'live') continue;
    result.push(
      offer.kind === 'lastMinute'
        ? {
            ...offer,
            slots: (offer.slots ?? []).filter((s) =>
              isSlotOpen(provider, s, ctx.availability, ctx.now),
            ),
          }
        : offer,
    );
  }
  return result;
}

/** Whether the offer covers this package on this day (and slot, when it matters). */
export function covers(
  offer: Offer,
  date: string,
  start: string | undefined,
  packageId: string,
): boolean {
  if (offer.kind === 'lastMinute') {
    return !!start && !!offer.slots?.some((s) => s.date === date && s.start === start);
  }
  if ((offer.from && date < offer.from) || (offer.to && date > offer.to)) return false;
  if (offer.packageId) return offer.packageId === packageId;
  if (offer.weekdays?.length && !offer.weekdays.includes(weekday(date))) return false;
  if (offer.times?.length) return !!start && offer.times.includes(start);
  return true;
}

/** "−20%", "−3.000 din", "−3.000 din + poklon". */
export function benefitLabel(b: OfferBenefit): string {
  const money = b.type === 'percent' ? `−${b.value}%` : `−${formatDin(b.value)}`;
  if (!b.freeExtraId) return money;
  return b.value ? `${money} + poklon` : 'Poklon';
}

/** "20% popusta na paket", "3.000 din popusta i dekoracija balonima gratis". */
export function benefitText(b: OfferBenefit, provider: Provider): string {
  const parts: string[] = [];
  if (b.value) {
    parts.push(
      b.type === 'percent' ? `${b.value}% popusta na paket` : `${formatDin(b.value)} popusta`,
    );
  }
  const extra = provider.extras.find((e) => e.id === b.freeExtraId);
  if (extra) parts.push(`${extra.name.charAt(0).toLowerCase()}${extra.name.slice(1)} gratis`);
  return parts.join(' i ');
}

type Applied = AppliedOffer & { lines: PriceLine[] };

/** The offer's effect on a quote: percent off the package, or an amount off the total, plus a free extra. */
export function applyOffer(
  offer: Offer,
  provider: Provider,
  base: Quote,
  extraIds: string[],
): Applied {
  const b = offer.benefit;
  const name = offer.kind === 'lastMinute' ? 'Last minute popust' : `Ponuda „${offer.title}“`;
  const lines: PriceLine[] = [];
  let discount = 0;
  if (b.value > 0) {
    const packageAmount = base.lines[0]?.amount ?? 0;
    discount =
      b.type === 'percent'
        ? Math.round((packageAmount * b.value) / 1000) * 10
        : Math.min(b.value, base.total);
    lines.push({ label: b.type === 'percent' ? `${name} −${b.value}%` : name, amount: -discount });
  }
  let saving = discount;
  const extra = provider.extras.find((e) => e.id === b.freeExtraId);
  if (extra) {
    saving += extra.price;
    // Already chosen: it comes off the total. Not chosen: it's added for free.
    const chosen = extraIds.includes(extra.id);
    if (chosen) discount += extra.price;
    lines.push({ label: `${extra.name} — gratis`, amount: chosen ? -extra.price : 0 });
  }
  return { offer, label: benefitLabel(b), saving, discount, freeExtra: extra?.name, lines };
}

/**
 * The quote with the best offer for the parent. Only one offer applies.
 * `offers` must already be live (see `liveOffers`).
 */
export function quoteWithOffers(
  provider: Provider,
  packageId: string,
  kids: number,
  adults: number,
  extraIds: string[],
  offers: Offer[],
  date?: string,
  start?: string,
): Quote {
  const base = quote(provider, packageId, kids, adults, extraIds);
  if (!date) return base;
  let best: Applied | undefined;
  for (const offer of offers) {
    if (offer.providerId !== provider.id || !covers(offer, date, start, packageId)) continue;
    const applied = applyOffer(offer, provider, base, extraIds);
    if (!best || applied.saving > best.saving) best = applied;
  }
  if (!best?.saving) return base;
  const { lines, ...applied } = best;
  const total = Math.max(0, base.total - applied.discount);
  return {
    ...base,
    lines: [...base.lines, ...lines],
    total,
    deposit: Math.min(provider.deposit.amount, total),
    offer: applied,
    regularTotal: base.total,
  };
}

/** Frozen into the inquiry when it is sent. */
export function offerSnapshot(q: Quote): OfferSnapshot | undefined {
  if (!q.offer) return undefined;
  const { offer, label, saving, freeExtra } = q.offer;
  return {
    offerId: offer.id,
    kind: offer.kind,
    title: offer.title,
    label,
    saving,
    regularTotal: q.regularTotal ?? q.total,
    percent: offer.benefit.type === 'percent' ? offer.benefit.value : undefined,
    freeExtra,
  };
}

/** A later change of the number of children: a percent offer keeps discounting the package. */
export function offerDelta(snapshot: OfferSnapshot | undefined, delta: number): number {
  return snapshot?.percent ? Math.round((delta * (100 - snapshot.percent)) / 1000) * 10 : delta;
}
