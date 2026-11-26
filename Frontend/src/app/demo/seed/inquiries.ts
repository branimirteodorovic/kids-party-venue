import { CalendarBlock, Inquiry, InquiryEvent, Provider, Review } from '../../core/models';
import { InquiryStatus } from '../../shared/domain/inquiry-status';
import { quote } from '../../core/domain/pricing';
import { addDays, nextWeekday, timestampAt, weekday } from '../../shared/util/dates';
import { chance, token } from './random';

export const JELENA_PHONE = '64 123 4567';

const PARTY_PHOTOS: [string, string][] = [
  ['Sto za slavljenika', 'loompa-sto'],
  ['Dekoracija', 'loompa-dekoracija'],
  ['Torta', 'tematska-torta'],
  ['Torta sa dugom', 'torta-1'],
  ['Sto sa balonima', 'sto-1'],
  ['Sto za decu', 'sto-2'],
  ['Mafini', 'mafini'],
  ['Voćna torta', 'vocna-torta'],
  ['Čokoladna torta', 'domaca-torta'],
  ['Luk od balona', 'dekoracija-1'],
  ['Natpis', 'dekoracija-2'],
  ['Voćni sto', 'vocni-sto'],
  ['Sokovi', 'sokovi'],
  ['Baloni', 'zurke-2'],
];

interface InquiryInput {
  id: string;
  provider: Provider;
  date: string;
  slotIndex: number;
  packageId: string;
  kids: number;
  childName: string;
  childAge: number;
  parentName: string;
  parentPhone?: string;
  message?: string;
  status: InquiryStatus;
  createdAt: string;
  acceptedAt?: string;
  depositDueAt?: string;
  depositPaidAt?: string;
  paidInFullAt?: string;
  cancelledAt?: string;
  declineReason?: string;
  extraIds?: string[];
  variantId?: string;
  activity?: string;
  reviewed?: boolean;
}

function hoursAfter(timestamp: string, hours: number): string {
  return new Date(new Date(timestamp).getTime() + hours * 3_600_000).toISOString();
}

export function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function inquiry(i: InquiryInput): Inquiry {
  const templates = i.provider.schedule[weekday(i.date)];
  const slot = templates[Math.min(i.slotIndex, templates.length - 1)] ?? {
    start: '17:00',
    end: '19:00',
  };
  const q = quote(i.provider, i.packageId, i.kids, i.extraIds, i.date, i.variantId);
  const history: InquiryEvent[] = [{ at: i.createdAt, text: 'Upit je poslat', actor: 'parent' }];
  if (i.status !== 'New') {
    history.push({
      at: hoursAfter(i.createdAt, 0.3),
      text: 'Vlasnik je pročitao upit',
      actor: 'provider',
    });
  }
  if (i.acceptedAt) {
    history.push({ at: i.acceptedAt, text: 'Vlasnik je prihvatio upit', actor: 'provider' });
  }
  if (i.depositPaidAt) {
    history.push({
      at: i.depositPaidAt,
      text: `Kapara od ${q.deposit.toLocaleString('sr-Latn')} din je primljena`,
      actor: 'provider',
    });
  }
  if (i.paidInFullAt) {
    history.push({ at: i.paidInFullAt, text: 'Plaćeno u celosti', actor: 'provider' });
  }
  if (i.status === 'Declined') {
    history.push({
      at: hoursAfter(i.createdAt, 2),
      text: 'Vlasnik je odbio upit',
      actor: 'provider',
    });
  }
  if (i.status === 'Expired') {
    history.push({
      at: hoursAfter(i.createdAt, 24),
      text: 'Upit je istekao bez odgovora',
      actor: 'system',
    });
  }
  if (i.cancelledAt) {
    // Only the venue cancels with a refund; a parent who cancels leaves the deposit.
    const byOwner = i.status === 'CancelledRefunded';
    history.push({
      at: i.cancelledAt,
      text: byOwner ? 'Vlasnik je otkazao proslavu' : 'Roditelj je otkazao proslavu',
      actor: byOwner ? 'provider' : 'parent',
    });
  }
  if (i.status === 'Completed') {
    history.push({
      at: timestampAt(i.date, Number(slot.end.slice(0, 2))),
      text: 'Proslava je održana',
      actor: 'system',
    });
  }
  return {
    id: i.id,
    token: token(i.id),
    providerId: i.provider.id,
    packageId: i.packageId,
    variantId: i.variantId,
    activity: i.activity,
    extraIds: i.extraIds ?? [],
    date: i.date,
    start: slot.start,
    end: slot.end,
    kids: i.kids,
    childName: i.childName,
    childAge: i.childAge,
    parentName: i.parentName,
    parentPhone: i.parentPhone ?? '63 555 01' + String(Math.floor(chance(i.id) * 90) + 10),
    message: i.message,
    status: i.status,
    createdAt: i.createdAt,
    respondBy: hoursAfter(i.createdAt, 24),
    seenAt: i.status === 'New' ? undefined : hoursAfter(i.createdAt, 0.3),
    acceptedAt: i.acceptedAt,
    depositDueAt: i.depositDueAt,
    depositPaidAt: i.depositPaidAt,
    paidInFullAt: i.paidInFullAt,
    cancelledAt: i.cancelledAt,
    declineReason: i.declineReason,
    total: q.total,
    deposit: q.deposit,
    history,
    messages: i.message ? [{ at: i.createdAt, from: 'parent', text: i.message }] : [],
    reviewed: i.reviewed,
  };
}

export function buildInquiries(today: string, providers: Provider[]): Inquiry[] {
  const p = (id: string) => providers.find((x) => x.id === id)!;
  const ll = p('loompa-land');
  const ld = p('lunapark-detelinara');
  const sat = nextWeekday(today, 5, false);
  const sun = addDays(sat, 1);
  const tomorrow = addDays(today, 1);
  const yesterday = addDays(today, -1);

  const list: Inquiry[] = [
    inquiry({
      id: 'q-jelena',
      provider: ll,
      date: sat,
      slotIndex: 3,
      packageId: 'srednji',
      activity: 'Svetleća krila',
      kids: 15,
      childName: 'Luka',
      childAge: 6,
      parentName: 'Jelena Marković',
      parentPhone: JELENA_PHONE,
      message: 'Tema je svemir, dolazi i jedna beba.',
      status: 'New',
      createdAt: minutesAgo(20),
    }),
    inquiry({
      id: 'q-ana',
      provider: ll,
      date: sun,
      slotIndex: 0,
      packageId: 'osnovni',
      kids: 12,
      childName: 'Mia',
      childAge: 4,
      parentName: 'Ana Petrović',
      status: 'New',
      createdAt: minutesAgo(120),
    }),
    inquiry({
      id: 'q-ivana',
      provider: ll,
      date: addDays(sun, 7),
      slotIndex: 2,
      packageId: 'srednji',
      kids: 20,
      childName: 'Nina',
      childAge: 7,
      parentName: 'Ivana Đorđević',
      status: 'Seen',
      createdAt: timestampAt(yesterday, 18, 2),
    }),
    inquiry({
      id: 'q-milica',
      provider: ll,
      date: addDays(sat, 7),
      slotIndex: 1,
      packageId: 'srednji',
      kids: 14,
      childName: 'Sofija',
      childAge: 5,
      parentName: 'Milica Jovanović',
      status: 'AwaitingDeposit',
      createdAt: timestampAt(addDays(today, -3), 10, 15),
      acceptedAt: timestampAt(addDays(today, -2), 9, 40),
      depositDueAt: timestampAt(tomorrow, 20, 0),
    }),
    inquiry({
      id: 'q-sara',
      provider: ll,
      date: addDays(sat, 14),
      slotIndex: 3,
      packageId: 'srednji',
      kids: 15,
      childName: 'Andrej',
      childAge: 8,
      parentName: 'Sara Ilić',
      status: 'DepositPaid',
      createdAt: timestampAt(addDays(today, -12), 12, 0),
      acceptedAt: timestampAt(addDays(today, -12), 15, 30),
      depositPaidAt: timestampAt(addDays(today, -10), 11, 5),
    }),
    inquiry({
      id: 'q-petar',
      provider: ll,
      date: tomorrow,
      slotIndex: 1,
      packageId: 'srednji',
      kids: 18,
      childName: 'Petar',
      childAge: 7,
      parentName: 'Jovana Nikolić',
      status: 'DepositPaid',
      createdAt: timestampAt(addDays(today, -20), 9, 0),
      acceptedAt: timestampAt(addDays(today, -20), 11, 0),
      depositPaidAt: timestampAt(addDays(today, -18), 16, 20),
    }),
    inquiry({
      id: 'q-teodora',
      provider: ll,
      date: tomorrow,
      slotIndex: 3,
      packageId: 'krstenje',
      kids: 20,
      childName: 'Teodora',
      childAge: 5,
      parentName: 'Marko Stojanović',
      status: 'PaidInFull',
      createdAt: timestampAt(addDays(today, -25), 20, 10),
      acceptedAt: timestampAt(addDays(today, -24), 8, 30),
      depositPaidAt: timestampAt(addDays(today, -22), 13, 0),
      paidInFullAt: timestampAt(addDays(today, -3), 10, 0),
    }),
    inquiry({
      id: 'q-vuk',
      provider: ll,
      date: sun,
      slotIndex: 2,
      packageId: 'osnovni',
      kids: 12,
      childName: 'Vuk',
      childAge: 4,
      parentName: 'Tamara Lukić',
      status: 'DepositPaid',
      createdAt: timestampAt(addDays(today, -9), 19, 45),
      acceptedAt: timestampAt(addDays(today, -9), 21, 0),
      depositPaidAt: timestampAt(addDays(today, -8), 9, 30),
    }),
    inquiry({
      id: 'q-nikola',
      provider: ll,
      date: addDays(today, -2),
      slotIndex: 2,
      packageId: 'srednji',
      kids: 16,
      childName: 'Ognjen',
      childAge: 6,
      parentName: 'Nikola Babić',
      status: 'Completed',
      createdAt: timestampAt(addDays(today, -32), 14, 0),
      acceptedAt: timestampAt(addDays(today, -32), 16, 0),
      depositPaidAt: timestampAt(addDays(today, -30), 10, 0),
      paidInFullAt: timestampAt(addDays(today, -2), 18, 30),
    }),
    inquiry({
      id: 'q-dragana',
      provider: ll,
      date: addDays(today, -17),
      slotIndex: 0,
      packageId: 'krstenje',
      kids: 22,
      childName: 'Hana',
      childAge: 5,
      parentName: 'Dragana Kostić',
      status: 'Completed',
      createdAt: timestampAt(addDays(today, -50), 11, 0),
      acceptedAt: timestampAt(addDays(today, -50), 12, 0),
      depositPaidAt: timestampAt(addDays(today, -48), 12, 0),
      paidInFullAt: timestampAt(addDays(today, -17), 12, 30),
    }),
    inquiry({
      id: 'q-stefan',
      provider: ll,
      date: addDays(sat, 7),
      slotIndex: 4,
      packageId: 'osnovni',
      kids: 10,
      childName: 'Lana',
      childAge: 9,
      parentName: 'Stefan Ristić',
      status: 'Declined',
      declineReason: 'Termin je u međuvremenu zauzet telefonom.',
      createdAt: timestampAt(addDays(today, -4), 13, 0),
    }),
    inquiry({
      id: 'q-jovan',
      provider: ll,
      date: addDays(sun, 14),
      slotIndex: 1,
      packageId: 'srednji',
      kids: 14,
      childName: 'Uroš',
      childAge: 6,
      parentName: 'Jovan Pavlović',
      status: 'Expired',
      createdAt: timestampAt(addDays(today, -6), 22, 0),
    }),
    inquiry({
      id: 'q-katarina',
      provider: ll,
      date: addDays(sat, 21),
      slotIndex: 2,
      packageId: 'srednji',
      kids: 13,
      childName: 'Dunja',
      childAge: 5,
      parentName: 'Katarina Simić',
      status: 'CancelledRefunded',
      createdAt: timestampAt(addDays(today, -15), 10, 0),
      acceptedAt: timestampAt(addDays(today, -15), 12, 0),
      depositPaidAt: timestampAt(addDays(today, -14), 9, 0),
      cancelledAt: timestampAt(addDays(today, -5), 18, 0),
    }),
    inquiry({
      id: 'q-bojan',
      provider: ll,
      date: addDays(today, -3),
      slotIndex: 3,
      packageId: 'osnovni',
      kids: 11,
      childName: 'Matija',
      childAge: 7,
      parentName: 'Bojan Marić',
      status: 'CancelledForfeited',
      createdAt: timestampAt(addDays(today, -30), 10, 0),
      acceptedAt: timestampAt(addDays(today, -30), 15, 0),
      depositPaidAt: timestampAt(addDays(today, -28), 9, 0),
      cancelledAt: timestampAt(addDays(today, -5), 8, 0),
    }),
    inquiry({
      id: 'q-maja',
      provider: ld,
      date: sat,
      slotIndex: 1,
      packageId: 'animator',
      kids: 13,
      childName: 'Iva',
      childAge: 3,
      parentName: 'Maja Kovač',
      status: 'New',
      createdAt: minutesAgo(65),
    }),
    // Jelena's earlier party, waiting for her review.
    inquiry({
      id: 'q-jelena-past',
      provider: p('igraonica-baloncic'),
      date: addDays(today, -32),
      slotIndex: 3,
      packageId: 'animator',
      kids: 18,
      childName: 'Mila',
      childAge: 4,
      parentName: 'Jelena Marković',
      parentPhone: JELENA_PHONE,
      status: 'Completed',
      createdAt: timestampAt(addDays(today, -60), 9, 0),
      acceptedAt: timestampAt(addDays(today, -60), 11, 0),
      depositPaidAt: timestampAt(addDays(today, -58), 10, 0),
      paidInFullAt: timestampAt(addDays(today, -32), 19, 0),
      reviewed: false,
    }),
  ];

  const sara = list.find((i) => i.id === 'q-sara')!;
  sara.changeRequest = {
    kidsFrom: 15,
    kidsTo: 18,
    priceDelta: 3 * 1300,
    requestedAt: minutesAgo(180),
    status: 'pending',
  };
  // Photos Loompa Land shared after Ognjen's party: tables, cake and decoration, no children.
  const nikola = list.find((i) => i.id === 'q-nikola')!;
  nikola.photosSharedAt = timestampAt(addDays(today, -2), 21, 45);
  nikola.photos = PARTY_PHOTOS.map(([label, file], n) => ({
    id: `ph-${n + 1}`,
    label,
    url: `demo/photos/${file}.webp`,
  }));
  nikola.history.push({
    at: nikola.photosSharedAt,
    text: `Podeljeno ${nikola.photos.length} slika sa proslave`,
    actor: 'provider',
  });
  const jelena = list.find((i) => i.id === 'q-jelena')!;
  jelena.history.push({
    at: jelena.createdAt,
    text: 'Broj telefona je potvrđen SMS kodom',
    actor: 'system',
  });
  return list;
}

const OFFLINE_NAMES = [
  'Stefan, 5 god.',
  'Ena, 6 god.',
  'Lazar, 7 god.',
  'Iva, 4 god.',
  'Nikola, 8 god.',
  'Sara, 5 god.',
  'Pavle, 6 god.',
  'Lena, 3 god.',
  'Đorđe, 9 god.',
  'Tara, 7 god.',
];

/**
 * Parties booked by phone, so the calendar looks like a real one. Every provider an owner can open
 * gets them as real blocks, with a name; random occupancy is only for providers no owner opens.
 */
export function buildBlocks(
  today: string,
  providers: Provider[],
  inquiries: Inquiry[],
): CalendarBlock[] {
  const blocks: CalendarBlock[] = [];
  for (const provider of providers.filter((p) => p.ownerId)) {
    for (let d = -14; d < 70; d++) {
      const date = addDays(today, d);
      const templates = provider.schedule[weekday(date)];
      const weekend = weekday(date) >= 5;
      const rate = provider.occupancy || (weekend ? 0.32 : 0.12);
      for (const t of templates) {
        const key = `${provider.id}|${date}|${t.start}`;
        const taken = inquiries.some(
          (q) => q.providerId === provider.id && q.date === date && q.start === t.start,
        );
        const c = chance('blk|' + key);
        if (!taken && c < rate) {
          blocks.push({
            id: 'b-' + key,
            providerId: provider.id,
            date,
            start: t.start,
            kind: 'booked',
            note: `Telefonom · ${OFFLINE_NAMES[Math.floor(chance(key) * OFFLINE_NAMES.length)]}`,
          });
        }
      }
    }
  }
  // One closed day in two weeks (a Tuesday), to show "Zatvoreno".
  const tuesday = nextWeekday(addDays(today, 10), 1);
  blocks.push({
    id: 'b-closed-1',
    providerId: 'loompa-land',
    date: tuesday,
    kind: 'closed',
    note: 'Krečenje',
  });
  blocks.push({
    id: 'b-closed-2',
    providerId: 'igraonica-baloncic',
    date: nextWeekday(addDays(today, 3), 1),
    kind: 'closed',
    note: 'Zatvoreno',
  });
  return blocks;
}

const REVIEW_POOL: { rating: number; text: string; tags: string[] }[] = [
  {
    rating: 5,
    text: 'Sve je bilo savršeno organizovano, deca su uživala od prvog do poslednjeg minuta.',
    tags: ['Deca su uživala', 'Čisto'],
  },
  {
    rating: 5,
    text: 'Animatori su divni i strpljivi. Sledeći rođendan opet ovde.',
    tags: ['Dobar animator', 'Ljubazno osoblje'],
  },
  {
    rating: 4,
    text: 'Lep prostor i dobra hrana. Malo je bilo gužve na ulazu.',
    tags: ['Dobra hrana'],
  },
  {
    rating: 5,
    text: 'Čisto, toplo i bezbedno. Roditelji su imali gde da sednu.',
    tags: ['Čisto', 'Ljubazno osoblje'],
  },
  {
    rating: 4,
    text: 'Cena je bila tačno kao na sajtu, bez iznenađenja.',
    tags: ['Tačno na vreme'],
  },
  {
    rating: 3,
    text: 'Deca su se zabavila, ali je muzika bila preglasna.',
    tags: ['Deca su uživala'],
  },
  {
    rating: 5,
    text: 'Vlasnica je odgovorila za sat vremena i sve dogovorila preko poruka.',
    tags: ['Ljubazno osoblje', 'Tačno na vreme'],
  },
];

const AUTHORS = [
  'Milena S.',
  'Ivan K.',
  'Jovana T.',
  'Nemanja R.',
  'Tijana B.',
  'Aleksandar M.',
  'Snežana P.',
  'Vladimir Đ.',
];

export function buildReviews(today: string, providers: Provider[]): Review[] {
  const reviews: Review[] = [
    {
      id: 'r-liman-jelena',
      providerId: 'loompa-land',
      author: 'Jelena M.',
      date: addDays(today, -6),
      kids: 15,
      childAge: 6,
      rating: 5,
      tags: ['Čisto', 'Deca su uživala', 'Dobar animator'],
      text: 'Animator je bio sjajan, deca nisu htela kući. Roditelji su imali gde da sednu uz kafu i da sve vide kroz staklo.',
      reply: 'Hvala, Jelena! Pozdravite Luku — rado vas čekamo opet.',
      replyBy: 'Loompa Land',
      status: 'published',
    },
    {
      id: 'r-liman-sanja',
      providerId: 'loompa-land',
      author: 'Sanja K.',
      date: addDays(today, -19),
      kids: 12,
      childAge: 5,
      rating: 3,
      tags: ['Ljubazno osoblje'],
      text: 'Deci je bilo lepo, ali je u sali bilo hladno prvih pola sata, a parking je bio pun.',
      reply:
        'Hvala na iskrenosti, Sanja. Grejanje sada palimo sat ranije, a parking iza zgrade je besplatan posle 17h — dodali smo to i u uputstva za dolazak.',
      replyBy: 'Loompa Land',
      status: 'published',
    },
    {
      id: 'r-liman-dragan',
      providerId: 'loompa-land',
      author: 'Dragan P.',
      date: addDays(today, -27),
      kids: 18,
      childAge: 7,
      rating: 5,
      tags: ['Deca su uživala', 'Tačno na vreme'],
      text: 'Sve po dogovoru, bez iznenađenja u ceni.',
      status: 'published',
    },
    {
      id: 'r-liman-milos',
      providerId: 'loompa-land',
      author: 'Miloš T.',
      date: addDays(today, -430),
      kids: 20,
      childAge: 4,
      rating: 2,
      tags: [],
      text: 'Kasnili smo sa početkom 20 minuta jer prethodna proslava nije bila raspremljena, a animatorka je bila jedna na dvadesetoro dece.',
      reply:
        'Izvinjavamo se, Miloše. Od tada između termina imamo 30 minuta za spremanje, a za više od 15 dece uvek dolaze dve animatorke.',
      replyBy: 'Loompa Land',
      status: 'published',
    },
    {
      id: 'r-baloncic-1',
      providerId: 'igraonica-baloncic',
      author: 'Jelena M.',
      date: addDays(today, -20),
      kids: 18,
      childAge: 5,
      rating: 5,
      tags: ['Dobar animator', 'Deca su uživala'],
      text: 'Animatorka je bila sjajna, deca nisu htela kući. Dvorište je ograđeno pa smo bili mirni. Jedina zamerka — parking se brzo popuni subotom.',
      reply: 'Hvala, Jelena! Od novembra imamo još 4 mesta u dvorištu iza zgrade.',
      replyBy: 'Dragan',
      status: 'published',
    },
    {
      id: 'r-baloncic-2',
      providerId: 'igraonica-baloncic',
      author: 'Marko P.',
      date: addDays(today, -50),
      kids: 12,
      childAge: 7,
      rating: 4,
      tags: ['Tačno na vreme'],
      text: 'Sve po dogovoru, cena tačno kao na sajtu. Pica je mogla biti toplija.',
      status: 'published',
    },
  ];
  for (const provider of providers.filter((p) => p.reviewCount > 0)) {
    for (let i = 0; i < 4; i++) {
      const pool = REVIEW_POOL[Math.floor(chance(provider.id + i) * REVIEW_POOL.length)];
      reviews.push({
        id: `r-${provider.id}-${i}`,
        providerId: provider.id,
        author: AUTHORS[Math.floor(chance(provider.id + 'a' + i) * AUTHORS.length)],
        date: addDays(today, -(34 + i * 17)),
        kids: 10 + Math.floor(chance(provider.id + 'k' + i) * 15),
        childAge: 3 + Math.floor(chance(provider.id + 'g' + i) * 7),
        rating: pool.rating,
        tags: pool.tags,
        text: pool.text,
        status: i === 3 && provider.id === 'loompa-land' ? 'pending' : 'published',
      });
    }
  }
  return reviews;
}
