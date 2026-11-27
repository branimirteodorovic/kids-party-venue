import { inject, Injectable } from '@angular/core';
import { DemoStore, dropUnsaved, newId } from '../../demo/demo-store';
import {
  BlockKind,
  CalendarBlock,
  ChangeProposal,
  Inquiry,
  Provider,
  SlotTemplate,
} from '../models';
import { formatDin } from '../../shared/util/format';
import { addDays, timestampAt, todayIso } from '../../shared/util/dates';
import { faqAnswered } from '../domain/faq';

export type PaymentMethod = 'cash' | 'transfer';

/** Deposit deadline: N days after accepting, but never later than the day before the party. */
export function depositDueDate(partyDate: string, dueDays: number, today = todayIso()): string {
  const byRule = addDays(today, dueDays);
  const dayBefore = addDays(partyDate, -1);
  const due = byRule < dayBefore ? byRule : dayBefore;
  return due < today ? today : due;
}

/** Share of the profile that's filled in, as shown on "Profil je popunjen 70 %". */
export function profileCompletion(p: Provider): number {
  const checks = [
    !!p.name && !!p.address && !!p.districtId,
    p.tagline.length >= 20,
    p.photos.length >= 3,
    p.amenityIds.length > 0,
    p.packages.length > 0 && p.packages.every((x) => x.price > 0),
    faqAnswered(p) > 0,
    p.depositMode !== undefined || p.deposit.amount > 0,
    p.schedule.some((d) => d.length > 0),
  ];
  return Math.round(10 + (checks.filter(Boolean).length / checks.length) * 90);
}

/** Everything the owner does in the panel. Every change is visible to the parent at once. */
@Injectable({ providedIn: 'root' })
export class OwnerApi {
  private readonly store = inject(DemoStore);

  private now() {
    return new Date().toISOString();
  }

  private change(id: string, recipe: (q: Inquiry) => void) {
    this.store.update((s) => {
      const q = s.inquiries.find((i) => i.id === id);
      if (q) recipe(q);
    });
  }

  /** Opening a new inquiry marks it as read for the parent. */
  markSeen(id: string) {
    const q = this.store.inquiries().find((i) => i.id === id);
    if (q?.status !== 'New') return;
    this.change(id, (x) => {
      x.status = 'Seen';
      x.seenAt = this.now();
      x.history.push({ at: x.seenAt, text: 'Vlasnik je pročitao upit', actor: 'provider' });
    });
  }

  /** Holds the slot until the deposit deadline (N days, at 20:00). */
  accept(id: string) {
    this.store.update((s) => {
      const q = s.inquiries.find((i) => i.id === id);
      if (!q) return;
      const p = s.providers.find((x) => x.id === q.providerId)!;
      const at = this.now();
      q.status = 'AwaitingDeposit';
      q.seenAt ??= at;
      q.acceptedAt = at;
      q.depositDueAt = timestampAt(depositDueDate(q.date, p.deposit.dueDays), 20);
      q.history.push({ at, text: 'Vlasnik je prihvatio upit', actor: 'provider' });
      q.messages.push({
        at,
        from: 'provider',
        text: `Dobar dan! Termin je vaš. Kaparu od ${formatDin(q.deposit)} možete uplatiti na račun ili gotovinom kod nas.`,
      });
    });
  }

  decline(id: string, reason: string | undefined, message: string | undefined, closeSlot: boolean) {
    this.store.update((s) => {
      const q = s.inquiries.find((i) => i.id === id);
      if (!q) return;
      const at = this.now();
      q.status = 'Declined';
      q.declineReason = reason;
      q.history.push({ at, text: 'Vlasnik je odbio upit', actor: 'provider' });
      if (message?.trim()) q.messages.push({ at, from: 'provider', text: message.trim() });
      if (closeSlot) {
        s.blocks.push({
          id: newId('b'),
          providerId: q.providerId,
          date: q.date,
          start: q.start,
          kind: 'closed',
          note: reason ?? 'Zatvoreno',
        });
      }
    });
  }

  depositReceived(id: string, amount: number, method: PaymentMethod) {
    this.change(id, (q) => {
      const at = this.now();
      q.status = 'DepositPaid';
      q.deposit = amount;
      q.depositPaidAt = at;
      q.history.push({
        at,
        text: `Kapara od ${formatDin(amount)} je primljena (${method === 'cash' ? 'gotovina' : 'uplata na račun'})`,
        actor: 'provider',
      });
    });
  }

  extendDeposit(id: string, days: number) {
    this.change(id, (q) => {
      const base = q.depositDueAt ? new Date(q.depositDueAt) : new Date();
      q.depositDueAt = new Date(base.getTime() + days * 86_400_000).toISOString();
      q.history.push({
        at: this.now(),
        text: `Rok za kaparu je produžen za ${days} ${days === 1 ? 'dan' : 'dana'}`,
        actor: 'provider',
      });
    });
  }

  paidInFull(id: string) {
    this.change(id, (q) => {
      const at = this.now();
      q.status = 'PaidInFull';
      q.paidInFullAt = at;
      q.history.push({
        at,
        text: `Ostatak od ${formatDin(q.total - q.deposit)} je plaćen`,
        actor: 'provider',
      });
    });
  }

  refundRecorded(id: string) {
    this.change(id, (q) => {
      q.history.push({ at: this.now(), text: 'Kapara je vraćena roditelju', actor: 'provider' });
    });
  }

  cancelByOwner(id: string, reason: string) {
    this.change(id, (q) => {
      const at = this.now();
      q.status = q.depositPaidAt ? 'CancelledRefunded' : 'Archived';
      q.cancelledAt = at;
      q.history.push({ at, text: `Vlasnik je otkazao proslavu: ${reason}`, actor: 'provider' });
    });
  }

  answerChange(id: string, accept: boolean, reason?: string, proposal?: ChangeProposal) {
    this.change(id, (q) => {
      const cr = q.changeRequest;
      if (!cr) return;
      const at = this.now();
      cr.status = accept ? 'accepted' : 'declined';
      cr.answeredAt = at;
      if (accept) {
        q.kids = cr.kidsTo;
        if (cr.kidsPortionsTo !== undefined) q.kidsPortions = cr.kidsPortionsTo;
        if (cr.adultPortionsTo !== undefined) q.adultPortions = cr.adultPortionsTo;
        if (cr.kgTo !== undefined) q.kg = cr.kgTo;
        q.total = cr.totalTo ?? q.total + cr.priceDelta;
      } else {
        cr.reason = reason;
        cr.proposal = proposal;
      }
      q.history.push({
        at,
        text: accept
          ? `Izmena prihvaćena: ${cr.kidsFrom} → ${cr.kidsTo} dece`
          : 'Izmena broja dece je odbijena',
        actor: 'provider',
      });
    });
  }

  /** Undo: put back an inquiry (and blocks) exactly as they were. */
  restore(snapshot: Inquiry, blocks?: CalendarBlock[]) {
    this.store.update((s) => {
      const i = s.inquiries.findIndex((x) => x.id === snapshot.id);
      if (i >= 0) s.inquiries[i] = snapshot;
      if (blocks) s.blocks = blocks;
    });
  }

  snapshotBlocks(): CalendarBlock[] {
    return structuredClone(this.store.blocks());
  }

  sendMessage(id: string, text: string) {
    this.change(id, (q) => q.messages.push({ at: this.now(), from: 'provider', text }));
  }

  // ── Calendar ─────────────────────────────────────────────────────────

  /** "Zauzmi termin": a party booked by phone, or a closed slot. Returns the block id (for undo). */
  block(
    providerId: string,
    date: string,
    start: string | undefined,
    kind: BlockKind,
    note?: string,
  ): string {
    const id = newId('b');
    this.store.update((s) => {
      s.blocks.push({ id, providerId, date, start, kind, note });
    });
    return id;
  }

  unblock(blockId: string) {
    this.store.update((s) => {
      s.blocks = s.blocks.filter((b) => b.id !== blockId);
    });
  }

  restoreBlocks(blocks: CalendarBlock[]) {
    this.store.update((s) => {
      s.blocks.push(...blocks);
    });
  }

  /** Closes every day from–to. Returns the new blocks (for undo). */
  closePeriod(providerId: string, from: string, to: string, note: string): CalendarBlock[] {
    const blocks: CalendarBlock[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      blocks.push({ id: newId('b'), providerId, date: d, kind: 'closed', note });
    }
    this.store.update((s) => {
      s.blocks.push(...blocks);
    });
    return blocks;
  }

  // ── Profile ──────────────────────────────────────────────────────────

  /** Autosave: every change in the profile wizard lands here at once. */
  updateProvider(providerId: string, recipe: (p: Provider) => void) {
    this.store.update((s) => {
      const p = s.providers.find((x) => x.id === providerId);
      if (p) {
        recipe(p);
        p.profileCompletion = profileCompletion(p);
      }
    });
  }

  /** A new owner from "Prijavite rođendaonicu": the account, a 30-day trial and an empty draft. */
  signUp(data: { fullName: string; phone: string; email: string }): string {
    const ownerId = newId('vlasnik');
    this.store.update((s) => {
      s.owners.push({
        id: ownerId,
        name: data.fullName.trim().split(/\s+/)[0] || 'Vlasnik',
        fullName: data.fullName.trim(),
        phone: data.phone,
        email: data.email,
        providerIds: [],
      });
      s.subscriptions.push({
        ownerId,
        plan: 'trial',
        until: addDays(todayIso(), 30),
        invoices: [],
      });
      s.session.ownerId = ownerId;
      s.session.ownerSignedIn = true;
      s.session.role = 'owner';
    });
    this.createDraft(ownerId);
    return ownerId;
  }

  /**
   * A new draft venue for this owner. From "Dodaj još jedan prostor" it stays unsaved until the
   * first step is saved, so leaving the wizard earlier leaves nothing behind.
   */
  createDraft(ownerId: string, unsaved = false): string {
    const id = newId('prostor');
    this.store.update((s) => {
      const owner = s.owners.find((o) => o.id === ownerId)!;
      const draft: Provider = {
        id,
        slug: id,
        name: '',
        category: 'venue',
        cityId: 'novi-sad',
        districtId: '',
        area: '',
        address: '',
        lat: 45.2551,
        lng: 19.8451,
        phone: owner.phone,
        ownerId,
        status: 'draft',
        sponsored: false,
        rating: 0,
        reviewCount: 0,
        tagline: '',
        photos: [],
        kidsCapacity: 20,
        adultsCapacity: 15,
        minAge: 3,
        maxAge: 10,
        amenityIds: [],
        facts: [],
        packages: [
          {
            id: newId('pk'),
            name: 'Osnovni',
            pricing: 'perChild',
            price: 1000,
            minKids: 10,
            durationHours: 2,
            includes: ['Sok i voda', 'Grickalice'],
          },
        ],
        extras: [],
        faq: {},
        deposit: {
          amount: 0,
          dueDays: 3,
          changeKidsDays: 3,
          payOnDay: 'gotovinom ili karticom',
        },
        depositMode: undefined,
        schedule: [[], [], [], [], [], [], []],
        responseHours: 3,
        occupancy: 0,
        profileCompletion: 10,
        createdAt: todayIso(),
        admin: {
          ownerName: owner.name,
          ownerPhone: owner.phone,
          ownerEmail: owner.email,
          claim: 'claimed',
          lastActiveAt: new Date().toISOString(),
          invites: [],
          history: [],
        },
      };
      if (unsaved) draft.unsaved = { previousId: s.session.activeProviderId };
      s.providers.push(draft);
      owner.providerIds.push(id);
      s.session.activeProviderId = id;
    });
    return id;
  }

  /** The owner saved the first step: the new venue is kept. */
  keepDraft(providerId: string) {
    this.updateProvider(providerId, (p) => {
      delete p.unsaved;
    });
  }

  discardUnsaved(providerId: string) {
    this.store.update((s) => dropUnsaved(s, providerId));
  }

  submitForReview(providerId: string) {
    this.updateProvider(providerId, (p) => {
      if (p.reviewComment) p.resubmitted = true;
      if (p.status === 'published') {
        p.pendingChanges = Math.max(p.changes?.length ?? 0, (p.pendingChanges ?? 0) + 1);
      } else {
        p.status = 'review';
      }
      p.admin?.history.unshift({
        id: newId('ver'),
        at: new Date().toISOString(),
        by: this.store.owners().find((o) => o.providerIds.includes(p.id))?.name ?? 'Vlasnik',
        role: 'owner',
        summary: p.changes?.map((c) => c.label).join(', ') || 'Ceo profil',
        outcome: 'waiting',
      });
      p.submittedAt = new Date().toISOString();
      p.reviewComment = undefined;
      p.reviewIssues = undefined;
    });
  }

  saveSchedule(providerId: string, schedule: SlotTemplate[][]) {
    this.store.update((s) => {
      const p = s.providers.find((x) => x.id === providerId);
      if (p) p.schedule = schedule;
    });
  }
}
