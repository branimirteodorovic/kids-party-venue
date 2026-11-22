import {
  DepositPolicy,
  Extra,
  PackageOption,
  Provider,
  ProviderCategory,
  ServiceInfo,
  SlotTemplate,
  WeeklySchedule,
  GoogleRating,
  VenueFaq,
} from '../../core/models';
import { PhotoData, PhotoTone } from '../../shared/ui/media/photo';
import { addDays } from '../../shared/util/dates';
import { withPhoto } from './photos';

const WEEKEND: SlotTemplate[] = [
  { start: '10:00', end: '12:00' },
  { start: '12:30', end: '14:30' },
  { start: '15:00', end: '17:00' },
  { start: '17:00', end: '19:00' },
  { start: '19:30', end: '21:30' },
];
const WEEKDAY: SlotTemplate[] = [
  { start: '10:00', end: '12:00' },
  { start: '13:00', end: '15:00' },
  { start: '16:00', end: '18:00' },
  { start: '18:30', end: '20:30' },
];
const WEEKEND_3H: SlotTemplate[] = [
  { start: '10:00', end: '13:00' },
  { start: '13:00', end: '16:00' },
  { start: '16:30', end: '19:30' },
];
const WEEKDAY_3H: SlotTemplate[] = [
  { start: '13:00', end: '16:00' },
  { start: '16:30', end: '19:30' },
];

/** Monday–Friday + Saturday, Sunday. `closed` lists closed weekdays (0 = Monday). */
function schedule(
  weekday: SlotTemplate[],
  weekend: SlotTemplate[],
  closed: number[] = [],
): WeeklySchedule {
  return [0, 1, 2, 3, 4, 5, 6].map((d) => (closed.includes(d) ? [] : d >= 5 ? weekend : weekday));
}

const TONES: PhotoTone[] = ['primary', 'accent', 'paid', 'sunken', 'lavender', 'info'];

function photos(labels: string[], offset = 0, variant = 0): PhotoData[] {
  return labels.map((label, i) =>
    withPhoto({ label, tone: TONES[(i + offset) % TONES.length] }, variant + i),
  );
}

const VENUE_PHOTOS = [
  'Glavna sala',
  'Dvorište',
  'Trampolina',
  'Sto za slavljenika',
  'Kafić za roditelje',
  'Lavirint',
  'Sala za žurke',
  'Kutak za bebe',
  'Ulaz',
  'Dekoracija',
  'Torta na stolu',
  'Igra sa animatorom',
];

/** Venues in the same city get different covers: eight cover photos, two shots of each. */
const VENUE_COVERS = [
  'Glavna sala',
  'Lavirint',
  'Trampolina',
  'Sto za slavljenika',
  'Dekoracija',
  'Dvorište',
  'Ulaz',
  'Sala za žurke',
];

function venuePhotos(n: number): PhotoData[] {
  const cover = VENUE_COVERS[n % VENUE_COVERS.length];
  const variant = Math.floor(n / VENUE_COVERS.length);
  return photos([cover, ...VENUE_PHOTOS.filter((l) => l !== cover)], n, variant);
}

function withCovers(list: Provider[]): Provider[] {
  const perCity = new Map<string, number>();
  for (const p of list.filter((x) => x.category === 'venue')) {
    const n = perCity.get(p.cityId) ?? 0;
    perCity.set(p.cityId, n + 1);
    p.photos = venuePhotos(n);
  }
  return list;
}

function deposit(amount: number, overrides: Partial<DepositPolicy> = {}): DepositPolicy {
  return {
    amount,
    dueDays: 3,
    freeCancelDays: 14,
    changeKidsDays: 3,
    payOnDay: 'gotovinom ili karticom',
    ...overrides,
  };
}

function standardPackages(
  base: number,
  animator: number,
  whole: number,
  wholeKids = 30,
): PackageOption[] {
  return [
    {
      id: 'osnovni',
      name: 'Osnovni',
      pricing: 'perChild',
      price: base,
      minKids: 10,
      durationHours: 2,
      includes: ['Ceo prostor i dvorište', 'Sokovi i voda', 'Grickalice', 'Pozivnice (digitalne)'],
    },
    {
      id: 'animator',
      name: 'Sa animatorom',
      pricing: 'perChild',
      price: animator,
      minKids: 12,
      durationHours: 2,
      popular: true,
      includes: [
        'Sve iz paketa Osnovni',
        'Animator ceo termin',
        'Pica i sendviči za decu',
        'Sto za slavljenika',
      ],
    },
    {
      id: 'ceo-prostor',
      name: 'Ceo prostor',
      pricing: 'flat',
      price: whole,
      minKids: 1,
      maxKids: wholeKids,
      durationHours: 3,
      includes: ['Sve iz paketa Sa animatorom', 'Prostor samo za vas', 'Kafa i sokovi za odrasle'],
    },
  ];
}

/**
 * Loompa Land's real price list: one price for the whole party, more on the weekend, 700 din
 * for each child over the package, and one activity to pick.
 */
const LOOMPA_ACTIVITIES = ['Diskoteka', 'Svetleća krila', 'Facepainting'];
const LOOMPA_PACKAGES: PackageOption[] = [
  {
    id: 'osnovni',
    name: 'Osnovni',
    pricing: 'flat',
    price: 15000,
    weekendPrice: 18000,
    minKids: 1,
    includedKids: 25,
    extraKidPrice: 700,
    durationHours: 2,
    includes: ['2 animatora', 'Igraonica i lavirint samo za vas'],
    activities: LOOMPA_ACTIVITIES,
  },
  {
    id: 'srednji',
    name: 'Srednji',
    pricing: 'flat',
    price: 20000,
    weekendPrice: 22000,
    minKids: 1,
    includedKids: 35,
    extraKidPrice: 700,
    durationHours: 2,
    popular: true,
    includes: ['3 animatora', 'Igra unutra i u dvorištu'],
    activities: LOOMPA_ACTIVITIES,
  },
  {
    id: 'krstenje',
    name: 'Krštenje i 1. rođendan',
    pricing: 'flat',
    price: 25000,
    weekendPrice: 30000,
    minKids: 1,
    durationHours: 2,
    includes: ['Fotograf', 'Dekoracija', 'Ozvučenje', 'Mogućnost produžetka'],
  },
];

/** Weekdays 16:30 and 19:00, four on Saturday and four on Sunday, an hour later. */
const LOOMPA_WEEKDAY: SlotTemplate[] = [
  { start: '16:30', end: '18:30' },
  { start: '19:00', end: '21:00' },
];
const LOOMPA_SATURDAY: SlotTemplate[] = [
  { start: '10:00', end: '12:00' },
  { start: '12:30', end: '14:30' },
  { start: '15:00', end: '17:00' },
  { start: '17:30', end: '19:30' },
];
const LOOMPA_SUNDAY: SlotTemplate[] = [
  { start: '11:00', end: '13:00' },
  { start: '13:30', end: '15:30' },
  { start: '16:00', end: '18:00' },
  { start: '18:30', end: '20:30' },
];

const STANDARD_EXTRAS: Extra[] = [
  { id: 'sat', name: 'Dodatni sat', price: 3000 },
  { id: 'torta', name: 'Torta iz naše poslastičarnice', note: '2 kg', price: 5000 },
  { id: 'baloni', name: 'Dekoracija balonima', price: 2500 },
  { id: 'fotograf', name: 'Fotograf', note: '1 sat', price: 4000 },
];

const STANDARD_FAQ: VenueFaq = {
  cake: 'no',
  drinks: 'no',
  party: 'private',
  card: true,
  animator: 'fee',
  extra: [{ q: 'Možemo li doneti svoju dekoraciju?', a: 'Da, možete ući 30 minuta pre termina.' }],
};

interface VenueInput {
  id: string;
  name: string;
  district: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  reviews: number;
  kids: number;
  adults: number;
  minAge?: number;
  maxAge?: number;
  amenities: string[];
  tagline: string;
  packages: PackageOption[];
  occupancy: number;
  sponsored?: boolean;
  ownerId?: string;
  city?: string;
  status?: Provider['status'];
  schedule?: WeeklySchedule;
  deposit?: DepositPolicy;
  responseHours?: number;
  completion?: number;
  createdDaysAgo?: number;
  /** Merged over STANDARD_FAQ. */
  faq?: VenueFaq;
}

function venue(v: VenueInput, today: string): Provider {
  return {
    id: v.id,
    slug: v.id,
    name: v.name,
    category: 'venue',
    cityId: v.city ?? 'novi-sad',
    districtId: v.district,
    area: v.area,
    address: v.address,
    lat: v.lat,
    lng: v.lng,
    phone: '+381 64 123 4567',
    ownerId: v.ownerId,
    status: v.status ?? 'published',
    sponsored: v.sponsored ?? false,
    rating: v.rating,
    reviewCount: v.reviews,
    tagline: v.tagline,
    photos: venuePhotos(0),
    kidsCapacity: v.kids,
    adultsCapacity: v.adults,
    minAge: v.minAge ?? 3,
    maxAge: v.maxAge ?? 10,
    amenityIds: v.amenities,
    facts: [],
    packages: v.packages,
    extras: STANDARD_EXTRAS,
    faq: structuredClone({ ...STANDARD_FAQ, ...v.faq }),
    deposit: v.deposit ?? deposit(5000),
    schedule: v.schedule ?? schedule(WEEKDAY, WEEKEND),
    responseHours: v.responseHours ?? 3,
    occupancy: v.occupancy,
    profileCompletion: v.completion ?? 100,
    createdAt: addDays(today, -(v.createdDaysAgo ?? 60)),
  };
}

interface ServiceInput {
  id: string;
  name: string;
  category: ProviderCategory;
  district: string;
  area: string;
  rating: number;
  reviews: number;
  tagline: string;
  service: ServiceInfo;
  packages: PackageOption[];
  photoLabels: string[];
  ownerId?: string;
  status?: Provider['status'];
  city?: string;
  lat: number;
  lng: number;
  sponsored?: boolean;
}

function service(s: ServiceInput, today: string): Provider {
  return {
    id: s.id,
    slug: s.id,
    name: s.name,
    category: s.category,
    cityId: s.city ?? 'novi-sad',
    districtId: s.district,
    area: s.area,
    address: `${s.area}, Novi Sad`,
    lat: s.lat,
    lng: s.lng,
    phone: '+381 63 555 0101',
    ownerId: s.ownerId,
    status: s.status ?? 'published',
    sponsored: s.sponsored ?? false,
    rating: s.rating,
    reviewCount: s.reviews,
    tagline: s.tagline,
    photos: photos(s.photoLabels, 1),
    kidsCapacity: 60,
    adultsCapacity: 0,
    minAge: 0,
    maxAge: 14,
    amenityIds: [],
    facts: [],
    packages: s.packages,
    extras: [],
    faq: {},
    deposit: deposit(3000, { freeCancelDays: 7, changeKidsDays: 2, payOnDay: 'pri preuzimanju' }),
    schedule: schedule(WEEKDAY, WEEKEND),
    responseHours: 4,
    occupancy: 0.2,
    service: s.service,
    profileCompletion: 100,
    createdAt: addDays(today, -45),
  };
}

/** The pitch venue's account, the one the owner panel opens on. */
/** What the demo "Google Places" search finds for venues that have a Google profile. */
export const GOOGLE_PLACES: Record<string, GoogleRating> = {
  'loompa-land': {
    rating: 4.9,
    count: 384,
    url: 'https://maps.google.com/?cid=9055765862577733715',
  },
  'igraonica-baloncic': { rating: 4.7, count: 112, url: 'https://maps.google.com/' },
};

export const OWNER_LOOMPA = 'loompa';
export const OWNER_MARIJA = 'marija';
export const OWNER_DRAGAN = 'dragan';

/** Loompa Land's own photos (from their gallery), cover first. */
const LOOMPA_PHOTOS: [string, string][] = [
  ['Sto za slavljenika', 'loompa-sto'],
  ['Glavna sala', 'loompa-sala'],
  ['Lavirint', 'loompa-lavirint'],
  ['Dvorište', 'loompa-dvoriste'],
  ['Kafić za roditelje', 'loompa-kafic'],
  ['Dekoracija', 'loompa-dekoracija'],
  ['Lavirint', 'loompa-lavirint-2'],
  ['Dvorište sa ljuljaškama', 'loompa-dvoriste-2'],
  ['Kafić sa pogledom na dvorište', 'loompa-kafic-2'],
  ['Kutak za igru', 'loompa-kutak'],
  ['Kuhinjica', 'loompa-kuhinjica'],
  ['Spolja', 'loompa-spolja'],
];

export function buildProviders(today: string): Provider[] {
  const baloncic = venue(
    {
      id: 'igraonica-baloncic',
      name: 'Igraonica Balončić',
      district: 'liman',
      area: 'Liman 2',
      address: 'Fruškogorska 12',
      lat: 45.2433,
      lng: 19.8468,
      rating: 4.8,
      reviews: 36,
      kids: 30,
      adults: 25,
      amenities: ['yard', 'parking', 'ac', 'no-smoking', 'cafe', 'trampoline', 'changing-table'],
      faq: {
        cake: 'fee',
        drinks: 'fee',
        drinksFee: 2000,
        allergies: 'Javite pri rezervaciji. Pica može i bez glutena, uz doplatu 200 din po komadu.',
        overCapacity: 'Primamo do 30 dece — preko toga nema dovoljno mesta za igru.',
        animator: 'yes',
        extra: [
          { q: 'Možemo li doneti svoju dekoraciju?', a: 'Da, možete ući 30 minuta pre termina.' },
          { q: 'Da li deca nose obuću u igraonici?', a: 'Ne, u čarapama su. Ponesite rezervne.' },
        ],
      },
      tagline: 'Svetla igraonica sa dvorištem i trampolinom, za decu od 3 do 10 godina.',
      packages: standardPackages(1000, 1300, 20000),
      occupancy: 0.45,
      ownerId: OWNER_DRAGAN,
      responseHours: 3,
    },
    today,
  );
  baloncic.facts = [
    { icon: 'users', title: 'do 30 dece', note: 'i do 25 odraslih' },
    { icon: 'baby', title: '3–10 godina', note: 'uzrast' },
    { icon: 'clock', title: '2 sata', note: 'trajanje termina' },
    { icon: 'square-parking', title: 'Parking', note: 'besplatan, 10 mesta' },
    { icon: 'trees', title: 'Dvorište', note: 'ograđeno, 120 m²' },
    { icon: 'snowflake', title: 'Klima', note: 'u svim prostorijama' },
    { icon: 'ban', title: 'Nepušački', note: 'pušenje samo u dvorištu' },
    { icon: 'armchair', title: 'Kafić', note: 'za roditelje' },
  ];
  baloncic.google = { ...GOOGLE_PLACES['igraonica-baloncic'] };
  // Examples of the other pricing rules: a discount for big groups and a package variant.
  baloncic.packages[1].groupDiscount = { fromKids: 25, percent: 10 };
  baloncic.packages[2].variants = [
    { id: 'pice-odrasli', name: 'Sa pićem za odrasle', surcharge: 5000 },
  ];
  baloncic.allTime = { rating: 4.6, count: 49 };
  baloncic.transit = 'Autobus 4 i 9, stanica na 200 m';
  baloncic.parking = 'Besplatan parking ispred, 10 mesta';

  const loompa = venue(
    {
      id: 'loompa-land',
      name: 'Loompa Land',
      district: 'adice',
      area: 'Adice',
      address: 'Sopoćanska 50',
      lat: 45.23952,
      lng: 19.78594,
      rating: 4.9,
      reviews: 41,
      kids: 40,
      adults: 45,
      amenities: [
        'yard',
        'parking',
        'ac',
        'no-smoking',
        'parents-room',
        'cafe',
        'maze',
        'animator',
        'accessible',
        'wifi',
        'changing-table',
        'nursing-room',
      ],
      tagline:
        'Igra napolju i unutra, veliki lavirint i kafić za roditelje — proslava samo za vas i vaše goste.',
      packages: LOOMPA_PACKAGES.map((pk) => structuredClone(pk)),
      schedule: [...[0, 1, 2, 3, 4].map(() => LOOMPA_WEEKDAY), LOOMPA_SATURDAY, LOOMPA_SUNDAY],
      occupancy: 0,
      ownerId: OWNER_LOOMPA,
      minAge: 1,
      responseHours: 2,
      completion: 70,
      faq: {
        cake: 'fee',
        allergies: 'Javite pri rezervaciji, pa prilagodimo grickalice i sokove.',
        overCapacity: 'Svako dete preko broja u paketu doplaćuje se 700 din, do 40 dece ukupno.',
      },
    },
    today,
  );
  loompa.facts = [
    { icon: 'users', title: 'do 40 dece', note: 'i do 45 odraslih' },
    { icon: 'baby', title: '1–10 godina', note: 'i prvi rođendani' },
    { icon: 'clock', title: '2 sata', note: 'trajanje termina' },
    { icon: 'trees', title: 'Dvorište', note: 'igra i napolju i unutra' },
    { icon: 'puzzle', title: 'Lavirint', note: 'veliki, za sve uzraste' },
    { icon: 'armchair', title: 'Kafić', note: '45 mesta za roditelje' },
    { icon: 'square-parking', title: 'Parking', note: 'obezbeđen za goste' },
    { icon: 'accessibility', title: 'Bez stepenica', note: 'i toalet za najmlađe' },
    { icon: 'baby', title: 'Za bebe', note: 'sto za presvlačenje i prostor za dojenje' },
  ];
  loompa.google = { ...GOOGLE_PLACES['loompa-land'] };
  loompa.tourUrl = 'https://loompaland.360.rs/index.html';
  loompa.allTime = { rating: 4.7, count: 58 };
  loompa.transit = 'Adice, Sopoćanska 50';
  loompa.parking = 'Obezbeđen parking za goste';

  const all = withCovers([
    baloncic,
    loompa,
    venue(
      {
        id: 'lunapark-detelinara',
        name: 'Lunapark Detelinara',
        faq: { party: 'shared' },
        district: 'detelinara',
        area: 'Detelinara',
        address: 'Rumenačka 54',
        lat: 45.2638,
        lng: 19.8187,
        rating: 4.6,
        reviews: 17,
        kids: 25,
        adults: 20,
        amenities: ['parking', 'ac', 'maze', 'animator', 'food'],
        tagline: 'Manji Lunapark, isti animatori — mirnija atmosfera za mlađu decu.',
        packages: standardPackages(900, 1200, 22000, 25),
        occupancy: 0,
        ownerId: OWNER_MARIJA,
        minAge: 2,
        maxAge: 8,
        completion: 90,
      },
      today,
    ),
    venue(
      {
        id: 'kuca-cuda',
        name: 'Kuća čuda',
        district: 'liman',
        area: 'Liman 4',
        address: 'Narodnog fronta 71',
        lat: 45.2381,
        lng: 19.8392,
        rating: 4.9,
        reviews: 52,
        kids: 40,
        adults: 30,
        amenities: [
          'yard',
          'parking',
          'ac',
          'no-smoking',
          'parents-room',
          'changing-table',
          'nursing-room',
        ],
        tagline: 'Kuća sa velikim dvorištem — ceo prostor samo za vašu proslavu.',
        packages: [
          {
            id: 'paket',
            name: 'Paket za 20 dece',
            pricing: 'flat',
            price: 18000,
            minKids: 1,
            maxKids: 20,
            durationHours: 3,
            popular: true,
            includes: [
              'Ceo prostor i dvorište',
              'Animator',
              'Sokovi i grickalice',
              'Kafa za odrasle',
            ],
          },
          {
            id: 'veliki',
            name: 'Veliki paket',
            pricing: 'flat',
            price: 25000,
            minKids: 1,
            maxKids: 40,
            durationHours: 3,
            includes: [
              'Sve iz Paketa za 20 dece',
              'Do 40 dece',
              'Pica za decu',
              'Tematska dekoracija',
            ],
          },
        ],
        occupancy: 0.55,
        sponsored: true,
        schedule: schedule(WEEKDAY_3H, WEEKEND_3H, [0]),
        deposit: deposit(8000),
      },
      today,
    ),
    venue(
      {
        id: 'mali-gusar',
        name: 'Mali gusar',
        district: 'liman',
        area: 'Liman 1',
        address: 'Bulevar cara Lazara 56',
        lat: 45.2474,
        lng: 19.8418,
        rating: 4.6,
        reviews: 19,
        kids: 20,
        adults: 15,
        amenities: ['yard', 'ac'],
        tagline: 'Gusarski brod, tobogan i bazen sa lopticama.',
        packages: standardPackages(1000, 1250, 17000, 20),
        occupancy: 0.5,
      },
      today,
    ),
    venue(
      {
        id: 'zeleni-kutak',
        name: 'Zeleni kutak',
        district: 'liman',
        area: 'Liman 3',
        address: 'Balzakova 22',
        lat: 45.2402,
        lng: 19.8481,
        rating: 4.7,
        reviews: 28,
        kids: 25,
        adults: 20,
        amenities: ['yard', 'parking', 'cafe'],
        tagline: 'Igraonica u zelenilu, sa voćnjakom i kućicom na drvetu.',
        packages: standardPackages(1300, 1600, 24000, 25),
        occupancy: 0.92,
      },
      today,
    ),
    venue(
      {
        id: 'mali-svet-detelinara',
        name: 'Mali Svet Detelinara',
        district: 'detelinara',
        area: 'Detelinara',
        address: 'Bate Brkića 18',
        lat: 45.2611,
        lng: 19.8129,
        rating: 4.5,
        reviews: 23,
        kids: 25,
        adults: 15,
        amenities: ['ac', 'no-smoking', 'animator'],
        tagline: 'Šarena igraonica sa kreativnim radionicama.',
        packages: standardPackages(950, 1200, 19000, 25),
        occupancy: 0.4,
      },
      today,
    ),
    venue(
      {
        id: 'igraonica-carolija',
        name: 'Igraonica Čarolija',
        district: 'centar',
        area: 'Centar',
        address: 'Zmaj Jovina 9',
        lat: 45.2556,
        lng: 19.8449,
        rating: 4.8,
        reviews: 31,
        kids: 22,
        adults: 15,
        amenities: ['ac', 'no-smoking', 'animator', 'food'],
        tagline: 'Čarobnjački rođendani u srcu grada.',
        packages: standardPackages(1400, 1700, 26000, 22),
        occupancy: 0.6,
        minAge: 4,
        maxAge: 11,
      },
      today,
    ),
    venue(
      {
        id: 'igraonica-kengur',
        name: 'Igraonica Kengur',
        district: 'novo-naselje',
        area: 'Novo Naselje',
        address: 'Bulevar Jaše Tomića 10',
        lat: 45.2518,
        lng: 19.7972,
        rating: 4.4,
        reviews: 14,
        kids: 35,
        adults: 25,
        amenities: ['parking', 'ac', 'trampoline', 'smoking-zone'],
        tagline: 'Najveće trampoline u gradu i zona za skakanje.',
        packages: standardPackages(900, 1150, 21000, 35),
        occupancy: 0.35,
        minAge: 4,
        maxAge: 12,
      },
      today,
    ),
    venue(
      {
        id: 'igraonica-hopsasa',
        name: 'Igraonica Hopsasa',
        district: 'grbavica',
        area: 'Grbavica',
        address: 'Danila Kiša 14',
        lat: 45.2489,
        lng: 19.8317,
        rating: 4.5,
        reviews: 11,
        kids: 18,
        adults: 12,
        amenities: ['ac'],
        faq: { cake: 'yes', card: false },
        tagline: 'Mala i topla igraonica za najmlađe.',
        packages: standardPackages(800, 1100, 15000, 18),
        occupancy: 0.3,
        minAge: 1,
        maxAge: 6,
      },
      today,
    ),
    venue(
      {
        id: 'svemir',
        name: 'Svemir',
        district: 'telep',
        area: 'Telep',
        address: 'Ivana Bošnjaka 3',
        lat: 45.2349,
        lng: 19.8096,
        rating: 4.7,
        reviews: 22,
        kids: 30,
        adults: 20,
        amenities: ['yard', 'parking', 'animator', 'food'],
        tagline: 'Svemirska avantura sa planetarijumom za decu.',
        packages: standardPackages(1200, 1500, 24000),
        occupancy: 0.5,
        minAge: 5,
        maxAge: 12,
      },
      today,
    ),
    venue(
      {
        id: 'peskograd',
        name: 'Peskograd',
        district: 'veternik',
        area: 'Veternik',
        address: 'Novosadskog partizanskog odreda 2',
        lat: 45.2547,
        lng: 19.7598,
        rating: 4.3,
        reviews: 9,
        kids: 40,
        adults: 40,
        amenities: ['yard', 'parking', 'smoking-zone', 'parents-room'],
        tagline: 'Peščani park i igralište na otvorenom, idealno za proleće i leto.',
        packages: standardPackages(800, 1050, 18000, 40),
        occupancy: 0.2,
      },
      today,
    ),
    venue(
      {
        id: 'lumpa-land',
        name: 'Lumpa Land',
        district: 'novo-naselje',
        area: 'Novo Naselje',
        address: 'Rimska 24',
        lat: 45.2497,
        lng: 19.8034,
        rating: 4.6,
        reviews: 16,
        kids: 25,
        adults: 20,
        amenities: ['ac', 'maze', 'cafe'],
        tagline: 'Lavirint, mini-disko i kafić za roditelje.',
        packages: standardPackages(1000, 1300, 20000, 25),
        occupancy: 0.45,
      },
      today,
    ),
    venue(
      {
        id: 'kockica',
        name: 'Kockica',
        district: 'satelit',
        area: 'Satelit',
        address: 'Gogoljeva 11',
        lat: 45.2455,
        lng: 19.8077,
        rating: 4.5,
        reviews: 12,
        kids: 20,
        adults: 15,
        amenities: ['ac', 'no-smoking'],
        faq: { cake: 'fee' },
        tagline: 'Lego radionica i igre građenja.',
        packages: standardPackages(1100, 1400, 19000, 20),
        occupancy: 0.4,
        minAge: 5,
        maxAge: 12,
      },
      today,
    ),
    venue(
      {
        id: 'dvorac-bajka',
        name: 'Dvorac Bajka',
        district: 'kamenica',
        area: 'Sremska Kamenica',
        address: 'Karađorđeva 40',
        lat: 45.2219,
        lng: 19.8426,
        rating: 4.8,
        reviews: 27,
        kids: 35,
        adults: 35,
        amenities: ['yard', 'parking', 'parents-room', 'animator', 'food', 'changing-table'],
        tagline: 'Rođendan u dvorcu, sa kostimima princeza i vitezova.',
        packages: standardPackages(1500, 1900, 32000, 35),
        occupancy: 0.65,
        schedule: schedule(WEEKDAY_3H, WEEKEND_3H, [0, 1]),
      },
      today,
    ),
    venue(
      {
        id: 'igraonica-zabac',
        name: 'Igraonica Žabac',
        district: 'adice',
        area: 'Adice',
        address: 'Lukijana Mušickog 7',
        lat: 45.2392,
        lng: 19.7912,
        rating: 4.2,
        reviews: 6,
        kids: 20,
        adults: 15,
        amenities: ['yard', 'parking'],
        tagline: 'Igraonica sa velikim dvorištem i peskarom.',
        packages: standardPackages(750, 1000, 14000, 20),
        occupancy: 0.25,
        createdDaysAgo: 12,
      },
      today,
    ),
    venue(
      {
        id: 'planeta-igre',
        name: 'Planeta igre',
        district: 'klisa',
        area: 'Klisa',
        address: 'Sentandrejski put 89',
        lat: 45.2805,
        lng: 19.8341,
        rating: 4.4,
        reviews: 10,
        kids: 45,
        adults: 30,
        amenities: ['parking', 'ac', 'trampoline', 'maze', 'smoking-zone'],
        tagline: 'Velika hala sa trampolinama, lavirintom i laserskim tagom.',
        packages: standardPackages(1000, 1300, 30000, 45),
        occupancy: 0.35,
        minAge: 5,
        maxAge: 14,
      },
      today,
    ),
    venue(
      {
        id: 'zvrk',
        name: 'Zvrk',
        district: 'salajka',
        area: 'Salajka',
        address: 'Temerinska 33',
        lat: 45.2659,
        lng: 19.8389,
        rating: 4.6,
        reviews: 15,
        kids: 22,
        adults: 15,
        amenities: ['ac', 'animator', 'food', 'no-smoking', 'changing-table'],
        tagline: 'Plesni rođendani i karaoke.',
        packages: standardPackages(1100, 1400, 21000, 22),
        occupancy: 0.5,
        minAge: 6,
        maxAge: 13,
      },
      today,
    ),
    venue(
      {
        id: 'mala-podbara',
        name: 'Mala Podbara',
        district: 'podbara',
        area: 'Podbara',
        address: 'Kosovska 15',
        lat: 45.2611,
        lng: 19.8545,
        rating: 4.5,
        reviews: 8,
        kids: 20,
        adults: 20,
        amenities: ['yard', 'parents-room'],
        faq: { cake: 'fee', drinks: 'yes' },
        tagline: 'Porodična igraonica u staroj kući sa dvorištem.',
        packages: standardPackages(900, 1200, 16000, 20),
        occupancy: 0.3,
      },
      today,
    ),
    venue(
      {
        id: 'tvrdjavica',
        name: 'Tvrđavica',
        district: 'petrovaradin',
        area: 'Petrovaradin',
        address: 'Preradovićeva 4',
        lat: 45.2516,
        lng: 19.8667,
        rating: 4.7,
        reviews: 20,
        kids: 30,
        adults: 25,
        amenities: ['yard', 'parking', 'animator'],
        tagline: 'Viteški rođendani u podnožju tvrđave.',
        packages: standardPackages(1200, 1500, 23000),
        occupancy: 0.5,
      },
      today,
    ),
    // Beograd and Niš: signed up, waiting for the city to open.
    venue(
      {
        id: 'igraonica-zmaj',
        name: 'Igraonica Zmaj',
        district: 'vracar',
        area: 'Vračar',
        address: 'Njegoševa 30',
        lat: 44.8023,
        lng: 20.4744,
        rating: 0,
        reviews: 0,
        kids: 25,
        adults: 20,
        amenities: ['ac', 'animator'],
        tagline: 'Zmajevi, vitezovi i velika sala na Vračaru.',
        packages: standardPackages(1500, 1900, 30000, 25),
        occupancy: 0.3,
        city: 'beograd',
        createdDaysAgo: 9,
      },
      today,
    ),
    venue(
      {
        id: 'pcelica-nbg',
        name: 'Rođendaonica Pčelica',
        district: 'novi-beograd',
        area: 'Novi Beograd',
        address: 'Jurija Gagarina 151',
        lat: 44.8055,
        lng: 20.3972,
        rating: 0,
        reviews: 0,
        kids: 30,
        adults: 25,
        amenities: ['parking', 'ac', 'maze'],
        tagline: 'Velika igraonica u bloku 45.',
        packages: standardPackages(1300, 1700, 28000),
        occupancy: 0.3,
        city: 'beograd',
        createdDaysAgo: 5,
      },
      today,
    ),
    venue(
      {
        id: 'igraonica-bambi-nis',
        name: 'Igraonica Bambi',
        district: '',
        area: 'Niš',
        address: 'Obrenovićeva 22',
        lat: 43.3209,
        lng: 21.8958,
        rating: 0,
        reviews: 0,
        kids: 20,
        adults: 15,
        amenities: ['ac'],
        tagline: 'Prva rođendaonica iz Niša na Slavljenik.rs.',
        packages: standardPackages(800, 1050, 15000, 20),
        occupancy: 0.3,
        city: 'nis',
        createdDaysAgo: 3,
      },
      today,
    ),
    // Services
    service(
      {
        id: 'secerko',
        name: 'Poslastičarnica Šećerko',
        category: 'cake',
        district: 'centar',
        area: 'Centar',
        rating: 4.9,
        reviews: 64,
        tagline: 'Tematske torte i slatki sto, dostava u prostor.',
        service: {
          dailyCapacity: 6,
          delivery: 'Dostava u prostor u Novom Sadu',
          leadDays: 4,
          priceFrom: 2500,
          priceUnit: 'po kg',
        },
        packages: [
          {
            id: 'klasicna',
            name: 'Klasična torta',
            pricing: 'flat',
            price: 2500,
            minKids: 1,
            durationHours: 0,
            includes: ['Čokolada, vanila ili voće', 'Natpis po želji'],
          },
          {
            id: 'tematska',
            name: 'Tematska torta',
            pricing: 'flat',
            price: 3400,
            minKids: 1,
            durationHours: 0,
            popular: true,
            includes: ['Figurice od fondana', 'Tema po izboru'],
          },
          {
            id: 'slatki-sto',
            name: 'Slatki sto',
            pricing: 'perChild',
            price: 450,
            minKids: 10,
            durationHours: 0,
            includes: ['Kolačići, mafini, kokice'],
          },
        ],
        photoLabels: ['Tematska torta', 'Slatki sto', 'Mafini', 'Torta sa figuricama'],
        lat: 45.2571,
        lng: 19.8432,
      },
      today,
    ),
    service(
      {
        id: 'torte-nada',
        name: 'Torte Nada',
        category: 'cake',
        district: 'grbavica',
        area: 'Grbavica',
        rating: 4.7,
        reviews: 21,
        tagline: 'Domaće torte po bakinim receptima.',
        service: {
          dailyCapacity: 3,
          delivery: 'Preuzimanje ili dostava 500 din',
          leadDays: 3,
          priceFrom: 2200,
          priceUnit: 'po kg',
        },
        packages: [
          {
            id: 'klasicna',
            name: 'Domaća torta',
            pricing: 'flat',
            price: 2200,
            minKids: 1,
            durationHours: 0,
            popular: true,
            includes: ['Plazma, čokolada ili voćna'],
          },
        ],
        photoLabels: ['Domaća torta', 'Voćna torta'],
        lat: 45.2483,
        lng: 19.8292,
      },
      today,
    ),
    service(
      {
        id: 'ketering-kod-bake',
        name: 'Ketering Kod Bake',
        category: 'catering',
        district: 'detelinara',
        area: 'Detelinara',
        rating: 4.8,
        reviews: 33,
        tagline: 'Domaća hrana za decu i odrasle, dostava na Liman za 30 min.',
        service: {
          dailyCapacity: 4,
          delivery: 'Dostavlja u ceo Novi Sad',
          leadDays: 2,
          priceFrom: 650,
          priceUnit: 'po osobi',
        },
        packages: [
          {
            id: 'deciji',
            name: 'Dečji meni',
            pricing: 'perChild',
            price: 650,
            minKids: 10,
            durationHours: 0,
            popular: true,
            includes: ['Mini pice', 'Pileći štapići', 'Pomfrit'],
          },
          {
            id: 'odrasli',
            name: 'Meni za odrasle',
            pricing: 'perChild',
            price: 950,
            minKids: 10,
            durationHours: 0,
            includes: ['Hladna plata', 'Pita', 'Salate'],
          },
        ],
        photoLabels: ['Dečji meni', 'Hladna plata', 'Pite'],
        lat: 45.2626,
        lng: 19.8152,
      },
      today,
    ),
    service(
      {
        id: 'zlatna-kasika',
        name: 'Ketering Zlatna kašika',
        category: 'catering',
        district: 'novo-naselje',
        area: 'Novo Naselje',
        rating: 4.6,
        reviews: 18,
        tagline: 'Ketering za proslave do 80 osoba.',
        service: {
          dailyCapacity: 3,
          delivery: 'Dostava 600 din',
          leadDays: 3,
          priceFrom: 700,
          priceUnit: 'po osobi',
        },
        packages: [
          {
            id: 'deciji',
            name: 'Dečji meni',
            pricing: 'perChild',
            price: 700,
            minKids: 15,
            durationHours: 0,
            includes: ['Sendviči', 'Mini burgeri', 'Voće'],
          },
        ],
        photoLabels: ['Mini burgeri', 'Voćni sto'],
        lat: 45.2521,
        lng: 19.7991,
      },
      today,
    ),
    service(
      {
        id: 'lunapark-ketering',
        name: 'Lunapark ketering',
        category: 'catering',
        district: 'liman',
        area: 'Liman 1',
        rating: 4.5,
        reviews: 7,
        tagline: 'Ketering Lunaparka, sada i za druge prostore.',
        service: {
          dailyCapacity: 2,
          delivery: 'Dostava na Liman besplatna',
          leadDays: 2,
          priceFrom: 600,
          priceUnit: 'po osobi',
        },
        packages: [
          {
            id: 'deciji',
            name: 'Dečji meni',
            pricing: 'perChild',
            price: 600,
            minKids: 10,
            durationHours: 0,
            includes: ['Pica', 'Sokovi'],
          },
        ],
        photoLabels: ['Pica', 'Sokovi'],
        ownerId: OWNER_MARIJA,
        lat: 45.2465,
        lng: 19.8515,
      },
      today,
    ),
    service(
      {
        id: 'klovn-zika',
        name: 'Klovn Žika i drugari',
        category: 'animator',
        district: 'liman',
        area: 'Liman',
        rating: 4.7,
        reviews: 45,
        tagline: 'Klovnovi, mađioničar i oslikavanje lica.',
        service: {
          dailyCapacity: 3,
          delivery: 'Dolaze u bilo koji prostor u Novom Sadu',
          leadDays: 2,
          priceFrom: 6000,
          priceUnit: 'za 2 sata',
        },
        packages: [
          {
            id: 'dva-sata',
            name: '2 sata, 1 animator',
            pricing: 'flat',
            price: 6000,
            minKids: 1,
            durationHours: 2,
            popular: true,
            includes: ['Igre', 'Baloni u oblicima', 'Oslikavanje lica'],
          },
          {
            id: 'madionicar',
            name: 'Mađioničarska predstava',
            pricing: 'flat',
            price: 9000,
            minKids: 1,
            durationHours: 1,
            includes: ['Predstava 45 min', 'Radionica trikova'],
          },
        ],
        photoLabels: ['Klovn Žika', 'Oslikavanje lica'],
        lat: 45.2441,
        lng: 19.8432,
      },
      today,
    ),
    service(
      {
        id: 'animator-bubamara',
        name: 'Animator Bubamara',
        category: 'animator',
        district: 'centar',
        area: 'Centar',
        rating: 4.8,
        reviews: 29,
        tagline: 'Animatorke u kostimima omiljenih junaka.',
        service: {
          dailyCapacity: 2,
          delivery: 'Novi Sad i okolina',
          leadDays: 3,
          priceFrom: 5500,
          priceUnit: 'za 2 sata',
        },
        packages: [
          {
            id: 'dva-sata',
            name: '2 sata, kostim po izboru',
            pricing: 'flat',
            price: 5500,
            minKids: 1,
            durationHours: 2,
            popular: true,
            includes: ['Kostim', 'Igre i takmičenja'],
          },
        ],
        photoLabels: ['Princeza', 'Superheroj'],
        lat: 45.2561,
        lng: 19.8471,
      },
      today,
    ),
    service(
      {
        id: 'foto-trenutak',
        name: 'Foto Trenutak',
        category: 'photo',
        district: 'grbavica',
        area: 'Grbavica',
        rating: 4.9,
        reviews: 13,
        tagline: 'Fotograf za dečje rođendane, fotografije za 3 dana.',
        service: {
          dailyCapacity: 2,
          delivery: 'Dolazi u prostor',
          leadDays: 3,
          priceFrom: 4000,
          priceUnit: 'za 1 sat',
        },
        packages: [
          {
            id: 'sat',
            name: '1 sat fotografisanja',
            pricing: 'flat',
            price: 4000,
            minKids: 1,
            durationHours: 1,
            popular: true,
            includes: ['50+ obrađenih fotografija'],
          },
        ],
        photoLabels: ['Portret slavljenika', 'Grupna fotografija'],
        lat: 45.2477,
        lng: 19.8301,
      },
      today,
    ),
    service(
      {
        id: 'baloni-duga',
        name: 'Baloni Duga',
        category: 'decor',
        district: 'podbara',
        area: 'Podbara',
        rating: 4.6,
        reviews: 17,
        tagline: 'Dekoracija balonima i tematski stolovi.',
        service: {
          dailyCapacity: 4,
          delivery: 'Postavljanje u prostoru',
          leadDays: 2,
          priceFrom: 2500,
          priceUnit: 'po dekoraciji',
        },
        packages: [
          {
            id: 'luk',
            name: 'Luk od balona',
            pricing: 'flat',
            price: 4500,
            minKids: 1,
            durationHours: 0,
            popular: true,
            includes: ['Luk 3 m', 'Boje po želji'],
          },
        ],
        photoLabels: ['Luk od balona', 'Tematski sto'],
        lat: 45.2603,
        lng: 19.8556,
      },
      today,
    ),
    venue(
      {
        id: 'igraonica-zvoncic',
        name: 'Igraonica Zvončić',
        city: 'nis',
        district: '',
        area: 'Niš',
        address: 'Obrenovićeva 18',
        lat: 43.3194,
        lng: 21.8963,
        rating: 0,
        reviews: 0,
        kids: 30,
        adults: 25,
        amenities: ['yard', 'parking', 'ac', 'no-smoking', 'cafe', 'animator', 'parents-room'],
        faq: { cake: 'fee' },
        tagline: 'Velika igraonica u centru Niša, sa animatorima i posebnom sobom za roditelje.',
        packages: standardPackages(1000, 1300, 18000).slice(0, 2),
        occupancy: 0,
        ownerId: OWNER_DRAGAN,
        createdDaysAgo: 9,
      },
      today,
    ),
  ]);
  loompa.photos = LOOMPA_PHOTOS.map(([label, file], i) => ({
    label,
    tone: TONES[i % TONES.length],
    url: `demo/photos/${file}.webp`,
  }));
  return all;
}
