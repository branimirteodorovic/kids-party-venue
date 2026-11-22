import { inject, Injectable } from '@angular/core';
import { DemoStore, delay, newId } from '../../demo/demo-store';
import { Inquiry } from '../models';
import { offerSnapshot, quoteWithOffers } from '../domain/offers';
import { slotsFor } from '../domain/availability';
import { OffersApi } from './offers-api';
import { token as makeToken } from '../../demo/seed/random';
import { ACTIVE_STATUSES } from '../../shared/domain/inquiry-status';
import { addDays } from '../../shared/util/dates';

export interface NewInquiry {
  providerId: string;
  date: string;
  start: string;
  packageId: string;
  variantId?: string;
  activity?: string;
  extraIds: string[];
  kids: number;
  adults: number;
  childName: string;
  childAge: number;
  birthday?: string;
  parentName: string;
  parentPhone: string;
  email?: string;
  message?: string;
}

export type CreateResult = { ok: true; inquiry: Inquiry } | { ok: false; reason: 'taken' };

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

/** Parent-side inquiry operations. Owner actions live in the panel's API. */
@Injectable({ providedIn: 'root' })
export class InquiriesApi {
  private readonly store = inject(DemoStore);
  private readonly offers = inject(OffersApi);

  /** Sends an inquiry. Fails if someone took the slot in the meantime. */
  async create(input: NewInquiry): Promise<CreateResult> {
    await delay(null, 700);
    const provider = this.store.providers().find((p) => p.id === input.providerId)!;
    const slot = slotsFor(provider, input.date, this.store.availability()).find(
      (s) => s.start === input.start,
    );
    if (!slot || slot.status !== 'free') {
      return { ok: false, reason: 'taken' };
    }
    // The best offer right now; the price is frozen into the inquiry from here on.
    const q = quoteWithOffers(
      provider,
      input.packageId,
      input.kids,
      input.adults,
      input.extraIds,
      this.offers.liveFor(provider.id),
      input.date,
      slot.start,
      input.variantId,
    );
    const offer = offerSnapshot(q);
    const now = new Date().toISOString();
    const id = newId('q');
    const inquiry: Inquiry = {
      id,
      token: makeToken(id),
      providerId: provider.id,
      packageId: input.packageId,
      variantId: input.variantId,
      activity: input.activity,
      extraIds: input.extraIds,
      date: input.date,
      start: slot.start,
      end: slot.end,
      kids: input.kids,
      adults: input.adults,
      childName: input.childName,
      childAge: input.childAge,
      birthday: input.birthday,
      parentName: input.parentName,
      parentPhone: input.parentPhone,
      message: input.message,
      status: 'New',
      createdAt: now,
      respondBy: hoursFromNow(24),
      total: q.total,
      deposit: q.deposit,
      offer,
      history: [
        { at: now, text: 'Upit je poslat', actor: 'parent' },
        ...(offer
          ? [
              {
                at: now,
                text: `Cena sa ponudom „${offer.title}“ (${offer.label})`,
                actor: 'system' as const,
              },
            ]
          : []),
        { at: now, text: 'Broj telefona je potvrđen SMS kodom', actor: 'system' },
      ],
      messages: input.message ? [{ at: now, from: 'parent', text: input.message }] : [],
    };
    this.store.update((s) => {
      s.inquiries.unshift(inquiry);
      s.session.parentPhone = input.parentPhone;
    });
    return { ok: true, inquiry };
  }

  byToken(token: string): Inquiry | undefined {
    return this.store.inquiries().find((i) => i.token === token);
  }

  byPhone(phone: string): Inquiry[] {
    const digits = phone.replace(/\D/g, '');
    return this.store.inquiries().filter((i) => i.parentPhone.replace(/\D/g, '') === digits);
  }

  /** Parent cancels. Refunded before the free-cancel date, forfeited after. */
  cancel(inquiryId: string, today: string) {
    this.store.update((s) => {
      const q = s.inquiries.find((i) => i.id === inquiryId);
      if (!q) return;
      const provider = s.providers.find((p) => p.id === q.providerId)!;
      const freeUntil = addDays(q.date, -provider.deposit.freeCancelDays);
      const paid = q.status === 'DepositPaid' || q.status === 'PaidInFull';
      q.status =
        paid && today > freeUntil ? 'CancelledForfeited' : paid ? 'CancelledRefunded' : 'Archived';
      q.cancelledAt = new Date().toISOString();
      q.history.push({ at: q.cancelledAt, text: 'Roditelj je otkazao proslavu', actor: 'parent' });
    });
  }

  /** "Kapara je uplaćena — javi rođendaonici". Changes no status, only tells the owner. */
  notifyPayment(inquiryId: string) {
    this.store.update((s) => {
      const q = s.inquiries.find((i) => i.id === inquiryId);
      if (!q) return;
      const at = new Date().toISOString();
      q.history.push({ at, text: 'Roditelj javlja da je uplatio kaparu', actor: 'parent' });
      q.messages.push({
        at,
        from: 'parent',
        text: 'Uplatila sam kaparu, molim vas potvrdite kad stigne.',
      });
    });
  }

  sendMessage(inquiryId: string, text: string, from: 'parent' | 'provider') {
    this.store.update((s) => {
      const q = s.inquiries.find((i) => i.id === inquiryId);
      if (!q) return;
      q.messages.push({ at: new Date().toISOString(), from, text });
    });
  }

  isActive(inquiry: Inquiry): boolean {
    return ACTIVE_STATUSES.includes(inquiry.status);
  }
}
