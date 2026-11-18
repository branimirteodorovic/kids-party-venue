import { Offer, PackageOption, Provider } from '../models';
import { PriceLine } from '../../shared/ui/feedback/display';
import { formatDin } from '../../shared/util/format';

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

/** Total for a package, number of children and extras. Adults are free in every venue. */
export function quote(
  provider: Provider,
  packageId: string,
  kids: number,
  adults: number,
  extraIds: string[] = [],
): Quote {
  const pkg = packageOf(provider, packageId);
  const lines: PriceLine[] = [];
  let minimumNote: string | undefined;
  if (pkg.pricing === 'perChild') {
    const billed = Math.max(kids, pkg.minKids);
    lines.push({ label: `${kids} dece × ${formatDin(pkg.price)}`, amount: billed * pkg.price });
    if (pkg.minKids > 1) {
      minimumNote = `Ako dođe manje od ${pkg.minKids} dece, plaća se minimum ${pkg.minKids}.`;
    }
  } else {
    lines.push({ label: `Paket „${pkg.name}“`, amount: pkg.price });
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
  return { amount: flat.price, unit: `za ${flat.durationHours} sata`, from: false };
}

/** "oko 18.000 din za 15 dece" for result cards. */
export function estimate(provider: Provider, kids: number): number {
  const pkg = provider.packages.find((p) => p.popular) ?? provider.packages[0];
  return quote(provider, pkg.id, kids, 0).total;
}
