import {
  City,
  InviteEvent,
  Owner,
  PromoCode,
  Prospect,
  Provider,
  ProviderAdmin,
  Review,
  SearchMiss,
  Subscription,
} from '../../core/models';
import { addDays, timestampAt } from '../../shared/util/dates';
import { chance } from './random';
import { minutesAgo } from './inquiries';
import { withPhoto } from './photos';

const OWNER_NAMES = [
  'Ana',
  'Milan',
  'Ivana',
  'Nemanja',
  'Tamara',
  'Dejan',
  'Jovana',
  'Stefan',
  'Maja',
  'Nikola',
  'Sanja',
  'Bojan',
];

function phoneFor(key: string): string {
  const n = Math.floor(chance(key + 'tel') * 9_000_000) + 1_000_000;
  const s = String(n);
  return `+381 6${1 + Math.floor(chance(key) * 5)} ${s.slice(0, 3)} ${s.slice(3)}`;
}

function claimed(p: Provider, today: string, owner?: Owner): ProviderAdmin {
  const name = owner?.name ?? OWNER_NAMES[Math.floor(chance(p.id + 'own') * OWNER_NAMES.length)];
  const sent = timestampAt(p.createdAt, 11, 15);
  return {
    ownerName: name,
    ownerPhone: owner?.phone ?? phoneFor(p.id),
    ownerEmail: owner?.email,
    claim: 'claimed',
    lastActiveAt: timestampAt(addDays(today, -Math.floor(chance(p.id + 'act') * 7)), 10, 30),
    invites: [
      { at: sent, kind: 'sent', via: 'viber', to: owner?.phone ?? phoneFor(p.id) },
      { at: timestampAt(p.createdAt, 18, 40), kind: 'claimed' },
    ],
    history: [
      {
        id: `${p.id}-v1`,
        at: timestampAt(addDays(p.createdAt, 1), 12, 0),
        by: 'Branimir',
        role: 'admin',
        summary: 'Prva objava',
        outcome: 'published',
      },
    ],
  };
}

/** A copy of a seeded venue in another city, for the cities screen. */
function cityVenue(
  base: Provider,
  city: City,
  id: string,
  name: string,
  status: Provider['status'],
  today: string,
): Provider {
  return {
    ...structuredClone(base),
    id,
    slug: id,
    name,
    cityId: city.id,
    districtId: '',
    area: city.name,
    address: `${city.name}, centar`,
    lat: city.lat + 0.004,
    lng: city.lng - 0.003,
    status,
    rating: 0,
    reviewCount: 0,
    ownerId: undefined,
    profileCompletion: status === 'draft' ? 45 : 100,
    createdAt: addDays(today, -6),
  };
}

/**
 * The portal team's view of the seed: who claimed which profile, what waits for review,
 * invitations, change history, and a few extra profiles in cities that aren't open yet.
 */
export function applyAdminSeed(
  providers: Provider[],
  owners: Owner[],
  cities: City[],
  today: string,
): Provider[] {
  const byId = (id: string) => providers.find((p) => p.id === id)!;
  const city = (id: string) => cities.find((c) => c.id === id)!;

  const gusar = byId('mali-gusar');
  const extra: Provider[] = [
    cityVenue(gusar, city('beograd'), 'lavirint-zemun', 'Lavirint Zemun', 'draft', today),
    cityVenue(gusar, city('kragujevac'), 'igraonica-luna-kg', 'Igraonica Luna', 'published', today),
    cityVenue(gusar, city('kragujevac'), 'zeka-kg', 'Rođendaonica Zeka', 'draft', today),
    cityVenue(gusar, city('kraljevo'), 'bubica-kv', 'Igraonica Bubica', 'draft', today),
    cityVenue(gusar, city('subotica'), 'palic-su', 'Igraonica Palić', 'draft', today),
    {
      ...structuredClone(byId('foto-trenutak')),
      id: 'foto-kockica',
      slug: 'foto-kockica',
      name: 'Foto Kockica',
      districtId: 'petrovaradin',
      area: 'Petrovaradin',
      address: 'Petrovaradin, Novi Sad',
      status: 'draft',
      rating: 0,
      reviewCount: 0,
      profileCompletion: 60,
      createdAt: addDays(today, -4),
    },
  ];
  const all = [...providers, ...extra];

  for (const p of all) {
    const owner = owners.find((o) => o.providerIds.includes(p.id));
    p.admin = claimed(p, today, owner);
  }

  // Loompa Land: the owner sent the description and cover photo again after a return.
  const loompa = byId('loompa-land');
  const returnedAt = timestampAt(addDays(today, -2), 9, 40);
  loompa.changes = [
    {
      section: 'Slike',
      field: 'cover',
      label: 'Naslovna slika',
      photos: [{ label: 'Glavna sala', tone: 'accent', url: 'demo/photos/loompa-sala-2.webp' }],
      beforeNote: 'mutna',
    },
    {
      section: 'Osnovno',
      field: 'tagline',
      label: 'Opis',
      // Compared with what the owner sent the first time.
      before: `${loompa.tagline} Roditelji čekaju u kafiću. Pozovite 063 555 0101!`,
      after: `${loompa.tagline} Roditelji čekaju u kafiću uz pogled na decu.`,
    },
  ];
  loompa.pendingChanges = 2;
  loompa.resubmitted = true;
  loompa.submittedAt = minutesAgo(20);
  loompa.admin!.lastActiveAt = minutesAgo(20);
  loompa.admin!.history = [
    {
      id: 'll-v6',
      at: minutesAgo(20),
      by: 'Loompa Land',
      role: 'owner',
      summary: 'Opis, naslovna slika',
      outcome: 'waiting',
    },
    {
      id: 'll-v5',
      at: returnedAt,
      by: 'Branimir',
      role: 'admin',
      summary: 'Vraćeno na doradu',
      outcome: 'returned',
      comment: 'Naslovna slika je mutna. Uklonite broj telefona iz opisa.',
    },
    {
      id: 'll-v4',
      at: timestampAt(addDays(today, -7), 9, 5),
      by: 'Loompa Land',
      role: 'owner',
      summary: 'Paketi: cena',
      outcome: 'published',
      rows: [
        {
          field: 'Sa animatorom · cena',
          before: '1.200 din po detetu',
          after: '1.300 din po detetu',
        },
        {
          field: 'Sa animatorom · uključeno',
          before: 'Sve iz paketa Osnovni, animator ceo termin, pica i sendviči za decu',
          after:
            'Sve iz paketa Osnovni, animator ceo termin, pica i sendviči za decu, sto za slavljenika',
        },
        { field: 'Osnovni · najmanje dece', before: '8', after: '10' },
      ],
      restore: [
        {
          packageId: 'animator',
          price: 1200,
          includes: ['Sve iz paketa Osnovni', 'Animator ceo termin', 'Pica i sendviči za decu'],
        },
        { packageId: 'osnovni', minKids: 8 },
      ],
    },
    {
      id: 'll-v3',
      at: timestampAt(addDays(today, -14), 17, 30),
      by: 'Branimir',
      role: 'admin',
      summary: 'Kapara: rok za uplatu',
      outcome: 'published',
      rows: [{ field: 'Kapara · rok za uplatu', before: '5 dana', after: '3 dana' }],
    },
    {
      id: 'll-v1',
      at: timestampAt(addDays(today, -21), 12, 0),
      by: 'Branimir',
      role: 'admin',
      summary: 'Prva objava',
      outcome: 'published',
    },
  ];

  // A brand-new profile, sent yesterday.
  const planeta = byId('planeta-igre');
  planeta.status = 'review';
  planeta.rating = 0;
  planeta.reviewCount = 0;
  planeta.submittedAt = minutesAgo(19 * 60);
  planeta.createdAt = addDays(today, -2);
  planeta.admin = {
    ...planeta.admin!,
    ownerName: 'Nemanja',
    lastActiveAt: minutesAgo(19 * 60),
    history: [
      {
        id: 'pi-v1',
        at: minutesAgo(19 * 60),
        by: 'Nemanja',
        role: 'owner',
        summary: 'Ceo profil',
        outcome: 'waiting',
      },
    ],
  };

  // Three new photos on a published profile.
  const secerko = byId('secerko');
  secerko.changes = [
    {
      section: 'Slike',
      field: 'photos',
      label: 'Nove slike',
      photos: [
        withPhoto({ label: 'Torta sa jednorogom', tone: 'lavender' }),
        withPhoto({ label: 'Slatki sto', tone: 'accent' }),
        withPhoto({ label: 'Mafini', tone: 'warning' }),
      ],
    },
  ];
  secerko.pendingChanges = 1;
  secerko.submittedAt = minutesAgo(4 * 60);

  // A new name: the live profile keeps the old one until it's approved.
  const corner = byId('mali-svet-detelinara');
  corner.name = 'Kids Corner Detelinara';
  corner.changes = [
    {
      section: 'Osnovno',
      field: 'name',
      label: 'Naziv',
      before: 'Kids Corner Detelinara',
      after: 'Mali Svet Detelinara',
    },
  ];
  corner.pendingChanges = 1;
  corner.submittedAt = minutesAgo(26 * 60);

  // Returned for changes, hidden, and long inactive.
  const kockica = byId('kockica');
  kockica.status = 'returned';
  kockica.reviewComment = 'Dodajte bar tri slike prostora i cenu paketa za ceo prostor.';
  kockica.reviewIssues = ['Slike · Bar 3 slike', 'Paketi · Ceo prostor'];
  kockica.admin!.lastActiveAt = timestampAt(addDays(today, -2), 16, 10);
  kockica.admin!.history.unshift({
    id: 'kc-v2',
    at: timestampAt(addDays(today, -2), 11, 20),
    by: 'Branimir',
    role: 'admin',
    summary: 'Vraćeno na doradu',
    outcome: 'returned',
    comment: kockica.reviewComment,
  });

  const zvrk = byId('zvrk');
  zvrk.status = 'paused';
  zvrk.admin!.hidden = { reason: 'Na zahtev vlasnika', at: timestampAt(addDays(today, -9), 10, 0) };

  byId('igraonica-zabac').admin!.lastActiveAt = timestampAt(addDays(today, -64), 12, 0);
  byId('dvorac-bajka').admin!.lastActiveAt = timestampAt(addDays(today, -41), 9, 0);

  // Made by the admin, the owner opened the link but never set a password.
  const kodBake = byId('ketering-kod-bake');
  const created = addDays(today, -32);
  const resent = addDays(today, -8);
  const invites: InviteEvent[] = [
    { at: timestampAt(addDays(resent, 7), 14, 2), kind: 'expired' },
    { at: timestampAt(resent, 18, 40), kind: 'opened' },
    { at: timestampAt(resent, 14, 2), kind: 'sent', via: 'viber', to: '+381 64 777 2233' },
    {
      at: timestampAt(created, 11, 15),
      kind: 'sent',
      via: 'sms',
      to: '+381 64 777 2233',
      unopened: true,
    },
  ];
  kodBake.admin = {
    ownerName: 'Gordana',
    ownerPhone: '+381 64 777 2233',
    claim: 'opened',
    createdByAdmin: created,
    invites,
    history: [
      {
        id: 'kb-v1',
        at: timestampAt(created, 11, 0),
        by: 'Branimir',
        role: 'admin',
        summary: 'Prva objava',
        outcome: 'published',
      },
    ],
  };

  for (const id of ['foto-kockica', 'lavirint-zemun']) {
    const p = all.find((x) => x.id === id)!;
    p.admin = {
      ownerName: id === 'foto-kockica' ? 'Vesna' : 'Uroš',
      ownerPhone: phoneFor(id),
      claim: 'invited',
      createdByAdmin: p.createdAt,
      invites: [
        {
          at: timestampAt(p.createdAt, 12, 30),
          kind: 'sent',
          via: 'sms',
          to: phoneFor(id),
          unopened: true,
        },
      ],
      history: [],
    };
  }
  const nada = byId('torte-nada');
  nada.admin = { claim: 'none', createdByAdmin: nada.createdAt, invites: [], history: [] };

  return all;
}

/** Subscriptions of owners outside the demo, for the payments screen. */
export function adminSubscriptions(today: string): Subscription[] {
  const rows: [string, Subscription['plan'], number, string?][] = [
    ['mali-svet-detelinara', 'pro-monthly', -5, 'R-2026-1288'],
    ['igraonica-kengur', 'pro-monthly', -2, 'R-2026-1301'],
    ['animator-bubamara', 'pro-monthly', -1, 'R-2026-1309'],
    ['secerko', 'pro-monthly', 9],
    ['baloni-duga', 'pro-yearly', 95],
    ['kuca-cuda', 'pro-monthly', 21],
    ['zeleni-kutak', 'pro-monthly', 17],
    ['igraonica-carolija', 'pro-monthly', 26],
    ['igraonica-hopsasa', 'pro-monthly', 12],
    ['mali-gusar', 'trial', 40],
    ['klovn-zika', 'trial', 62],
    ['svemir', 'trial', 33],
  ];
  return rows.map(([providerId, plan, days, open]) => {
    const until = addDays(today, days);
    const amount = plan === 'pro-yearly' ? 15000 : 1500;
    const paidOn = addDays(until, plan === 'pro-yearly' ? -365 : -30);
    return {
      ownerId: `own-${providerId}`,
      providerId,
      plan,
      until,
      autoRenew: false,
      invoices:
        plan === 'trial'
          ? []
          : [
              ...(open
                ? [
                    {
                      id: `inv-${providerId}-open`,
                      number: open,
                      date: until,
                      amount,
                      status: 'overdue' as const,
                      plan,
                      period: 'sledeći mesec',
                    },
                  ]
                : []),
              {
                id: `inv-${providerId}-paid`,
                number: `R-2026-${String(1100 + Math.floor(chance(providerId) * 180))}`,
                date: paidOn,
                amount,
                status: 'paid' as const,
                plan,
                period: 'ovaj mesec',
                paidOn,
                method: 'transfer' as const,
              },
            ],
    };
  });
}

/** Reviews the admin still has to approve, plus one that was turned down. */
export function adminReviews(today: string): Review[] {
  const r = (
    id: string,
    providerId: string,
    author: string,
    days: number,
    rating: number,
    text: string,
    fromBooking = true,
  ): Review => ({
    id,
    providerId,
    author,
    date: addDays(today, -days),
    kids: 14,
    childAge: 6,
    rating,
    text,
    inquiryId: fromBooking ? `q-portal-${id}` : undefined,
    status: 'pending',
  });
  return [
    r(
      'ar-jelena',
      'loompa-land',
      'Jelena M.',
      10,
      5,
      'Animator je bio sjajan, deca nisu htela kući. Roditelji su imali gde da sednu uz kafu.',
    ),
    r(
      'ar-ivan',
      'secerko',
      'Ivan P.',
      9,
      4,
      'Torta odlična, samo je dostava kasnila pola sata. Za info pozovite me 064 222 1111.',
    ),
    r(
      'ar-sanja',
      'mali-svet-detelinara',
      'Sanja K.',
      17,
      2,
      'Bilo je hladno u sali, a animator je otišao 15 minuta ranije.',
    ),
    r('ar-marko', 'animator-bubamara', 'Marko', 3, 1, 'Najgori ikada, ne preporučujem!!!', false),
    r(
      'ar-milica',
      'igraonica-baloncic',
      'Milica S.',
      6,
      5,
      'Sve je bilo organizovano do detalja, a dvorište je deci bilo najveća zabava.',
    ),
    {
      ...r(
        'ar-petar',
        'igraonica-kengur',
        'Petar',
        12,
        3,
        'Solidno, ali posetite i našu igraonicu Skok na Telepu, imamo popust!',
        false,
      ),
      status: 'hidden',
      rejectReason: 'Reklama',
    },
  ];
}

export function buildProspects(today: string): Prospect[] {
  const p = (
    id: string,
    name: string,
    category: Prospect['category'],
    contact: string,
    districtId: string,
    status: Prospect['status'],
    note?: string,
    next?: number,
    person?: string,
    phone?: string,
  ): Prospect => ({
    id,
    name,
    category,
    contact,
    districtId,
    status,
    note,
    nextStep: next === undefined ? undefined : addDays(today, next),
    person,
    phone,
  });
  return [
    p(
      'pp-skocko',
      'Igraonica Skočko',
      'venue',
      'Dejan · 064 112 3344',
      'novo-naselje',
      'interested',
      'Želi probni period; slike šalje do petka.',
      1,
      'Dejan',
      '+381 64 112 3344',
    ),
    p(
      'pp-leptiric',
      'Kafe-igraonica Leptirić',
      'venue',
      'leptiric.ns@gmail.com',
      'detelinara',
      'todo',
      'Preporuka od Baloni Duga.',
      0,
    ),
    p(
      'pp-dunja',
      'Torte Dunja',
      'cake',
      'Dunja · 063 980 1100',
      'veternik',
      'visited',
      'Radi samo vikendom, najviše 4 torte.',
      6,
      'Dunja',
      '+381 63 980 1100',
    ),
    p('pp-leo', 'Mađioničar Leo', 'animator', '@leo.magija (Instagram)', 'centar', 'todo'),
    p(
      'pp-arena',
      'Sportska sala Arena',
      'venue',
      'recepcija · 021 455 600',
      'liman',
      'declined',
      'Ne rade dečje proslave od septembra.',
    ),
    p(
      'pp-med',
      'Ketering Med i mleko',
      'catering',
      'Vesna · 062 300 7788',
      'petrovaradin',
      'interested',
      'Traži da mi napravimo profil.',
      2,
      'Vesna',
      '+381 62 300 7788',
    ),
    p(
      'pp-mila',
      'Torte Mila',
      'cake',
      'Mila · 065 410 2020',
      'kamenica',
      'interested',
      'Poslala meni i cene mejlom, može profil.',
      0,
      'Mila',
      '+381 65 410 2020',
    ),
    p(
      'pp-lavirint',
      'Igraonica Lavirint',
      'venue',
      '021 633 120',
      'telep',
      'todo',
      'Otvaraju se u decembru.',
      14,
    ),
    p(
      'pp-dusko',
      'Animator Duško',
      'animator',
      'Duško · 061 222 9090',
      'satelit',
      'visited',
      'Doneo flajere, razmišlja.',
      5,
      'Duško',
      '+381 61 222 9090',
    ),
    p(
      'pp-balonko',
      'Balonko dekor',
      'decor',
      '@balonko.ns',
      'klisa',
      'interested',
      'Hoće godišnji plan ako ima popust.',
      3,
    ),
    p(
      'pp-fotovesna',
      'Foto Vesna',
      'photo',
      '064 818 1818',
      'grbavica',
      'declined',
      'Radi samo venčanja.',
    ),
    p('pp-kalimero', 'Igraonica Kalimero', 'venue', '063 101 2020', 'adice', 'todo'),
  ];
}

export function buildPromoCodes(today: string): PromoCode[] {
  const year = today.slice(0, 4);
  return [
    { code: 'NOVISAD10', text: '−10% na 1 fakturu', until: `${year}-12-31`, used: 7, limit: 50 },
    { code: 'PRVIMESEC', text: 'prvi mesec besplatno', used: 12 },
    { code: `LETO${year}`, text: '−20% na godišnji', until: `${year}-08-31`, used: 4, limit: 20 },
  ];
}

export const SEARCH_MISSES: SearchMiss[] = [
  { text: 'subota posle podne · 30+ dece · Petrovaradin', count: 7 },
  { text: 'Ketering · Futog', count: 5 },
  { text: 'nedelja pre podne · Veternik', count: 4 },
  { text: 'Animator na engleskom', count: 3 },
  { text: 'Rođendaonica sa bazenom', count: 3 },
  { text: 'Torta bez glutena · Sremska Kamenica', count: 2 },
];
