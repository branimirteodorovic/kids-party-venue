import { CalendarBlock, Inquiry, Offer, OfferSlot, Provider } from '../../core/models';
import { AvailabilityData, slotsFor } from '../../core/domain/availability';
import {
  isSlotOpen,
  lastMinuteDates,
  offerSnapshot,
  quoteWithOffers,
  thisWeekend,
} from '../../core/domain/offers';
import { addDays, addMonths, timestampAt } from '../../shared/util/dates';

const PITCH_VENUE = 'lunapark-liman';

/**
 * The pitch turns a free Saturday slot of Lunapark Liman into a last-minute offer,
 * so that Saturday keeps at least 2 free slots: at most one phone booking stays.
 */
export function keepPitchSlotsFree(today: string, blocks: CalendarBlock[]): CalendarBlock[] {
  const saturday = thisWeekend(today)[0];
  let kept = 0;
  return blocks.filter((b) => {
    if (b.providerId !== PITCH_VENUE || b.date !== saturday) return true;
    kept++;
    return kept <= 1;
  });
}

/** The first open slot on the given days, in order. */
function firstOpen(
  provider: Provider,
  dates: string[],
  data: AvailabilityData,
  now: string,
): OfferSlot | undefined {
  for (const date of dates) {
    for (const s of slotsFor(provider, date, data)) {
      const slot = { date, start: s.start };
      if (isSlotOpen(provider, slot, data, now)) return slot;
    }
  }
  return undefined;
}

/**
 * Marija: a last-minute offer on a Sunday slot (Saturday stays free for the pitch), a running
 * weekday offer, one with a free extra on Detelinara and an ended one an inquiry was sent with.
 * Three other Novi Sad venues have offers too, so search has results.
 */
export function buildOffers(
  today: string,
  providers: Provider[],
  data: AvailabilityData,
  now = new Date().toISOString(),
): Offer[] {
  const p = (id: string) => providers.find((x) => x.id === id)!;
  const [saturday, sunday] = thisWeekend(today);
  const window = lastMinuteDates(today);
  const later = window.filter((d) => d !== saturday && d !== sunday);
  const lastMinute = (
    id: string,
    providerId: string,
    dates: string[],
    value: number,
    type: 'percent' | 'amount',
    hoursAgo: number,
  ): Offer[] => {
    const slot = firstOpen(p(providerId), dates, data, now);
    return slot
      ? [
          {
            id,
            providerId,
            kind: 'lastMinute',
            title: 'Last minute',
            benefit: { type, value },
            slots: [slot],
            createdAt: new Date(Date.parse(now) - hoursAgo * 3_600_000).toISOString(),
          },
        ]
      : [];
  };

  return [
    ...lastMinute(
      'of-ll-lastminute',
      PITCH_VENUE,
      [sunday, ...later].filter(Boolean),
      20,
      'percent',
      5,
    ),
    {
      id: 'of-ll-weekdays',
      providerId: PITCH_VENUE,
      kind: 'special',
      title: 'Radnim danima posle podne',
      benefit: { type: 'percent', value: 15 },
      weekdays: [0, 1, 2, 3],
      times: ['16:00', '18:30'],
      from: addDays(today, -3),
      to: addDays(today, 42),
      createdAt: timestampAt(addDays(today, -3), 9, 10),
    },
    {
      id: 'of-ll-autumn',
      providerId: PITCH_VENUE,
      kind: 'special',
      title: 'Jesenji popust',
      benefit: { type: 'percent', value: 10 },
      packageId: 'animator',
      from: addDays(today, -40),
      to: addDays(today, 20),
      createdAt: timestampAt(addDays(today, -40), 11, 0),
      endedAt: timestampAt(addDays(today, -10), 18, 30),
      endedBy: 'owner',
    },
    {
      id: 'of-ld-ceo',
      providerId: 'lunapark-detelinara',
      kind: 'special',
      title: 'Ceo prostor sa poklonom',
      benefit: { type: 'amount', value: 3000, freeExtraId: 'baloni' },
      packageId: 'ceo-prostor',
      from: addDays(today, -5),
      to: addDays(addMonths(today, 2), -1),
      createdAt: timestampAt(addDays(today, -5), 20, 15),
    },
    ...lastMinute(
      'of-kuca-cuda',
      'kuca-cuda',
      [saturday, sunday, ...later].filter(Boolean),
      15,
      'percent',
      26,
    ),
    ...lastMinute(
      'of-carolija',
      'igraonica-carolija',
      [sunday ?? saturday, ...later],
      1500,
      'amount',
      8,
    ),
    {
      id: 'of-hopsasa',
      providerId: 'igraonica-hopsasa',
      kind: 'special',
      title: 'Osnovni paket',
      benefit: { type: 'percent', value: 10 },
      packageId: 'osnovni',
      from: addDays(today, -7),
      to: addDays(today, 30),
      createdAt: timestampAt(addDays(today, -7), 10, 0),
    },
  ];
}

/** Sara's party was booked with "Jesenji popust", which Marija has ended since: the price stays. */
export function applySeedSnapshots(inquiries: Inquiry[], providers: Provider[], offers: Offer[]) {
  const autumn = offers.find((o) => o.id === 'of-ll-autumn')!;
  const q = inquiries.find((i) => i.id === 'q-sara');
  const provider = providers.find((x) => x.id === autumn.providerId);
  if (!q || !provider) return;
  const priced = quoteWithOffers(
    provider,
    q.packageId,
    q.kids,
    q.adults,
    q.extraIds,
    [autumn],
    q.date,
    q.start,
  );
  q.total = priced.total;
  q.offer = offerSnapshot(priced);
  q.history.splice(1, 0, {
    at: q.createdAt,
    text: `Cena sa ponudom „${autumn.title}“ (${q.offer?.label})`,
    actor: 'system',
  });
}
