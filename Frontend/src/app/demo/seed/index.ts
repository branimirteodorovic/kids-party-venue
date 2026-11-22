import {
  Amenity,
  CalendarBlock,
  City,
  Inquiry,
  Invitation,
  Offer,
  Owner,
  ParentAccount,
  PromoCode,
  Prospect,
  Provider,
  Review,
  SearchMiss,
  Session,
  Subscription,
} from '../../core/models';
import { addDays, todayIso } from '../../shared/util/dates';
import { AMENITIES, CITIES } from './catalog';
import { buildProviders, OWNER_DRAGAN, OWNER_LOOMPA, OWNER_MARIJA } from './providers';
import { buildBlocks, buildInquiries, buildReviews } from './inquiries';
import { PartyPlan } from '../../core/domain/plan';
import { buildVukInvitation, buildVukParty } from './party';
import { applySeedSnapshots, buildOffers, keepPitchSlotsFree } from './offers';
import {
  adminReviews,
  adminSubscriptions,
  applyAdminSeed,
  buildPromoCodes,
  buildProspects,
  SEARCH_MISSES,
} from './admin';

export const SEED_VERSION = 19;

export interface DemoState {
  version: number;
  /** The day the seed was built for. A new day builds a fresh seed. */
  seedDate: string;
  cities: City[];
  amenities: Amenity[];
  providers: Provider[];
  blocks: CalendarBlock[];
  inquiries: Inquiry[];
  owners: Owner[];
  reviews: Review[];
  subscriptions: Subscription[];
  plans: PartyPlan[];
  invitations: Invitation[];
  /** Last-minute and special offers of providers on a Pro plan. */
  offers: Offer[];
  /** The admin's list of places to call. */
  prospects: Prospect[];
  promoCodes: PromoCode[];
  /** Searches that found nothing in the last 30 days. */
  searchMisses: SearchMiss[];
  /** The parent's optional account (email or Google). */
  account?: ParentAccount;
  session: Session;
}

function buildOwners(): Owner[] {
  return [
    {
      id: OWNER_LOOMPA,
      name: 'Loompa Land',
      fullName: 'Loompa Land',
      phone: '+381 65 877 4149',
      email: 'loompa.land@outlook.com',
      providerIds: ['loompa-land'],
    },
    {
      id: OWNER_MARIJA,
      name: 'Marija',
      fullName: 'Marija Petrović',
      phone: '+381 64 222 3344',
      email: 'marija@lunapark.rs',
      providerIds: ['lunapark-detelinara', 'lunapark-ketering'],
    },
    {
      id: OWNER_DRAGAN,
      name: 'Dragan',
      fullName: 'Dragan Jovanović',
      phone: '+381 63 111 2233',
      email: 'dragan@baloncic.rs',
      providerIds: ['igraonica-baloncic', 'igraonica-zvoncic'],
    },
  ];
}

export function buildSeed(today = todayIso()): DemoState {
  const cities = structuredClone(CITIES);
  const owners = buildOwners();
  const providers = applyAdminSeed(buildProviders(today), owners, cities, today);
  const party = buildVukParty(today, providers);
  const inquiries = [...buildInquiries(today, providers), ...party.inquiries];
  const reviews = buildReviews(today, providers);
  const blocks = keepPitchSlotsFree(today, buildBlocks(today, providers, inquiries));
  const offers = buildOffers(today, providers, { inquiries, blocks });
  applySeedSnapshots(inquiries, providers, offers);
  // The seeded pending review came from a party booked here.
  for (const r of reviews.filter((x) => x.status === 'pending')) r.inquiryId ??= `q-portal-${r.id}`;
  return {
    version: SEED_VERSION,
    seedDate: today,
    cities,
    amenities: structuredClone(AMENITIES),
    providers,
    blocks,
    inquiries,
    owners,
    reviews: [...adminReviews(today), ...reviews],
    subscriptions: [
      {
        ownerId: OWNER_LOOMPA,
        providerId: 'loompa-land',
        plan: 'pro-monthly',
        // Far enough out that the panel home opens without an expiry warning.
        until: addDays(today, 25),
        autoRenew: false,
        invoices: [
          {
            id: 'inv-open',
            number: 'R-2026-1342',
            date: addDays(today, -1),
            amount: 1500,
            status: 'open' as const,
            plan: 'pro-monthly' as const,
            period: 'sledeći mesec',
          },
          ...[0, 1, 2].map((i) => ({
            id: `inv-${i}`,
            number: `R-2026-${String(1187 - i * 231).padStart(4, '0')}`,
            date: addDays(today, -25 - i * 30),
            amount: 1500,
            status: 'paid' as const,
            plan: 'pro-monthly' as const,
            period: ['ovaj mesec', 'prošli mesec', 'pre dva meseca'][i],
            paidOn: addDays(today, -20 - i * 30),
            method: 'transfer' as const,
          })),
        ],
      },
      {
        ownerId: OWNER_MARIJA,
        providerId: 'lunapark-detelinara',
        plan: 'pro-yearly',
        until: addDays(today, 140),
        autoRenew: true,
        invoices: [],
      },
      {
        ownerId: OWNER_DRAGAN,
        providerId: 'igraonica-baloncic',
        plan: 'trial',
        until: addDays(today, 18),
        autoRenew: false,
        invoices: [],
      },
      ...adminSubscriptions(today),
    ],
    plans: [party.plan],
    invitations: [buildVukInvitation(today, party.inquiries[0])],
    offers,
    prospects: buildProspects(today),
    promoCodes: buildPromoCodes(today),
    searchMisses: SEARCH_MISSES,
    session: {
      role: 'parent',
      ownerId: OWNER_LOOMPA,
      activeProviderId: 'loompa-land',
      ownerSignedIn: true,
      favorites: ['kuca-cuda', 'igraonica-carolija'],
    },
  };
}
