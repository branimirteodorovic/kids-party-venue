import {
  Amenity,
  CalendarBlock,
  City,
  Inquiry,
  Invitation,
  Owner,
  ParentAccount,
  Provider,
  Review,
  Session,
  Subscription,
} from '../../core/models';
import { addDays, todayIso } from '../../shared/util/dates';
import { AMENITIES, CITIES } from './catalog';
import { buildProviders, OWNER_DRAGAN, OWNER_MARIJA } from './providers';
import { buildBlocks, buildInquiries, buildReviews } from './inquiries';
import { PartyPlan } from '../../core/domain/plan';
import { buildVukInvitation, buildVukParty } from './party';

export const SEED_VERSION = 11;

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
  /** The parent's optional account (email or Google). */
  account?: ParentAccount;
  session: Session;
}

export function buildSeed(today = todayIso()): DemoState {
  const providers = buildProviders(today);
  const party = buildVukParty(today, providers);
  const inquiries = [...buildInquiries(today, providers), ...party.inquiries];
  return {
    version: SEED_VERSION,
    seedDate: today,
    cities: structuredClone(CITIES),
    amenities: AMENITIES,
    providers,
    blocks: buildBlocks(today, providers, inquiries),
    inquiries,
    owners: [
      {
        id: OWNER_MARIJA,
        name: 'Marija',
        fullName: 'Marija Petrović',
        phone: '+381 64 222 3344',
        email: 'marija@lunapark.rs',
        providerIds: ['lunapark-liman', 'lunapark-detelinara', 'lunapark-ketering'],
      },
      {
        id: OWNER_DRAGAN,
        name: 'Dragan',
        fullName: 'Dragan Jovanović',
        phone: '+381 63 111 2233',
        email: 'dragan@baloncic.rs',
        providerIds: ['igraonica-baloncic', 'igraonica-zvoncic'],
      },
    ],
    reviews: buildReviews(today, providers),
    subscriptions: [
      {
        ownerId: OWNER_MARIJA,
        plan: 'pro-monthly',
        until: addDays(today, 5),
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
        ownerId: OWNER_DRAGAN,
        plan: 'trial',
        until: addDays(today, 18),
        autoRenew: false,
        invoices: [],
      },
    ],
    plans: [party.plan],
    invitations: [buildVukInvitation(today, party.inquiries[0])],
    session: {
      role: 'parent',
      ownerId: OWNER_MARIJA,
      activeProviderId: 'lunapark-liman',
      ownerSignedIn: true,
      favorites: ['kuca-cuda', 'igraonica-carolija'],
    },
  };
}
