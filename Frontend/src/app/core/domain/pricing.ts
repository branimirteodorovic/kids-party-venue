import { Offer, PackageOption, Provider } from '../models';
import { PriceLine } from '../../shared/ui/feedback/display';
import { formatDin } from '../../shared/util/format';
import { isWeekend } from '../../shared/util/dates';

/** The one offer a quote uses: the best for the parent. */
export interface AppliedOffer {
  offer: Offer;
  /** "−20%", "−3.000 din + poklon" */
  label: string;
  /** Money off plus the value of a free extra. */
  saving: number;
  /** Money off only. */
  discount: number;
  freeExtra?: string;
}

export interface Quote {
  lines: PriceLine[];
  total: number;
  deposit: number;
  /** "Ako dođe manje od 12 dece, plaća se minimum 12." */
  minimumNote?: string;
  /** "10 odraslih besplatno" */
  adultsNote?: string;
  /** With an offer: the offer and the total without it. */
  offer?: AppliedOffer;
  regularTotal?: number;
}

export function packageOf(provider: Provider, packageId: string): PackageOption {
  return provider.packages.find((p) => p.id === packageId) ?? provider.packages[0];
}

/** The package price on that day: the weekend price on Saturday and Sunday, when there is one. */
export function packagePrice(pkg: PackageOption, date?: string): number {
  return date && pkg.weekendPrice && isWeekend(date) ? pkg.weekendPrice : pkg.price;
}

/** "vikendom 18.000 din" under a package that costs more on the weekend. */
export function weekendNote(pkg: PackageOption): string | undefined {
  if (!pkg.weekendPrice || pkg.weekendPrice === pkg.price) return undefined;
  return `vikendom ${formatDin(pkg.weekendPrice)}${pkg.pricing === 'perChild' ? ' po detetu' : ''}`;
}

/**
 * Total for a package, number of children and extras. Adults are free in every venue.
 * Without a date the weekday price is used.
 */
export function quote(
  provider: Provider,
  packageId: string,
  kids: number,
  adults: number,
  extraIds: string[] = [],
  date?: string,
): Quote {
  const pkg = packageOf(provider, packageId);
  const price = packagePrice(pkg, date);
  const day = price !== pkg.price ? ' · vikend' : '';
  const lines: PriceLine[] = [];
  let minimumNote: string | undefined;
  if (pkg.pricing === 'perChild') {
    const billed = Math.max(kids, pkg.minKids);
    lines.push({ label: `${kids} dece × ${formatDin(price)}${day}`, amount: billed * price });
    if (pkg.minKids > 1) {
      minimumNote = `Ako dođe manje od ${pkg.minKids} dece, plaća se minimum ${pkg.minKids}.`;
    }
  } else {
    lines.push({ label: `Paket „${pkg.name}“${day}`, amount: price });
  }
  for (const extraId of extraIds) {
    const extra = provider.extras.find((e) => e.id === extraId);
    if (extra) lines.push({ label: extra.name, amount: extra.price });
  }
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  return {
    lines,
    total,
    deposit: Math.min(provider.deposit.amount, total),
    minimumNote,
    adultsNote: adults ? `${adults} odraslih besplatno` : undefined,
  };
}

/** Lowest price shown on cards: "od 1.000 din po detetu" or "Paket od 18.000 din". */
export function priceFrom(provider: Provider): { amount: number; unit: string; from: boolean } {
  if (provider.service) {
    return { amount: provider.service.priceFrom, unit: provider.service.priceUnit, from: true };
  }
  const perChild = provider.packages.filter((p) => p.pricing === 'perChild');
  if (perChild.length) {
    return { amount: Math.min(...perChild.map((p) => p.price)), unit: 'po detetu', from: true };
  }
  const flat = provider.packages.reduce((a, b) => (a.price <= b.price ? a : b));
  const varies = provider.packages.length > 1 || !!flat.weekendPrice;
  return { amount: flat.price, unit: `za ${flat.durationHours} sata`, from: varies };
}

/** "oko 18.000 din za 15 dece" for result cards, on the searched day when there is one. */
export function estimate(provider: Provider, kids: number, date?: string): number {
  const pkg = provider.packages.find((p) => p.popular) ?? provider.packages[0];
  return quote(provider, pkg.id, kids, 0, [], date).total;
}
