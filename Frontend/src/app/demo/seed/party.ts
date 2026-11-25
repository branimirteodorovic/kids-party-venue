import { Inquiry, Invitation, Provider, RsvpAnswer } from '../../core/models';
import { itemQuote, PartyPlan, PlanItem } from '../../core/domain/plan';
import { addDays, timestampAt, weekday } from '../../shared/util/dates';
import { token } from './random';

export const JOVANA_PHONE = '65 432 1098';

/**
 * Jovana's party in three days, booked through a plan: venue, catering, cake and animator, all
 * confirmed. The guest-count change and the invitation start from here.
 */
export function buildVukParty(
  today: string,
  providers: Provider[],
): { plan: PartyPlan; inquiries: Inquiry[] } {
  const p = (id: string) => providers.find((x) => x.id === id)!;
  const venue = p('igraonica-baloncic');
  const date = addDays(today, 3);
  const slot = venue.schedule[weekday(date)][2] ?? { start: '16:00', end: '18:00' };
  const kids = 15;
  const adultPortions = 20;
  const createdAt = timestampAt(addDays(today, -20), 20, 15);
  const acceptedAt = timestampAt(addDays(today, -20), 21, 40);
  const paidAt = timestampAt(addDays(today, -18), 11, 5);

  const items: (PlanItem & { deposit: number })[] = [
    { providerId: venue.id, packageId: 'osnovni', deposit: venue.deposit.amount },
    {
      providerId: 'ketering-kod-bake',
      packageId: 'deciji',
      kidsPortions: kids,
      adultPortions,
      deposit: -1,
    },
    { providerId: 'secerko', packageId: 'tematska', kg: 3, deposit: 0 },
    { providerId: 'klovn-zika', packageId: 'dva-sata', deposit: 2000 },
  ];

  const planId = 'plan-vuk';
  const inquiries = items.map((item): Inquiry => {
    const provider = p(item.providerId);
    const q = itemQuote(provider, item, kids, provider.id === venue.id, date);
    const id = `q-vuk7-${provider.id}`;
    const deposit = item.deposit < 0 ? Math.round(q.total / 2) : item.deposit;
    return {
      id,
      token: token(id),
      providerId: provider.id,
      packageId: item.packageId,
      extraIds: [],
      date,
      start: slot.start,
      end: slot.end,
      kids,
      childName: 'Vuk',
      childAge: 7,
      parentName: 'Jovana Marić',
      parentPhone: JOVANA_PHONE,
      message: `Upit iz plana proslave · ${q.amount}`,
      status: 'DepositPaid',
      createdAt,
      respondBy: new Date(new Date(createdAt).getTime() + 86_400_000).toISOString(),
      seenAt: createdAt,
      acceptedAt,
      depositPaidAt: paidAt,
      total: q.total,
      deposit,
      history: [
        { at: createdAt, text: 'Upit je poslat iz plana proslave', actor: 'parent' },
        { at: acceptedAt, text: 'Ponuđač je prihvatio upit', actor: 'provider' },
        {
          at: paidAt,
          text: deposit ? 'Kapara je primljena' : 'Porudžbina je potvrđena',
          actor: 'provider',
        },
      ],
      messages: [],
      planId,
      kidsPortions: item.kidsPortions,
      adultPortions: item.adultPortions,
      kg: item.kg,
    };
  });

  const plan: PartyPlan = {
    id: planId,
    token: token(planId),
    date,
    start: slot.start,
    end: slot.end,
    kids,
    childName: 'Vuk',
    childAge: 7,
    items: items.map((item, i) => ({
      providerId: item.providerId,
      packageId: item.packageId,
      kidsPortions: item.kidsPortions,
      adultPortions: item.adultPortions,
      kg: item.kg,
      inquiryId: inquiries[i].id,
    })),
    createdAt,
    sentAt: createdAt,
    parentName: 'Jovana Marić',
    parentPhone: JOVANA_PHONE,
  };
  return { plan, inquiries };
}

/** Vuk's invitation, already shared in the kindergarten group: most families have answered. */
export function buildVukInvitation(today: string, venue: Inquiry): Invitation {
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const rsvps: [string, RsvpAnswer, number, string?][] = [
    ['Mila', 'yes', 10, 'Alergična na orašaste plodove'],
    ['Luka P.', 'yes', 140],
    ['Teodora', 'yes', 60 * 22],
    ['Stefan', 'yes', 60 * 26, 'Dolazimo malo kasnije, oko 15:30'],
    ['Nina', 'yes', 60 * 27],
    ['Petar K.', 'no', 60 * 50, 'Srećan rođendan, Vuče!'],
    ['Sara', 'yes', 60 * 52],
    ['Ognjen', 'yes', 60 * 55],
    ['Lena', 'yes', 60 * 70],
    ['Lea', 'yes', 60 * 70],
    ['Pavle', 'yes', 60 * 72],
    ['Iva', 'yes', 60 * 75],
    ['Đorđe', 'yes', 60 * 76],
    ['Tara', 'no', 60 * 80, 'Imamo trening, puno sreće!'],
    ['Ema', 'no', 60 * 90, 'Na putu smo, puno sreće!'],
    ['Lazar', 'no', 60 * 95],
  ];
  return {
    id: 'inv-vuk',
    code: token('inv-vuk'),
    inquiryId: venue.id,
    theme: 'balloons',
    childName: 'Vuk',
    age: 7,
    message:
      'Dođi da proslavimo zajedno! Biće igrica, trambolina i torte. Ponesi dobro raspoloženje',
    rsvpBy: addDays(venue.date, -2) < today ? today : addDays(venue.date, -2),
    families: 20,
    createdAt: ago(60 * 100),
    sentAt: ago(60 * 99),
    rsvps: rsvps.map(([name, answer, minutes, note], i) => ({
      id: `rsvp-${i}`,
      name,
      answer,
      note,
      at: ago(minutes),
    })),
  };
}
