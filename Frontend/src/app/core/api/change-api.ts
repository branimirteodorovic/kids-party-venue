import { inject, Injectable } from '@angular/core';
import { DemoStore, delay } from '../../demo/demo-store';
import { Inquiry } from '../models';
import { ChangeRow } from '../domain/guest-change';
import { adultsMenu } from '../domain/plan';

const LIVE = ['AwaitingDeposit', 'DepositPaid', 'PaidInFull'];

/** Guest-count change for a party: one request to every provider, each answers on their own. */
@Injectable({ providedIn: 'root' })
export class ChangeApi {
  private readonly store = inject(DemoStore);

  /** All confirmed bookings of the same party (the plan), or just this one. */
  bookingsFor(q: Inquiry): Inquiry[] {
    if (!q.planId) return [q];
    return this.store.inquiries().filter((x) => x.planId === q.planId && LIVE.includes(x.status));
  }

  async submit(rows: ChangeRow[], kids: number, adults: number) {
    await delay(null, 600);
    const at = new Date().toISOString();
    this.store.update((s) => {
      for (const row of rows) {
        if (row.mode === 'closed') continue;
        const q = s.inquiries.find((x) => x.id === row.inquiry.id)!;
        q.changeRequest = {
          kidsFrom: q.kids,
          kidsTo: kids,
          adultsFrom: q.adults,
          adultsTo: adults,
          kidsPortionsTo: row.kidsPortions,
          adultPortionsTo: row.adultPortions,
          kgTo: row.kg,
          totalTo: row.totalTo,
          priceDelta: row.totalTo - row.totalFrom,
          requestedAt: at,
          status: row.mode === 'notice' ? 'accepted' : 'pending',
          noticeOnly: row.mode === 'notice' || undefined,
        };
        if (row.mode === 'notice') {
          q.kids = kids;
          q.adults = adults;
          q.history.push({
            at,
            text: `Obavešten o novom broju gostiju: ${kids} dece`,
            actor: 'system',
          });
        } else {
          q.history.push({
            at,
            text: `Roditelj traži izmenu: ${row.inquiry.kids} → ${kids} dece`,
            actor: 'parent',
          });
        }
      }
    });
  }

  /** "Povuci zahtev": everything goes back to how it was. */
  withdraw(bookings: Inquiry[]) {
    this.store.update((s) => {
      const at = new Date().toISOString();
      for (const b of bookings) {
        const q = s.inquiries.find((x) => x.id === b.id)!;
        const cr = q.changeRequest;
        if (!cr) continue;
        if (cr.noticeOnly) {
          q.kids = cr.kidsFrom;
          q.adults = cr.adultsFrom ?? q.adults;
        }
        if (cr.status === 'pending' || cr.noticeOnly) {
          q.changeRequest = undefined;
          q.history.push({ at, text: 'Roditelj je povukao zahtev za izmenu', actor: 'parent' });
        }
      }
    });
  }

  /** The parent takes the provider's counter-proposal. */
  acceptProposal(inquiryId: string) {
    this.store.update((s) => {
      const q = s.inquiries.find((x) => x.id === inquiryId)!;
      const cr = q.changeRequest;
      if (!cr?.proposal) return;
      const p = cr.proposal;
      q.kidsPortions = p.kidsPortions ?? q.kidsPortions;
      q.adultPortions = p.adultPortions ?? q.adultPortions;
      if (p.kids) q.kids = p.kids;
      q.adults = cr.adultsTo ?? q.adults;
      cr.priceDelta = p.total - q.total;
      q.total = p.total;
      cr.closed = true;
      q.history.push({
        at: new Date().toISOString(),
        text: 'Roditelj je prihvatio predlog ponuđača',
        actor: 'parent',
      });
    });
  }

  /** The parent keeps the original order after a "no". */
  keepOld(inquiryId: string) {
    this.store.update((s) => {
      const cr = s.inquiries.find((x) => x.id === inquiryId)?.changeRequest;
      if (cr) cr.closed = true;
    });
  }

  /** Demo: the venue says yes, the caterer says no and proposes something else. */
  simulateAnswers(bookings: Inquiry[]) {
    this.store.update((s) => {
      const at = new Date().toISOString();
      for (const b of bookings) {
        const q = s.inquiries.find((x) => x.id === b.id)!;
        const cr = q.changeRequest;
        if (cr?.status !== 'pending') continue;
        const p = s.providers.find((x) => x.id === q.providerId)!;
        cr.answeredAt = at;
        if (p.category === 'catering') {
          cr.status = 'declined';
          cr.reason = 'Namirnice su već nabavljene';
          const kidsPortions = q.kidsPortions ?? q.kids;
          const adultPortions = cr.adultPortionsTo ?? q.adultPortions ?? 0;
          const adultPrice = adultsMenu(p)?.price ?? 0;
          const total = q.total - ((q.adultPortions ?? 0) - adultPortions) * adultPrice;
          cr.proposal = {
            kidsPortions,
            adultPortions,
            total,
            note: `Namirnice za decu su već nabavljene. Možemo smanjiti porcije za odrasle na ${adultPortions}, a dečje ostaju ${kidsPortions}.`,
            by: 'Gordana',
            at,
          };
          q.history.push({ at, text: 'Izmena odbijena, poslat predlog', actor: 'provider' });
        } else {
          this.applyAccept(q);
          q.history.push({ at, text: 'Izmena je prihvaćena', actor: 'provider' });
        }
      }
    });
  }

  /** Writes the requested numbers into the booking. */
  applyAccept(q: Inquiry) {
    const cr = q.changeRequest!;
    cr.status = 'accepted';
    q.kids = cr.kidsTo;
    q.adults = cr.adultsTo ?? q.adults;
    if (cr.kidsPortionsTo !== undefined) q.kidsPortions = cr.kidsPortionsTo;
    if (cr.adultPortionsTo !== undefined) q.adultPortions = cr.adultPortionsTo;
    if (cr.kgTo !== undefined) q.kg = cr.kgTo;
    q.total = cr.totalTo ?? q.total + cr.priceDelta;
  }
}
