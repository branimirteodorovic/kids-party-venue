import { computed, inject, Injectable } from '@angular/core';
import { DemoStore, delay, newId } from '../../demo/demo-store';
import { Inquiry, Invitation, InvitationTheme, Provider, Rsvp, RsvpAnswer } from '../models';
import { token as makeToken } from '../../demo/seed/random';
import { addDays } from '../../shared/util/dates';

export const THEMES: { id: InvitationTheme; label: string }[] = [
  { id: 'balloons', label: 'Baloni' },
  { id: 'space', label: 'Svemir' },
  { id: 'jungle', label: 'Džungla' },
  { id: 'confetti', label: 'Konfete' },
];

export const DEFAULT_MESSAGE =
  'Dođi da proslavimo zajedno! Biće igrica, trambolina i torte. Ponesi dobro raspoloženje';

export interface InvitationDraft {
  theme: InvitationTheme;
  childName: string;
  age: number;
  message: string;
  rsvpBy: string;
  families?: number;
}

export interface RsvpCounts {
  yesFamilies: number;
  kids: number;
  adults: number;
  maybeFamilies: number;
  maybeKids: number;
  noFamilies: number;
  waiting?: number;
}

export function rsvpCounts(inv: Invitation): RsvpCounts {
  const yes = inv.rsvps.filter((r) => r.answer === 'yes');
  const maybe = inv.rsvps.filter((r) => r.answer === 'maybe');
  return {
    yesFamilies: yes.length,
    kids: yes.reduce((s, r) => s + r.kids, 0),
    adults: yes.reduce((s, r) => s + r.adults, 0),
    maybeFamilies: maybe.length,
    maybeKids: maybe.reduce((s, r) => s + r.kids, 0),
    noFamilies: inv.rsvps.filter((r) => r.answer === 'no').length,
    waiting: inv.families ? Math.max(0, inv.families - inv.rsvps.length) : undefined,
  };
}

/** Invitations and answers. Guests answer without an account, only from the link. */
@Injectable({ providedIn: 'root' })
export class InvitationsApi {
  private readonly store = inject(DemoStore);

  readonly all = this.store.invitations;
  readonly byInquiry = computed(() => {
    const map = new Map<string, Invitation>();
    for (const i of this.all()) map.set(i.inquiryId, i);
    return map;
  });

  byId(id: string): Invitation | undefined {
    return this.all().find((i) => i.id === id);
  }

  byCode(code: string): Invitation | undefined {
    return this.all().find((i) => i.code === code);
  }

  /** The booking an invitation is for: the venue inquiry. */
  party(inv: Invitation): { inquiry: Inquiry; venue: Provider } | undefined {
    const inquiry = this.store.inquiries().find((q) => q.id === inv.inquiryId);
    const venue = this.store.providers().find((p) => p.id === inquiry?.providerId);
    return inquiry && venue ? { inquiry, venue } : undefined;
  }

  /** Starts from the booking: date, time and place are filled in, only the words are the parent's. */
  defaults(q: Inquiry): InvitationDraft {
    return {
      theme: 'balloons',
      childName: q.childName === 'Slavljenik' ? '' : q.childName,
      age: q.childAge || 6,
      message: DEFAULT_MESSAGE,
      rsvpBy: addDays(q.date, -3),
      families: undefined,
    };
  }

  save(inquiryId: string, draft: InvitationDraft): Invitation {
    const existing = this.byInquiry().get(inquiryId);
    const id = existing?.id ?? newId('inv');
    const inv: Invitation = existing
      ? { ...existing, ...draft }
      : {
          id,
          code: makeToken(id),
          inquiryId,
          ...draft,
          createdAt: new Date().toISOString(),
          rsvps: [],
        };
    this.store.update((s) => {
      s.invitations = [...s.invitations.filter((i) => i.id !== id), inv];
    });
    return inv;
  }

  markSent(id: string) {
    this.store.update((s) => {
      const inv = s.invitations.find((i) => i.id === id);
      if (inv && !inv.sentAt) inv.sentAt = new Date().toISOString();
    });
  }

  /** A guest answers. The same browser can change its answer later through the same link. */
  async answer(
    code: string,
    input: { name: string; answer: RsvpAnswer; kids: number; adults: number; note?: string },
    previousId?: string,
  ): Promise<Rsvp> {
    await delay(null, 500);
    const rsvp: Rsvp = {
      id: previousId ?? newId('rsvp'),
      ...input,
      kids: input.answer === 'no' ? 0 : input.kids,
      adults: input.answer === 'no' ? 0 : input.adults,
      at: new Date().toISOString(),
    };
    this.store.update((s) => {
      const inv = s.invitations.find((i) => i.code === code);
      if (!inv) return;
      inv.rsvps = [rsvp, ...inv.rsvps.filter((r) => r.id !== rsvp.id)];
    });
    return rsvp;
  }
}
