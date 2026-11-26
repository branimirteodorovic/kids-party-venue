import { City, Provider, ProviderCategory, ProviderStatus, Review, Subscription } from '../models';
import { BadgeTone } from '../../shared/ui/badge/badge';
import { addDays, daysBetween, dateOf, formatDayMonth, todayIso } from '../../shared/util/dates';

export const STATUS_META: Record<ProviderStatus, { label: string; tone: BadgeTone; icon: string }> =
  {
    published: { label: 'Objavljeno', tone: 'success', icon: 'circle-check' },
    review: { label: 'Na proveri', tone: 'warning', icon: 'clock' },
    returned: { label: 'Vraćeno', tone: 'accent', icon: 'pencil' },
    draft: { label: 'Nacrt', tone: 'muted', icon: 'file-text' },
    paused: { label: 'Sakriveno', tone: 'refunded', icon: 'eye-off' },
  };

export const STATUS_ORDER: ProviderStatus[] = [
  'published',
  'review',
  'returned',
  'draft',
  'paused',
];

/** The admin's own words for categories: one shop, many shops. */
export const ADMIN_CATEGORY: Record<ProviderCategory, { one: string; many: string }> = {
  venue: { one: 'Rođendaonica', many: 'Rođendaonice' },
  catering: { one: 'Ketering', many: 'Ketering' },
  cake: { one: 'Poslastičarnica', many: 'Poslastičarnice' },
  animator: { one: 'Animator', many: 'Animatori' },
  decor: { one: 'Dekoracija', many: 'Dekoracija' },
  photo: { one: 'Fotograf', many: 'Fotografi' },
};

export const CATEGORY_ORDER: ProviderCategory[] = [
  'venue',
  'catering',
  'cake',
  'animator',
  'decor',
  'photo',
];

export const CLAIM_META: Record<
  NonNullable<Provider['admin']>['claim'],
  { label: string; tone: BadgeTone }
> = {
  claimed: { label: 'Preuzet', tone: 'neutral' },
  opened: { label: 'Pozvan · otvorio', tone: 'info' },
  invited: { label: 'Pozvan · nije otvorio', tone: 'warning' },
  none: { label: 'Nije pozvan', tone: 'muted' },
};

/** "Torte Mila" → "torte-mila", "Šećerko" → "secerko". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ── Review queue ───────────────────────────────────────────────────────────

export type QueueKind = 'new' | 'resubmitted' | 'photos' | 'rename' | 'changes';

export interface QueueItem {
  provider: Provider;
  kind: QueueKind;
  /** The name as it will be after approval. */
  title: string;
  label: string;
  detail: string;
  at: string;
}

function hasBeenPublished(p: Provider): boolean {
  return p.status === 'published' || !!p.admin?.history.some((v) => v.outcome === 'published');
}

/** "Kids Corner Detelinara" → "Mali Svet Detelinara" reads as "Kids Corner → Mali Svet". */
export function shortRename(before: string, after: string): string {
  const a = before.split(' ');
  const b = after.split(' ');
  while (a.length > 1 && b.length > 1 && a[a.length - 1] === b[b.length - 1]) {
    a.pop();
    b.pop();
  }
  return `${a.join(' ')} → ${b.join(' ')}`;
}

export function inQueue(p: Provider): boolean {
  return p.status === 'review' || (p.pendingChanges ?? 0) > 0;
}

export function queueItem(p: Provider): QueueItem {
  const changes = p.changes ?? [];
  const at = p.submittedAt ?? p.createdAt;
  const rename = changes.find((c) => c.field === 'name');
  const title = rename?.after ?? p.name;
  const labels = changes.map((c) => c.label.toLowerCase()).join(', ');
  const detail = labels ? labels[0].toUpperCase() + labels.slice(1) : 'ceo profil';
  if (p.resubmitted) {
    return {
      provider: p,
      kind: 'resubmitted',
      title,
      label: 'Ponovo poslato posle dorade',
      detail,
      at,
    };
  }
  if (!hasBeenPublished(p)) {
    return { provider: p, kind: 'new', title, label: 'Novi profil', detail: 'ceo profil', at };
  }
  if (changes.length === 1 && changes[0].field === 'photos') {
    const n = changes[0].photos?.length ?? 0;
    return {
      provider: p,
      kind: 'photos',
      title,
      label: 'Nove slike',
      detail: `${n} ${n === 1 ? 'slika' : n < 5 ? 'slike' : 'slika'}`,
      at,
    };
  }
  if (changes.length === 1 && rename) {
    return {
      provider: p,
      kind: 'rename',
      title,
      label: 'Promena naziva',
      detail: shortRename(rename.before ?? '', rename.after ?? ''),
      at,
    };
  }
  return {
    provider: p,
    kind: 'changes',
    title,
    label: 'Izmene',
    detail: changes.length ? detail : 'proverite ceo profil',
    at,
  };
}

/** Newest first, so a profile sent again after a return comes up right away. */
export function reviewQueue(providers: Provider[]): QueueItem[] {
  return providers
    .filter(inQueue)
    .map(queueItem)
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** "19 h", "2 dana" for "najstariji čeka …". */
export function waitingFor(at: string, now = new Date()): string {
  const hours = Math.max(1, Math.round((now.getTime() - new Date(at).getTime()) / 3_600_000));
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} dana`;
}

// ── Text diff ──────────────────────────────────────────────────────────────

export interface DiffPart {
  text: string;
  kind: 'same' | 'del' | 'ins';
}

/** A word diff (longest common subsequence), for "Opis" before and after. */
export function wordDiff(before: string, after: string): DiffPart[] {
  // Each word keeps its trailing space, so a changed phrase reads as one piece.
  const a = before.match(/\S+\s*/g) ?? [];
  const b = after.match(/\S+\s*/g) ?? [];
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const parts: DiffPart[] = [];
  const push = (text: string, kind: DiffPart['kind']) => {
    const last = parts[parts.length - 1];
    if (last && last.kind === kind) last.text += text;
    else parts.push({ text, kind });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(a[i], 'same');
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      push(a[i++], 'del');
    } else {
      push(b[j++], 'ins');
    }
  }
  while (i < n) push(a[i++], 'del');
  while (j < m) push(b[j++], 'ins');
  return parts;
}

// ── Reviews ────────────────────────────────────────────────────────────────

const PHONE = /(\+381|\b0)\s?6\d[\s/-]?\d{3}[\s-]?\d{3,4}\b|\b0\d{2}[\s/-]?\d{3}[\s-]?\d{3}\b/g;

export function hasPhone(text: string): boolean {
  return new RegExp(PHONE.source).test(text);
}

export function hidePhone(text: string): string {
  return text.replace(PHONE, '[broj sakriven]');
}

export function reviewFlags(r: Review): string[] {
  const flags: string[] = [];
  if (hasPhone(r.text)) flags.push('Sadrži broj telefona');
  if (!r.inquiryId) flags.push('Nije sa proslave preko portala');
  return flags;
}

// ── Subscriptions ──────────────────────────────────────────────────────────

export type SubState = 'late' | 'soon' | 'trial' | 'active' | 'free';

export interface SubStatus {
  state: SubState;
  label: string;
  tone: BadgeTone;
  /** Days late, for "Kasni 5 dana". */
  days: number;
}

export function subscriptionStatus(s: Subscription, today = todayIso()): SubStatus {
  const left = daysBetween(today, s.until);
  if (s.plan === 'free') return { state: 'free', label: 'Besplatni', tone: 'neutral', days: 0 };
  if (s.plan === 'trial') {
    return {
      state: 'trial',
      label: `Probni do ${formatDayMonth(s.until)}`,
      tone: 'info',
      days: 0,
    };
  }
  if (left < 0) {
    const d = -left;
    return {
      state: 'late',
      label: `Kasni ${d} ${d === 1 ? 'dan' : 'dana'}`,
      tone: 'danger',
      days: d,
    };
  }
  if (left <= 10) {
    return { state: 'soon', label: `Ističe ${formatDayMonth(s.until)}`, tone: 'warning', days: 0 };
  }
  return { state: 'active', label: 'Aktivna', tone: 'success', days: 0 };
}

/** The new "paid until" after a payment: a month (or a year) after the old date. */
/** Paid until, after paying for `plan`: a free profile starts today, others continue their period. */
export function nextUntil(s: Subscription, plan = s.plan, today = todayIso()): string {
  const from = s.plan === 'free' ? today : s.until;
  return addDays(from, plan === 'pro-yearly' ? 365 : 30);
}

// ── Activity and cities ────────────────────────────────────────────────────

/** "danas", "juče", "pre 3 dana", "neaktivan 64 dana". */
export function activityText(at: string | undefined, today = todayIso()): string {
  if (!at) return '—';
  const days = daysBetween(dateOf(at), today);
  if (days <= 0) return 'danas';
  if (days === 1) return 'juče';
  if (days > 30) return `neaktivan ${days} dana`;
  return `pre ${days} dana`;
}

export function inactiveDays(p: Provider, today = todayIso()): number {
  const at = p.admin?.lastActiveAt;
  return at ? daysBetween(dateOf(at), today) : 0;
}

export interface CityCounts {
  published: number;
  review: number;
  draft: number;
}

/** Venues by status in a city; "returned" counts with the drafts. */
export function cityCounts(city: City, providers: Provider[]): CityCounts {
  const venues = providers.filter((p) => p.cityId === city.id && p.category === 'venue');
  return {
    published: venues.filter((p) => p.status === 'published').length,
    review: venues.filter((p) => p.status === 'review').length,
    draft: venues.filter((p) => p.status === 'draft' || p.status === 'returned').length,
  };
}

/** Closed, with enough published venues that parents would find a real choice. */
export function readyToOpen(city: City, providers: Provider[]): boolean {
  return !city.open && cityCounts(city, providers).published >= 2;
}

/** The subscription a profile is billed under: its own row, or its owner's. */
export function subscriptionOf(
  p: Provider,
  subs: Subscription[],
  owners: { id: string; providerIds: string[] }[],
): Subscription | undefined {
  const own = subs.find((s) => s.providerId === p.id);
  if (own) return own;
  const owner = owners.find((o) => o.providerIds.includes(p.id));
  return owner ? subs.find((s) => s.ownerId === owner.id) : undefined;
}

/** "Pro do 30.11.", "Probni do 1.3.", "Kasni 5 dana", "Besplatni" for the providers table. */
export function planText(s: Subscription | undefined, today = todayIso()): SubStatus {
  if (!s || s.plan === 'free')
    return { state: 'free', label: 'Besplatni', tone: 'neutral', days: 0 };
  const st = subscriptionStatus(s, today);
  if (st.state !== 'active') return st;
  const label =
    s.plan === 'pro-yearly'
      ? `Pro god. do ${formatDayMonth(s.until)}${s.until.slice(0, 4)}.`
      : `Pro do ${formatDayMonth(s.until)}`;
  return { ...st, label, tone: 'neutral' };
}
