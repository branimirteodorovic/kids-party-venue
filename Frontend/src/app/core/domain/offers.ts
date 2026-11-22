import { Offer, OfferBenefit, OfferSlot, OfferSnapshot, Provider, Subscription } from '../models';
import { AppliedOffer, priceFrom, quote, Quote } from './pricing';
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
  variantId?: string,
): Quote {
  const base = quote(provider, packageId, kids, adults, extraIds, date, variantId);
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

// ── Texts ──────────────────────────────────────────────────────────────────

export const WEEKDAY_SHORT = ['pon', 'uto', 'sre', 'čet', 'pet', 'sub', 'ned'];

/** [0,1,2,3] → "pon–čet", [0,2,5] → "pon, sre, sub", all → "svaki dan". */
export function weekdaysText(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return 'svaki dan';
  const runs: number[][] = [];
  for (const d of sorted) {
    const last = runs.at(-1);
    if (last && d === last[last.length - 1] + 1) last.push(d);
    else runs.push([d]);
  }
  return runs
    .map((r) =>
      r.length >= 3
        ? `${WEEKDAY_SHORT[r[0]]}–${WEEKDAY_SHORT[r[r.length - 1]]}`
        : r.map((d) => WEEKDAY_SHORT[d]).join(', '),
    )
    .join(', ');
}

/** What a special offer covers: "Paket „Ceo prostor“" or "pon–čet · 16:00, 18:30". */
export function scopeText(offer: Offer, provider: Provider): string {
  if (offer.packageId) {
    const pkg = provider.packages.find((p) => p.id === offer.packageId);
    return `Paket „${pkg?.name ?? offer.packageId}“`;
  }
  const days = weekdaysText(offer.weekdays?.length ? offer.weekdays : [0, 1, 2, 3, 4, 5, 6]);
  return offer.times?.length ? `${days} · ${offer.times.join(', ')}` : `${days} · svi termini`;
}

/** "do 30.12." while running, "1.12.–30.12." before it starts. */
export function periodText(offer: Offer, today: string): string {
  if (!offer.to) return '';
  const dm = (iso: string) => {
    const [, m, d] = iso.split('-').map(Number);
    return `${d}.${m}.`;
  };
  return offer.from && offer.from > today
    ? `${dm(offer.from)}–${dm(offer.to)}`
    : `do ${dm(offer.to)}`;
}

/** A package's price with the offer, for "1.300 → 1.105 din po detetu". Percent only changes it. */
export function offerPackagePrice(price: number, benefit: OfferBenefit): number {
  return benefit.type === 'percent' && benefit.value
    ? Math.round((price * (100 - benefit.value)) / 1000) * 10
    : price;
}

// ── Public display ─────────────────────────────────────────────────────────

/** The offer shown on a free slot: last minute, or a special by day and time (not by package). */
export function slotOffer(
  offers: Offer[],
  providerId: string,
  date: string,
  start: string,
): Offer | undefined {
  const mine = offers.filter((o) => o.providerId === providerId);
  return (
    mine.find((o) => o.kind === 'lastMinute' && covers(o, date, start, '')) ??
    mine.find((o) => o.kind === 'special' && !o.packageId && covers(o, date, start, ''))
  );
}

interface DayWithSlots {
  date: string;
  slots: { start: string }[];
}

/** A day and slot the offer covers: among the shown days, or (no date searched) the next one. */
function sampleSlot(
  offer: Offer,
  provider: Provider,
  packageId: string,
  days: DayWithSlots[],
  today: string,
): OfferSlot | undefined {
  if (days.length) {
    for (const d of days) {
      for (const s of d.slots) {
        if (covers(offer, d.date, s.start, packageId)) return { date: d.date, start: s.start };
      }
    }
    return undefined;
  }
  if (offer.kind === 'lastMinute') return offer.slots?.[0];
  const first = offer.from && offer.from > today ? offer.from : today;
  for (let i = 0; i < 60; i++) {
    const date = addDays(first, i);
    if (offer.to && date > offer.to) break;
    for (const t of provider.schedule[weekday(date)] ?? []) {
      if (covers(offer, date, t.start, packageId)) return { date, start: t.start };
    }
  }
  return undefined;
}

export interface CardOffer {
  offer: Offer;
  /** "−20%" */
  label: string;
  /** The "od 1.000 din po detetu" price with the offer (percent offers on the cheapest package). */
  perChild?: { regular: number; offer: number };
  /** The usual package for the children searched, with and without the offer. */
  estimate: { regular: number; offer: number };
}

/** The best offer for a result card, among the slots it shows (or any, when no date is searched). */
export function cardOffer(
  provider: Provider,
  offers: Offer[],
  kids: number,
  days: DayWithSlots[],
  today: string,
): CardOffer | undefined {
  const mine = offers.filter((o) => o.providerId === provider.id);
  if (!mine.length || !provider.packages.length) return undefined;
  const popular = provider.packages.find((p) => p.popular) ?? provider.packages[0];
  let best: { offer: Offer; saving: number; estimate: CardOffer['estimate'] } | undefined;
  for (const offer of mine) {
    const pkg = provider.packages.find((p) => p.id === offer.packageId) ?? popular;
    const at = sampleSlot(offer, provider, pkg.id, days, today);
    if (!at) continue;
    const q = quoteWithOffers(provider, pkg.id, kids, 0, [], [offer], at.date, at.start);
    if (!q.offer) continue;
    if (!best || q.offer.saving > best.saving) {
      best = {
        offer,
        saving: q.offer.saving,
        estimate: { regular: q.regularTotal ?? q.total, offer: q.total },
      };
    }
  }
  if (!best) return undefined;
  const b = best.offer.benefit;
  const perChildPackages = provider.packages.filter((p) => p.pricing === 'perChild');
  const cheapest = perChildPackages.length
    ? perChildPackages.reduce((a, c) => (a.price <= c.price ? a : c))
    : undefined;
  const perChild =
    cheapest &&
    b.type === 'percent' &&
    (!best.offer.packageId || best.offer.packageId === cheapest.id)
      ? { regular: cheapest.price, offer: offerPackagePrice(cheapest.price, b) }
      : undefined;
  return { offer: best.offer, label: benefitLabel(b), perChild, estimate: best.estimate };
}

/**
 * The lower "from" price a card or map pin shows: per child for percent offers, the whole package
 * for flat prices. Undefined when the offer doesn't change that price (e.g. an amount off the total).
 */
export function offerFromPrice(
  provider: Provider,
  deal: CardOffer | undefined,
): { regular: number; offer: number } | undefined {
  if (!deal) return undefined;
  if (deal.perChild) return deal.perChild;
  const price = priceFrom(provider);
  return price.unit !== 'po detetu' && deal.estimate.regular === price.amount
    ? deal.estimate
    : undefined;
}

export interface LastMinuteDeal {
  provider: Provider;
  offer: Offer;
  slot: OfferSlot & { end?: string };
  deal: CardOffer;
}

/** Open last-minute slots in a city on the given days, soonest first: the home page strip. */
export function lastMinuteDeals(
  offers: Offer[],
  providers: Provider[],
  cityId: string,
  days: string[],
  kids: number,
  today: string,
): LastMinuteDeal[] {
  const result: LastMinuteDeal[] = [];
  for (const offer of offers.filter((o) => o.kind === 'lastMinute')) {
    const provider = providers.find((p) => p.id === offer.providerId);
    if (!provider || provider.cityId !== cityId || provider.category !== 'venue') continue;
    for (const s of offer.slots ?? []) {
      if (!days.includes(s.date)) continue;
      const deal = cardOffer(provider, [offer], kids, [{ date: s.date, slots: [s] }], today);
      if (!deal) continue;
      const end = provider.schedule[weekday(s.date)]?.find((t) => t.start === s.start)?.end;
      result.push({ provider, offer, slot: { ...s, end }, deal });
    }
  }
  return result.sort(
    (a, b) =>
      (a.slot.date + a.slot.start).localeCompare(b.slot.date + b.slot.start) ||
      b.provider.rating - a.provider.rating,
  );
}
