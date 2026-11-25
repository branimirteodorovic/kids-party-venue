import { PackageOption, Provider, ProviderCategory } from '../models';
import { packageOf, quote, packagePrice } from './pricing';
import { cakeFee } from './faq';
import { formatDin } from '../../shared/util/format';
import { addDays, daysBetween } from '../../shared/util/dates';

/** One provider in the parent's party plan. Portions and weight only for catering and cakes. */
export interface PlanItem {
  providerId: string;
  packageId: string;
  kidsPortions?: number;
  adultPortions?: number;
  kg?: number;
  /** The inquiry sent for this item. */
  inquiryId?: string;
}

/** "Plan proslave": one date and guest count, several providers asked at once. */
export interface PartyPlan {
  id: string;
  /** Tracking link, /plan/:token */
  token: string;
  date?: string;
  start?: string;
  end?: string;
  kids: number;
  childName: string;
  childAge?: number;
  items: PlanItem[];
  createdAt: string;
  sentAt?: string;
  parentName?: string;
  parentPhone?: string;
}

/** The order of the plan's sections. Several venues are allowed (ask three, pick one). */
export const PLAN_SECTIONS: { category: ProviderCategory; label: string; max: number }[] = [
  { category: 'venue', label: 'Rođendaonica', max: 3 },
  { category: 'catering', label: 'Ketering', max: 1 },
  { category: 'cake', label: 'Torta', max: 1 },
  { category: 'animator', label: 'Animator', max: 1 },
  { category: 'decor', label: 'Dekoracija', max: 1 },
  { category: 'photo', label: 'Fotograf', max: 1 },
];

export const PLAN_TIMES = [
  { start: '10:00', end: '12:00' },
  { start: '13:00', end: '15:00' },
  { start: '15:00', end: '17:00' },
  { start: '17:00', end: '19:00' },
];

/** About 12 slices per kilogram, rounded to half a kilo. */
export function recommendedKg(kids: number): number {
  return Math.max(1, Math.round((kids / 12) * 2) / 2);
}

export function slices(kg: number): number {
  return Math.round(kg * 12);
}

export function kidsMenu(p: Provider): PackageOption {
  return p.packages.find((x) => x.id === 'deciji') ?? p.packages[0];
}

export function adultsMenu(p: Provider): PackageOption | undefined {
  return p.packages.find((x) => x.id === 'odrasli');
}

/** The package with food for children, so outside catering would only be for adults. */
export function includesFood(pkg: PackageOption): boolean {
  return pkg.includes.some((i) => /pica|hran|sendvič/i.test(i));
}

export function includesAnimator(pkg: PackageOption): boolean {
  return pkg.includes.some((i) => /animator/i.test(i)) || /animator/i.test(pkg.name);
}

export interface ItemQuote {
  total: number;
  /** "= 15 × 1.300 din + torta 500" */
  formula: string;
  /** "15 dečjih + 20 za odrasle", "3 kg", "2 h" */
  amount: string;
}

/** New items get portions and cake size from the number of children; adult portions are set on the order. */
export function newItem(p: Provider, kids: number): PlanItem {
  const pkg = p.packages.find((x) => x.popular) ?? p.packages[0];
  const item: PlanItem = { providerId: p.id, packageId: pkg.id };
  if (p.category === 'catering') {
    item.packageId = kidsMenu(p).id;
    item.kidsPortions = kids;
    item.adultPortions = 0;
  }
  if (p.category === 'cake') item.kg = recommendedKg(kids);
  return item;
}

/** Price of one plan item for the plan's guests. */
export function itemQuote(
  p: Provider,
  item: PlanItem,
  kids: number,
  withCake = false,
  date?: string,
): ItemQuote {
  const pkg = packageOf(p, item.packageId);
  const n = (x: number) => formatDin(x).replace(' din', '');
  if (p.category === 'venue') {
    const base = quote(p, pkg.id, kids, [], date).total;
    const fee = withCake ? cakeFee(p) : 0;
    const billed = Math.max(kids, pkg.minKids);
    const formula =
      pkg.pricing === 'perChild'
        ? `= ${billed} × ${formatDin(packagePrice(pkg, date))}`
        : `Paket „${pkg.name}“`;
    return {
      total: base + fee,
      formula: fee ? `${formula} + torta ${n(fee)}` : formula,
      amount: `${kids} dece`,
    };
  }
  if (p.category === 'catering') {
    const k = item.kidsPortions ?? kids;
    const a = item.adultPortions ?? 0;
    const adultPkg = adultsMenu(p);
    const total = k * kidsMenu(p).price + a * (adultPkg?.price ?? 0);
    return {
      total,
      formula: `= ${k} × ${n(kidsMenu(p).price)}${a ? ` + ${a} × ${n(adultPkg!.price)}` : ''}`,
      amount: a ? `${k} dečjih + ${a} za odrasle` : `${k} dečjih`,
    };
  }
  if (p.category === 'cake') {
    const kg = item.kg ?? recommendedKg(kids);
    return {
      total: Math.round(kg * pkg.price),
      formula: `= ${String(kg).replace('.', ',')} kg × ${formatDin(pkg.price)}`,
      amount: `${String(kg).replace('.', ',')} kg`,
    };
  }
  const price = pkg.pricing === 'perChild' ? pkg.price * Math.max(kids, pkg.minKids) : pkg.price;
  return { total: price, formula: 'za ceo paket', amount: pkg.name };
}

/** Last day the guest count can change for this provider. Cakes go into the oven early. */
export function changeDeadline(p: Provider, date: string): string {
  const days = p.category === 'cake' ? (p.service?.leadDays ?? 3) : p.deposit.changeKidsDays;
  return addDays(date, -days);
}

/** Deposit and cancellation, in one line per provider. */
export function depositLine(p: Provider, total: number): { text: string; warning: boolean } {
  if (p.category === 'cake')
    return { text: 'Bez kapare, plaćate pri preuzimanju.', warning: false };
  if (p.category === 'catering') {
    return {
      text: `Kapara 50% (${formatDin(Math.round(total / 2))}) pri potvrdi. Broj porcija menjate do ${p.deposit.changeKidsDays} dana pre.`,
      warning: false,
    };
  }
  const deposit =
    p.depositMode === 'percent' && p.depositPercent
      ? `Kapara ${p.depositPercent}% (${formatDin(Math.round((total * p.depositPercent) / 100))})`
      : `Kapara ${formatDin(Math.min(p.deposit.amount, total))}`;
  return { text: `${deposit}. Kapara se ne vraća ako otkažete.`, warning: false };
}

/** Days left until the party, or undefined without a date. */
export function daysUntil(date: string | undefined, today: string): number | undefined {
  return date ? daysBetween(today, date) : undefined;
}
