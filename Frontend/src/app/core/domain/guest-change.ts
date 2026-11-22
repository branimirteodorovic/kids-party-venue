import { Inquiry, Provider } from '../models';
import { adultsMenu, changeDeadline, itemQuote, recommendedKg } from './plan';
import { packageOf, packagePrice } from './pricing';
import { offerDelta } from './offers';
import { formatDin, pluralSr } from '../../shared/util/format';

const GUESTS = { one: 'gosta', few: 'gosta', other: 'gostiju' };

export type ChangeMode = 'request' | 'notice' | 'closed';

/** One line of the "bilo → novo" table. */
export interface ChangeLine {
  label: string;
  from: string;
  to: string;
}

/** What happens to one provider's booking when the guest count changes. */
export interface ChangeRow {
  inquiry: Inquiry;
  provider: Provider;
  mode: ChangeMode;
  lines: ChangeLine[];
  totalFrom: number;
  totalTo: number;
  deadline: string;
  kidsPortions?: number;
  adultPortions?: number;
  kg?: number;
  note?: string;
}

export interface ChangeOverrides {
  kidsPortions?: number;
  adultPortions?: number;
}

/**
 * New price for each booking. Venues and catering go into the request, a flat-price animator only
 * gets a notice, and a cake past its deadline stays as it is.
 */
export function changeRow(
  q: Inquiry,
  p: Provider,
  kids: number,
  adults: number,
  today: string,
  overrides: ChangeOverrides = {},
): ChangeRow {
  const deadline = changeDeadline(p, q.date);
  const open = deadline >= today;
  const pkg = packageOf(p, q.packageId);
  const item = {
    providerId: p.id,
    packageId: q.packageId,
    kidsPortions: q.kidsPortions,
    adultPortions: q.adultPortions,
    kg: q.kg,
  };
  const before = itemQuote(p, item, q.kids, q.adults, false, q.date).total;
  const row: ChangeRow = {
    inquiry: q,
    provider: p,
    mode: 'request',
    lines: [],
    totalFrom: q.total,
    totalTo: q.total,
    deadline,
  };

  if (p.category === 'venue') {
    const billedFrom = Math.max(q.kids, pkg.minKids);
    const billedTo = Math.max(kids, pkg.minKids);
    row.lines = [
      { label: 'Deca', from: String(q.kids), to: String(kids) },
      {
        label: 'Naplaćuje se',
        from: `${billedFrom} × ${formatDin(packagePrice(pkg, q.date)).replace(' din', '')}`,
        to: `${billedTo} × ${formatDin(packagePrice(pkg, q.date)).replace(' din', '')}`,
      },
    ];
    if (pkg.pricing === 'perChild' && kids < pkg.minKids) {
      row.note = `Paket ima minimum ${pkg.minKids} dece — plaća se ${pkg.minKids} i ako dođe ${kids}.`;
    }
    const after = itemQuote(p, item, kids, adults, false, q.date).total;
    row.totalTo = q.total + offerDelta(q.offer, after - before);
    if (pkg.pricing === 'flat') row.mode = 'notice';
  } else if (p.category === 'catering') {
    const kp = overrides.kidsPortions ?? kids;
    const ap = adultsMenu(p) ? (overrides.adultPortions ?? adults) : 0;
    row.kidsPortions = kp;
    row.adultPortions = ap;
    row.lines = [
      { label: 'Dečje porcije', from: String(q.kidsPortions ?? q.kids), to: String(kp) },
    ];
    if (adultsMenu(p)) {
      row.lines.push({
        label: 'Porcije za odrasle',
        from: String(q.adultPortions ?? 0),
        to: String(ap),
      });
    }
    const after = itemQuote(
      p,
      { ...item, kidsPortions: kp, adultPortions: ap },
      kids,
      adults,
    ).total;
    row.totalTo = q.total + offerDelta(q.offer, after - before);
  } else if (p.category === 'cake') {
    const kg = recommendedKg(kids, adults);
    row.kg = open ? kg : q.kg;
    row.lines = [
      { label: 'Torta', from: `${kgText(q.kg ?? 2)}`, to: `${kgText(open ? kg : (q.kg ?? 2))}` },
    ];
    if (open) {
      const after = itemQuote(p, { ...item, kg }, kids, adults).total;
      row.totalTo = q.total + offerDelta(q.offer, after - before);
    } else {
      row.mode = 'closed';
      row.note = `Preporuka za ${pluralSr(kids + adults, GUESTS)} bila bi ${kgText(kg)}.`;
    }
  } else {
    row.mode = 'notice';
    row.note = pkg.maxKids
      ? `Paket važi do ${pkg.maxKids} dece — cena ostaje ista. Ponuđač samo dobija obaveštenje.`
      : 'Cena je za ceo paket i ostaje ista. Ponuđač samo dobija obaveštenje.';
  }
  if (!open && row.mode === 'request') row.mode = 'closed';
  if (row.mode === 'closed') row.totalTo = row.totalFrom;
  return row;
}

export function kgText(kg: number): string {
  return `${String(kg).replace('.', ',')} kg`;
}

/** "−3.300 din", "+1.200 din", "isto" */
export function deltaText(delta: number): string {
  if (!delta) return 'isto';
  return `${delta < 0 ? '−' : '+'}${formatDin(Math.abs(delta))}`;
}
