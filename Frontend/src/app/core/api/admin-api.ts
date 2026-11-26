import { computed, inject, Injectable } from '@angular/core';
import { DemoStore, newId } from '../../demo/demo-store';
import {
  Amenity,
  InviteChannel,
  PromoCode,
  Prospect,
  Provider,
  ProviderCategory,
  ReviewSection,
} from '../models';
import { hidePhone, nextUntil, reviewQueue, slugify } from '../domain/admin';
import { todayIso } from '../../shared/util/dates';

/** The admin signs as one person in the demo. */
export const ADMIN_NAME = 'Branimir';

const WIZARD_LABEL: Record<ReviewSection, string> = {
  Osnovno: 'Osnovno',
  Slike: 'Slike',
  Kapacitet: 'Kapacitet i pogodnosti',
  Paketi: 'Paketi',
  Pravila: 'Pravila',
  Kapara: 'Kapara i otkazivanje',
};

export interface ReturnNote {
  section: ReviewSection;
  text: string;
}

export interface NewProviderInput {
  name: string;
  category: ProviderCategory;
  cityId: string;
  districtId: string;
  ownerName: string;
  /** A phone number, or an email address when sent by email. */
  ownerPhone: string;
  via: InviteChannel;
  /** Save as a draft and invite later. */
  send: boolean;
  prospectId?: string;
}

export interface PaymentInput {
  amount: number;
  date: string;
  method: 'transfer' | 'cash' | 'other';
}

/** Everything the portal team does: review, invite, hide, record payments, edit catalogs, open cities. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly store = inject(DemoStore);

  readonly queue = computed(() => reviewQueue(this.store.providers()));
  readonly pendingReviews = computed(() =>
    this.store.reviews().filter((r) => r.status === 'pending'),
  );

  private provider(id: string, recipe: (p: Provider) => void) {
    this.store.update((s) => {
      const p = s.providers.find((x) => x.id === id);
      if (p) recipe(p);
    });
  }

  private now() {
    return new Date().toISOString();
  }

  // ── Review ───────────────────────────────────────────────────────────────

  /** Publishes a new profile, or puts the waiting changes live. */
  approve(id: string) {
    this.provider(id, (p) => {
      for (const c of p.changes ?? []) {
        if (c.field === 'name' && c.after) p.name = c.after;
        if (c.field === 'tagline' && c.after) p.tagline = c.after;
        if (c.field === 'cover' && c.photos?.[0]) p.photos = [c.photos[0], ...p.photos.slice(1)];
        if (c.field === 'photos' && c.photos) p.photos = [...p.photos, ...c.photos];
      }
      const summary = p.changes?.length
        ? p.changes.map((c) => c.label).join(', ')
        : p.status === 'review'
          ? 'Prva objava'
          : 'Izmene u profilu';
      p.status = 'published';
      p.changes = undefined;
      p.pendingChanges = 0;
      p.resubmitted = false;
      p.reviewComment = undefined;
      p.reviewIssues = undefined;
      const waiting = p.admin?.history.find((v) => v.outcome === 'waiting');
      if (waiting) waiting.outcome = 'published';
      p.admin?.history.unshift({
        id: newId('ver'),
        at: this.now(),
        by: ADMIN_NAME,
        role: 'admin',
        summary: `Odobreno: ${summary.toLowerCase()}`,
        outcome: 'published',
      });
    });
  }

  /** Back to the owner with a comment per section. A published profile stays live meanwhile. */
  returnToOwner(id: string, notes: ReturnNote[]) {
    this.provider(id, (p) => {
      const comment = notes.map((n) => n.text.trim()).join(' ');
      p.reviewComment = comment;
      p.reviewIssues = notes.map((n) => {
        const first = n.text.trim().split(/(?<=[.!?])\s/)[0];
        return `${WIZARD_LABEL[n.section]} · ${first}`;
      });
      if (p.status === 'review') p.status = 'returned';
      p.pendingChanges = 0;
      p.resubmitted = false;
      const waiting = p.admin?.history.find((v) => v.outcome === 'waiting');
      if (waiting) waiting.outcome = 'returned';
      p.admin?.history.unshift({
        id: newId('ver'),
        at: this.now(),
        by: ADMIN_NAME,
        role: 'admin',
        summary: 'Vraćeno na doradu',
        outcome: 'returned',
        comment,
      });
    });
  }

  /** A new version with the old values; nothing is deleted. */
  restoreVersion(id: string, versionId: string) {
    this.provider(id, (p) => {
      const v = p.admin?.history.find((x) => x.id === versionId);
      if (!v?.restore) return;
      for (const r of v.restore) {
        const pkg = p.packages.find((x) => x.id === r.packageId);
        if (!pkg) continue;
        if (r.price !== undefined) pkg.price = r.price;
        if (r.weekendPrice !== undefined) pkg.weekendPrice = r.weekendPrice;
        if (r.minKids !== undefined) pkg.minKids = r.minKids;
        if (r.maxKids !== undefined) pkg.maxKids = r.maxKids;
        if (r.includes) pkg.includes = [...r.includes];
      }
      p.admin!.history.unshift({
        id: newId('ver'),
        at: this.now(),
        by: ADMIN_NAME,
        role: 'admin',
        summary: `Vraćena verzija: ${v.summary.toLowerCase()}`,
        outcome: 'published',
        rows: v.rows?.map((r) => ({ field: r.field, before: r.after, after: r.before })),
      });
    });
  }

  // ── Invitations and actions ──────────────────────────────────────────────

  sendInvite(id: string, via: InviteChannel, to: string) {
    this.provider(id, (p) => {
      p.admin ??= { claim: 'none', invites: [], history: [] };
      p.admin.invites.unshift({ at: this.now(), kind: 'sent', via, to });
      if (p.admin.claim !== 'claimed') p.admin.claim = 'invited';
    });
  }

  hide(id: string, reason: string) {
    this.provider(id, (p) => {
      p.admin ??= { claim: 'none', invites: [], history: [] };
      p.admin.hidden = { reason, at: this.now() };
      if (p.status === 'published') p.status = 'paused';
    });
  }

  unhide(id: string) {
    this.provider(id, (p) => {
      if (p.admin) p.admin.hidden = undefined;
      if (p.status === 'paused' && !p.admin?.blocked) p.status = 'published';
    });
  }

  block(id: string, reason: string) {
    this.store.update((s) => {
      const p = s.providers.find((x) => x.id === id);
      if (!p) return;
      p.admin ??= { claim: 'none', invites: [], history: [] };
      p.admin.blocked = { reason, at: this.now() };
      if (p.status === 'published') p.status = 'paused';
      // Open inquiries close, with a note to the parents.
      for (const q of s.inquiries.filter(
        (x) => x.providerId === id && ['New', 'Seen'].includes(x.status),
      )) {
        q.status = 'Declined';
        q.declineReason = 'Ponuđač trenutno ne prima upite.';
      }
    });
  }

  unblock(id: string) {
    this.provider(id, (p) => {
      if (p.admin) p.admin.blocked = undefined;
      if (p.status === 'paused' && !p.admin?.hidden) p.status = 'published';
    });
  }

  /** A draft profile the admin fills in for the owner, then sends them a link. */
  createProvider(input: NewProviderInput): string {
    const id = this.uniqueId(slugify(input.name));
    const email = input.ownerPhone.includes('@');
    this.store.update((s) => {
      const city = s.cities.find((c) => c.id === input.cityId)!;
      const district = city.districts.find((d) => d.id === input.districtId);
      const base = s.providers.find((p) => p.category === input.category) ?? s.providers[0];
      const area = district?.name ?? city.name;
      s.providers.push({
        ...structuredClone(base),
        id,
        slug: id,
        name: input.name.trim(),
        cityId: city.id,
        districtId: input.districtId,
        area,
        address: `${area}, ${city.name}`,
        lat: city.lat,
        lng: city.lng,
        phone: email ? base.phone : input.ownerPhone,
        ownerId: undefined,
        status: 'draft',
        sponsored: false,
        rating: 0,
        reviewCount: 0,
        changes: undefined,
        pendingChanges: 0,
        faq: {},
        profileCompletion: 70,
        createdAt: todayIso(),
        admin: {
          ownerName: input.ownerName.trim() || undefined,
          ownerPhone: email ? undefined : input.ownerPhone,
          ownerEmail: email ? input.ownerPhone : undefined,
          claim: input.send ? 'invited' : 'none',
          createdByAdmin: todayIso(),
          invites: input.send
            ? [{ at: this.now(), kind: 'sent', via: input.via, to: input.ownerPhone }]
            : [],
          history: [],
        },
      });
      const prospect = s.prospects.find((x) => x.id === input.prospectId);
      if (prospect) {
        prospect.providerId = id;
        prospect.status = 'interested';
        prospect.note = input.send ? 'Profil napravljen, pozivnica poslata.' : 'Profil u nacrtu.';
      }
    });
    return id;
  }

  private uniqueId(base: string): string {
    const taken = new Set(this.store.providers().map((p) => p.id));
    let id = base || 'ponudjac';
    for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
    return id;
  }

  // ── Prospects ────────────────────────────────────────────────────────────

  saveProspect(p: Prospect) {
    this.store.update((s) => {
      const i = s.prospects.findIndex((x) => x.id === p.id);
      if (i >= 0) s.prospects[i] = p;
      else s.prospects.unshift(p);
    });
  }

  // ── Payments ─────────────────────────────────────────────────────────────

  recordPayment(ownerId: string, pay: PaymentInput) {
    this.store.update((s) => {
      const sub = s.subscriptions.find((x) => x.ownerId === ownerId);
      if (!sub) return;
      const open = sub.invoices.find((i) => i.status !== 'paid');
      const until = nextUntil(sub, open?.plan);
      if (open) {
        open.status = 'paid';
        open.paidOn = pay.date;
        open.amount = pay.amount;
        open.method = pay.method === 'transfer' ? 'transfer' : undefined;
        // An upgrade or a switch to the yearly plan starts with its first paid invoice.
        sub.plan = open.plan;
      } else {
        sub.invoices.unshift({
          id: newId('inv'),
          number: `R-2026-${1400 + s.subscriptions.length}`,
          date: pay.date,
          amount: pay.amount,
          status: 'paid',
          plan: sub.plan,
          period: 'sledeći mesec',
          paidOn: pay.date,
          method: pay.method === 'transfer' ? 'transfer' : undefined,
        });
      }
      sub.until = until;
      sub.overdue = false;
    });
  }

  addPromo(code: PromoCode) {
    this.store.update((s) => {
      s.promoCodes.unshift(code);
    });
  }

  // ── Reviews ──────────────────────────────────────────────────────────────

  approveReview(id: string, maskPhone = false) {
    this.store.update((s) => {
      const r = s.reviews.find((x) => x.id === id);
      if (!r) return;
      if (maskPhone) r.text = hidePhone(r.text);
      r.status = 'published';
      const p = s.providers.find((x) => x.id === r.providerId);
      if (p) {
        const published = s.reviews.filter(
          (x) => x.providerId === p.id && x.status === 'published',
        );
        p.reviewCount = Math.max(p.reviewCount + 1, published.length);
        const sum = published.reduce((n, x) => n + x.rating, 0);
        p.rating = Math.round((sum / published.length) * 10) / 10;
      }
    });
  }

  rejectReview(id: string, reason: string) {
    this.store.update((s) => {
      const r = s.reviews.find((x) => x.id === id);
      if (r) {
        r.status = 'hidden';
        r.rejectReason = reason;
      }
    });
  }

  /** Back to the queue, for "Poništi". */
  reopenReview(id: string, text: string) {
    this.store.update((s) => {
      const r = s.reviews.find((x) => x.id === id);
      if (!r) return;
      if (r.status === 'published') {
        const p = s.providers.find((x) => x.id === r.providerId);
        if (p) p.reviewCount = Math.max(0, p.reviewCount - 1);
      }
      r.status = 'pending';
      r.text = text;
      r.rejectReason = undefined;
    });
  }

  // ── Catalogs ─────────────────────────────────────────────────────────────

  updateAmenity(id: string, change: Partial<Amenity>) {
    this.store.update((s) => {
      const a = s.amenities.find((x) => x.id === id);
      if (a) Object.assign(a, change);
    });
  }

  addAmenity(label: string): string {
    const id = newId('am');
    this.store.update((s) => {
      s.amenities.push({ id, label, icon: 'sparkles', filter: false });
    });
    return id;
  }

  removeAmenity(id: string) {
    this.store.update((s) => {
      s.amenities = s.amenities.filter((a) => a.id !== id);
    });
  }

  moveAmenity(from: number, to: number) {
    this.store.update((s) => {
      const [a] = s.amenities.splice(from, 1);
      s.amenities.splice(to, 0, a);
    });
  }

  addDistrict(cityId: string, name: string, locative: string) {
    this.store.update((s) => {
      const c = s.cities.find((x) => x.id === cityId);
      const slug = slugify(name);
      c?.districts.push({ id: slug, slug, name: name.trim(), locative: locative.trim() });
    });
  }

  renameDistrict(cityId: string, id: string, name: string) {
    this.store.update((s) => {
      const d = s.cities.find((x) => x.id === cityId)?.districts.find((x) => x.id === id);
      if (d) d.name = name;
    });
  }

  moveDistrict(cityId: string, from: number, to: number) {
    this.store.update((s) => {
      const list = s.cities.find((x) => x.id === cityId)?.districts;
      if (!list) return;
      const [d] = list.splice(from, 1);
      list.splice(to, 0, d);
    });
  }

  removeDistrict(cityId: string, id: string) {
    this.store.update((s) => {
      const c = s.cities.find((x) => x.id === cityId);
      if (c) c.districts = c.districts.filter((d) => d.id !== id);
    });
  }

  // ── Cities ───────────────────────────────────────────────────────────────

  setLocative(cityId: string, locative: string) {
    this.store.update((s) => {
      const c = s.cities.find((x) => x.id === cityId);
      if (c) c.locative = locative;
    });
  }

  setCityOpen(cityId: string, open: boolean, openedAt = todayIso()) {
    this.store.update((s) => {
      const c = s.cities.find((x) => x.id === cityId);
      if (!c) return;
      c.open = open;
      c.openedAt = open ? openedAt : undefined;
    });
  }
}
