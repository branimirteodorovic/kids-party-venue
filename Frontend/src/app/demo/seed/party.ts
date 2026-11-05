import { Inquiry, Provider } from '../../core/models';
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
  const adults = 20;
  const createdAt = timestampAt(addDays(today, -20), 20, 15);
  const acceptedAt = timestampAt(addDays(today, -20), 21, 40);
  const paidAt = timestampAt(addDays(today, -18), 11, 5);

  const items: (PlanItem & { deposit: number })[] = [
    { providerId: venue.id, packageId: 'osnovni', deposit: venue.deposit.amount },
    {
      providerId: 'ketering-kod-bake',
      packageId: 'deciji',
      kidsPortions: kids,
      adultPortions: adults,
      deposit: -1,
    },
    { providerId: 'secerko', packageId: 'tematska', kg: 3, deposit: 0 },
    { providerId: 'klovn-zika', packageId: 'dva-sata', deposit: 2000 },
  ];

  const planId = 'plan-vuk';
  const inquiries = items.map((item): Inquiry => {
    const provider = p(item.providerId);
    const q = itemQuote(provider, item, kids, adults, provider.id === venue.id);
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
      adults,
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
    adults,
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
