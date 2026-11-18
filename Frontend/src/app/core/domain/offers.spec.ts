import { describe, expect, it } from 'vitest';
import { Inquiry, Offer, Provider, Subscription } from '../models';
import {
  activeSpecialCount,
  benefitLabel,
  cardOffer,
  covers,
  lastMinuteDeals,
  liveOffers,
  OfferContext,
  offerDelta,
  offerSnapshot,
  periodText,
  quoteWithOffers,
  scopeText,
  slotOffer,
  thisWeekend,
  weekdaysText,
} from './offers';
import { buildProviders } from '../../demo/seed/providers';
import { buildSeed } from '../../demo/seed';
import { freeSlots } from './availability';
import { searchVenues } from './search';

// A Wednesday far ahead, so no slot in the tests has started yet.
const TODAY = '2030-01-09';
const SATURDAY = '2030-01-12';
const MONDAY = '2030-01-14';
const NOW = '2030-01-09T08:00:00.000Z';

function venue(): Provider {
  const p = buildProviders(TODAY).find((x) => x.id === 'igraonica-baloncic')!;
  return { ...p, occupancy: 0, ownerId: 'dragan', status: 'published' };
}

const PRO: Subscription[] = [
  { ownerId: 'dragan', plan: 'pro-monthly', until: '2030-02-01', autoRenew: true, invoices: [] },
];

function ctx(provider: Provider, over: Partial<OfferContext> = {}): OfferContext {
  return {
    providers: [provider],
    subscriptions: PRO,
    availability: { inquiries: [], blocks: [] },
    today: TODAY,
    now: NOW,
    ...over,
  };
}

function lastMinute(over: Partial<Offer> = {}): Offer {
  return {
    id: 'lm',
    providerId: 'igraonica-baloncic',
    kind: 'lastMinute',
    title: 'Last minute',
    benefit: { type: 'percent', value: 20 },
    slots: [{ date: SATURDAY, start: '12:30' }],
    createdAt: NOW,
    ...over,
  };
}

function special(over: Partial<Offer> = {}): Offer {
  return {
    id: 'sp',
    providerId: 'igraonica-baloncic',
    kind: 'special',
    title: 'Radnim danima',
    benefit: { type: 'amount', value: 1500 },
    weekdays: [0, 1, 2, 3, 4],
    from: TODAY,
    to: '2030-02-28',
    createdAt: NOW,
    ...over,
  };
}

describe('quoteWithOffers', () => {
  it('uses the best offer for the parent, and only one', () => {
    const p = venue();
    const offers = [lastMinute(), special({ weekdays: [], times: [] })];
    // 15 children × 1.300 = 19.500; 20% = 3.900 beats 1.500 off.
    const q = quoteWithOffers(p, 'animator', 15, 10, [], offers, SATURDAY, '12:30');
    expect(q.regularTotal).toBe(19500);
    expect(q.total).toBe(15600);
    expect(q.offer?.offer.id).toBe('lm');
    expect(q.lines.filter((l) => l.amount < 0)).toHaveLength(1);
  });

  it('takes a percentage off the package only, not the extras', () => {
    const q = quoteWithOffers(
      venue(),
      'animator',
      15,
      0,
      ['baloni'],
      [lastMinute()],
      SATURDAY,
      '12:30',
    );
    expect(q.regularTotal).toBe(22000);
    expect(q.total).toBe(22000 - 3900);
  });

  it('adds a free extra at no cost, or takes it off when already chosen', () => {
    const gift = special({ benefit: { type: 'amount', value: 1000, freeExtraId: 'baloni' } });
    const without = quoteWithOffers(venue(), 'osnovni', 10, 0, [], [gift], MONDAY, '10:00');
    expect(without.total).toBe(10000 - 1000);
    expect(without.lines.at(-1)).toEqual({ label: 'Dekoracija balonima — gratis', amount: 0 });
    expect(without.offer?.saving).toBe(1000 + 2500);

    const chosen = quoteWithOffers(venue(), 'osnovni', 10, 0, ['baloni'], [gift], MONDAY, '10:00');
    expect(chosen.total).toBe(10000 + 2500 - 1000 - 2500);
  });

  it('keeps the regular price when no offer covers the slot', () => {
    const q = quoteWithOffers(venue(), 'animator', 15, 0, [], [lastMinute()], SATURDAY, '10:00');
    expect(q.offer).toBeUndefined();
    expect(q.total).toBe(19500);
  });
});

describe('covers', () => {
  it('matches a special offer by package, or by weekday and time within its dates', () => {
    const byPackage = special({ packageId: 'animator', weekdays: undefined });
    expect(covers(byPackage, SATURDAY, '10:00', 'animator')).toBe(true);
    expect(covers(byPackage, SATURDAY, '10:00', 'osnovni')).toBe(false);

    const byTime = special({ weekdays: [0], times: ['16:00'] });
    expect(covers(byTime, MONDAY, '16:00', 'osnovni')).toBe(true);
    expect(covers(byTime, MONDAY, '10:00', 'osnovni')).toBe(false);
    expect(covers(byTime, SATURDAY, '16:00', 'osnovni')).toBe(false);
    expect(covers(byTime, '2030-03-04', '16:00', 'osnovni')).toBe(false);
  });
});

describe('liveOffers', () => {
  it('drops a last-minute slot once it is held, and the offer once no slot is left', () => {
    const p = venue();
    const taken = {
      id: 'q',
      providerId: p.id,
      date: SATURDAY,
      start: '12:30',
      status: 'New',
    } as Inquiry;
    const two = lastMinute({
      slots: [
        { date: SATURDAY, start: '12:30' },
        { date: SATURDAY, start: '15:00' },
      ],
    });
    const data = { inquiries: [taken], blocks: [] };
    expect(liveOffers([two], ctx(p, { availability: data }))[0].slots).toEqual([
      { date: SATURDAY, start: '15:00' },
    ]);
    expect(liveOffers([lastMinute()], ctx(p, { availability: data }))).toEqual([]);
  });

  it('drops a slot that has started', () => {
    const p = venue();
    expect(liveOffers([lastMinute()], ctx(p, { now: '2030-01-13T00:00:00.000Z' }))).toEqual([]);
  });

  it('shows nothing for a free plan or an ended offer', () => {
    const p = venue();
    const free: Subscription[] = [{ ...PRO[0], plan: 'free' }];
    expect(liveOffers([lastMinute()], ctx(p, { subscriptions: free }))).toEqual([]);
    expect(liveOffers([lastMinute({ endedAt: NOW })], ctx(p))).toEqual([]);
  });
});

describe('activeSpecialCount', () => {
  it('counts running and upcoming special offers, not ended ones or last minute', () => {
    const p = venue();
    const offers = [
      special({ id: 'a' }),
      special({ id: 'b', from: '2030-02-01' }),
      special({ id: 'c', to: '2030-01-01' }),
      special({ id: 'd', endedAt: NOW }),
      lastMinute(),
    ];
    expect(activeSpecialCount(offers, p, ctx(p))).toBe(2);
    expect(activeSpecialCount(offers, p, ctx(p), 'a')).toBe(1);
  });
});

describe('snapshot', () => {
  it('freezes the offer, and a later change of children keeps a percent discount', () => {
    const q = quoteWithOffers(venue(), 'animator', 15, 0, [], [lastMinute()], SATURDAY, '12:30');
    const snap = offerSnapshot(q)!;
    expect(snap).toMatchObject({ kind: 'lastMinute', label: '−20%', regularTotal: 19500 });
    expect(offerDelta(snap, 1300)).toBe(1040);
    expect(offerDelta(undefined, 1300)).toBe(1300);
  });

  it('labels the benefit', () => {
    expect(benefitLabel({ type: 'amount', value: 3000, freeExtraId: 'baloni' })).toBe(
      '−3.000 din + poklon',
    );
  });
});

describe('seed', () => {
  it('keeps two Saturday slots of Lunapark Liman free and gives Marija live offers', () => {
    const state = buildSeed(TODAY);
    const ll = state.providers.find((p) => p.id === 'lunapark-liman')!;
    const data = { inquiries: state.inquiries, blocks: state.blocks };
    expect(freeSlots(ll, thisWeekend(TODAY)[0], data).length).toBeGreaterThanOrEqual(2);
    const live = liveOffers(state.offers, {
      providers: state.providers,
      subscriptions: state.subscriptions,
      availability: data,
      today: TODAY,
      now: NOW,
    });
    expect(live.map((o) => o.id)).toEqual(
      expect.arrayContaining(['of-ll-lastminute', 'of-ll-weekdays', 'of-ld-ceo', 'of-hopsasa']),
    );
    expect(live.map((o) => o.id)).not.toContain('of-ll-autumn');
    const sara = state.inquiries.find((i) => i.id === 'q-sara')!;
    expect(sara.offer?.title).toBe('Jesenji popust');
    expect(sara.total).toBeLessThan(sara.offer!.regularTotal);
  });
});

describe('texts', () => {
  it('writes weekdays as ranges', () => {
    expect(weekdaysText([0, 1, 2, 3])).toBe('pon–čet');
    expect(weekdaysText([5, 0, 2])).toBe('pon, sre, sub');
    expect(weekdaysText([0, 1, 4, 5, 6])).toBe('pon, uto, pet–ned');
    expect(weekdaysText([0, 1, 2, 3, 4, 5, 6])).toBe('svaki dan');
  });

  it('describes what a special offer covers and until when', () => {
    const p = venue();
    expect(scopeText(special({ packageId: 'animator', weekdays: undefined }), p)).toBe(
      'Paket „Sa animatorom“',
    );
    expect(scopeText(special({ weekdays: [0, 1, 2, 3], times: ['16:00', '18:30'] }), p)).toBe(
      'pon–čet · 16:00, 18:30',
    );
    expect(periodText(special({ to: '2030-02-28' }), TODAY)).toBe('do 28.2.');
    expect(periodText(special({ from: '2030-02-01', to: '2030-02-28' }), TODAY)).toBe('1.2.–28.2.');
  });
});

describe('public display', () => {
  it('tags a slot with its last-minute offer, or a special by day and time', () => {
    const offers = [lastMinute(), special({ weekdays: [0], times: ['16:00'] })];
    expect(slotOffer(offers, 'igraonica-baloncic', SATURDAY, '12:30')?.id).toBe('lm');
    expect(slotOffer(offers, 'igraonica-baloncic', MONDAY, '16:00')?.id).toBe('sp');
    expect(slotOffer(offers, 'igraonica-baloncic', MONDAY, '10:00')).toBeUndefined();
  });

  it('shows the card offer only for the slots on the card, and the lower "from" price', () => {
    const p = venue();
    const deal = cardOffer(p, [lastMinute()], 15, [], TODAY)!;
    expect(deal.label).toBe('−20%');
    expect(deal.perChild).toEqual({ regular: 1000, offer: 800 });
    expect(deal.estimate).toEqual({ regular: 19500, offer: 15600 });
    const otherDay = [{ date: MONDAY, slots: [{ start: '10:00' }] }];
    expect(cardOffer(p, [lastMinute()], 15, otherDay, TODAY)).toBeUndefined();
  });

  it('lists the weekend last-minute slots of a city for the home strip', () => {
    const p = venue();
    const deals = lastMinuteDeals([lastMinute()], [p], 'novi-sad', [SATURDAY], 15, TODAY);
    expect(deals).toHaveLength(1);
    expect(deals[0].slot).toEqual({ date: SATURDAY, start: '12:30', end: '14:30' });
    expect(lastMinuteDeals([lastMinute()], [p], 'beograd', [SATURDAY], 15, TODAY)).toEqual([]);
    expect(lastMinuteDeals([lastMinute()], [p], 'novi-sad', [MONDAY], 15, TODAY)).toEqual([]);
  });

  it('"Samo ponude" keeps venues with an offer on a searched slot', () => {
    const state = buildSeed(TODAY);
    const data = { inquiries: state.inquiries, blocks: state.blocks };
    const live = liveOffers(state.offers, {
      providers: state.providers,
      subscriptions: state.subscriptions,
      availability: data,
      today: TODAY,
      now: NOW,
    });
    const criteria = {
      cityId: 'novi-sad',
      time: 'any' as const,
      kids: 15,
      adults: 10,
      districtIds: [],
    };
    const filters = { ages: [], amenities: [], sort: 'recommended' as const, offersOnly: true };
    const all = searchVenues(state.providers, data, criteria, filters, live).map(
      (r) => r.provider.id,
    );
    expect(all).toEqual(
      expect.arrayContaining(['lunapark-liman', 'kuca-cuda', 'igraonica-carolija']),
    );
    expect(all).not.toContain('igraonica-baloncic');
    const lm = live.find((o) => o.id === 'of-ll-lastminute')!.slots![0];
    const onDay = searchVenues(
      state.providers,
      data,
      { ...criteria, date: lm.date },
      filters,
      live,
    );
    expect(onDay.map((r) => r.provider.id)).toContain('lunapark-liman');
  });
});
