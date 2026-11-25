import { City, Provider, ProviderCategory } from '../models';
import { AvailabilityData, freeSlots, matchesTime, TimeOfDay } from './availability';
import {
  adultsMenu,
  includesAnimator,
  includesFood,
  itemQuote,
  ItemQuote,
  newItem,
  PlanItem,
} from './plan';
import { packageOf } from './pricing';
import { cakeAllowed, cakeFee as venueCakeFee } from './faq';
import {
  addDays,
  daysBetween,
  formatShort,
  isWeekend,
  nextWeekday,
  todayIso,
  weekdayShort,
} from '../../shared/util/dates';
import { formatDin } from '../../shared/util/format';

/** What the planning assistant understood from the parent's own words. */
export interface PartyBrief {
  date?: string;
  /** The parent named the weekday ("u subotu"), so there's nothing to double-check. */
  dayNamed: boolean;
  time: TimeOfDay;
  kids: number;
  adults: number;
  budget?: number;
  age?: number;
  districtId?: string;
  services: ProviderCategory[];
  /** Catering only for the children (the adults get coffee and cake). */
  kidsOnlyCatering?: boolean;
  /** Food from the venue's package instead of a caterer. */
  foodInPackage?: boolean;
}

export const BRIEF_SERVICES: { id: ProviderCategory; label: string }[] = [
  { id: 'venue', label: 'rođendaonica' },
  { id: 'catering', label: 'ketering' },
  { id: 'cake', label: 'torta' },
  { id: 'animator', label: 'animator' },
];

export const BRIEF_EXAMPLES = [
  'Rođendaonica, torta i animator za 15 dece, do 35.000 din, u subotu',
  'Torta i animator za 8. rođendan, do 15.000 din',
  '6. rođendan sa keteringom i tortom, 15 dece i 20 odraslih, do 30.000 din, 19.11.',
];

const WEEKDAY_WORDS: [RegExp, number][] = [
  [/ponedelj/i, 0],
  [/utor/i, 1],
  [/sred/i, 2],
  [/četvrt|cetvrt/i, 3],
  [/petak|petk/i, 4],
  [/subot/i, 5],
  [/nedelj/i, 6],
];

function amount(raw: string, unit?: string): number {
  const n = Number(raw.replace(/\./g, '').replace(',', '.'));
  return /hilj|k\b/i.test(unit ?? '') ? n * 1000 : n;
}

/** A few rules, not a language model: good enough for a demo of the idea. */
export function parseBrief(text: string, today: string, city: City): PartyBrief {
  const t = ` ${text.toLowerCase()} `;
  const kids = /(\d+)\s*(dece|deteta|dete|klinaca|drugara)/.exec(t);
  const adults = /(\d+)\s*odrasl/.exec(t);
  const budget = /do\s*([\d.,]+)\s*(din|dinara|hiljad\w*|k\b)?/.exec(t);
  const age = /(\d+)\.\s*rođendan/.exec(t) ?? /puni\s*(\d+)/.exec(t);
  const dm = /(?<![\d.])(\d{1,2})\.\s?(1[0-2]|0?[1-9])\.(?!\d)/.exec(
    t.replace(/\d+\.\s*rođendan/, '').replace(/do\s*[\d.,]+/, ''),
  );

  let date: string | undefined;
  let dayNamed = false;
  if (dm) {
    const year = Number(today.slice(0, 4));
    const iso = (y: number) =>
      `${y}-${String(Number(dm[2])).padStart(2, '0')}-${String(Number(dm[1])).padStart(2, '0')}`;
    date = iso(year) < today ? iso(year + 1) : iso(year);
  }
  for (const [re, day] of WEEKDAY_WORDS) {
    if (re.test(t)) {
      dayNamed = true;
      if (!date) date = nextWeekday(today, day, false);
    }
  }
  if (/sutra/.test(t)) {
    date = addDays(today, 1);
    dayNamed = true;
  }

  const time: TimeOfDay = /pre\s?podne|ujutru|prepodne/.test(t)
    ? 'morning'
    : /posle\s?podne|popodne|posle vrtića|posle škole/.test(t)
      ? 'afternoon'
      : /uveče|uvece/.test(t)
        ? 'evening'
        : 'any';

  const services: ProviderCategory[] = [];
  if (/rođendaonic|rodjendaonic|igraonic|prostor|sal[au]\b/.test(t)) services.push('venue');
  if (/ketering|hran|meni\b|porcij/.test(t)) services.push('catering');
  if (/tort/.test(t)) services.push('cake');
  if (/animator|klovn|mađioničar/.test(t)) services.push('animator');
  const onlyExtras = services.length > 0 && services.every((x) => x === 'cake' || x === 'animator');
  if (!services.includes('venue') && !onlyExtras) services.unshift('venue');

  const district = city.districts.find((d) => t.includes(d.name.toLowerCase()));
  return {
    date,
    dayNamed,
    time,
    kids: kids ? Number(kids[1]) : 15,
    adults: adults ? Number(adults[1]) : services.includes('catering') ? 15 : 10,
    budget: budget ? amount(budget[1], budget[2]) : undefined,
    age: age ? Number(age[1]) : undefined,
    districtId: district?.id,
    services: [...new Set(services)],
  };
}

/** "19.11. je četvrtak. Da li ste mislili na subotu, 21.11.?" */
export function weekdayQuestion(b: PartyBrief): { date: string; saturday: string } | undefined {
  if (!b.date || b.dayNamed || isWeekend(b.date)) return undefined;
  const saturday = nextWeekday(b.date, 5, false);
  return { date: b.date, saturday };
}

export interface ComboPart {
  category: ProviderCategory;
  provider: Provider;
  item: PlanItem;
  quote: ItemQuote;
  /** "čet 17:00–19:00 slobodno", "dostava na adresu" */
  line: string;
}

export interface Combination {
  label: string;
  title: string;
  parts: ComboPart[];
  total: number;
  start: string;
  end: string;
  cakeFee: number;
  reasons: string[];
}

interface Pools {
  venues: Provider[];
  catering: Provider[];
  cakes: Provider[];
  animators: Provider[];
}

function pools(providers: Provider[], b: PartyBrief, cityId: string): Pools {
  const live = providers.filter((p) => p.status === 'published' && p.cityId === cityId);
  const of = (c: ProviderCategory) =>
    live.filter((p) => p.category === c).sort((x, y) => y.rating - x.rating);
  const inDistrict = of('venue').filter((v) => !b.districtId || v.districtId === b.districtId);
  let venues = inDistrict.length ? inDistrict : of('venue');
  if (b.services.includes('cake')) {
    const cakeOk = venues.filter((v) => cakeAllowed(v));
    if (cakeOk.length) venues = cakeOk;
  }
  if (b.foodInPackage) {
    const withFood = venues.filter((v) => v.packages.some((p) => includesFood(p)));
    if (withFood.length) venues = withFood;
  }
  const withAdults = of('catering').filter((p) => adultsMenu(p));
  return {
    venues,
    catering: b.adults && !b.kidsOnlyCatering && withAdults.length ? withAdults : of('catering'),
    cakes: of('cake'),
    animators: of('animator'),
  };
}

/** The cheapest package that fits the children, or one with food when that saves catering. */
function venueItem(v: Provider, kids: number, wantFood: boolean): PlanItem {
  const fits = v.packages.filter((p) => !p.maxKids || p.maxKids >= kids);
  const list = wantFood ? fits.filter((p) => includesFood(p)) : fits;
  const pick = (list.length ? list : fits).reduce((a, x) =>
    itemQuote(v, { providerId: v.id, packageId: x.id }, kids).total <
    itemQuote(v, { providerId: v.id, packageId: a.id }, kids).total
      ? x
      : a,
  );
  return { providerId: v.id, packageId: pick.id };
}

function build(
  label: string,
  b: PartyBrief,
  date: string,
  venue: Provider | undefined,
  slot: { start: string; end: string } | undefined,
  others: Provider[],
  adultsOnlyCatering: boolean,
): Combination {
  const parts: ComboPart[] = [];
  const hasCake = others.some((p) => p.category === 'cake');
  let cakeFee = 0;
  if (venue && slot) {
    const item = venueItem(venue, b.kids, adultsOnlyCatering || !!b.foodInPackage);
    const quote = itemQuote(venue, item, b.kids, false);
    if (hasCake && cakeAllowed(venue)) cakeFee = venueCakeFee(venue);
    const pkg = packageOf(venue, item.packageId);
    parts.push({
      category: 'venue',
      provider: venue,
      item,
      quote,
      line: `${venue.area} · ${weekdayShort(date)} ${slot.start}–${slot.end} slobodno${includesFood(pkg) ? ' · hrana za decu u paketu' : ''}`,
    });
  }
  for (const p of others) {
    const item = newItem(p, b.kids);
    // Catering portions for the parents come from the brief; the venue itself never counts adults.
    if (p.category === 'catering' && adultsMenu(p) && !b.kidsOnlyCatering) {
      item.adultPortions = b.adults;
    }
    if (p.category === 'catering' && adultsOnlyCatering) item.kidsPortions = 0;
    const quote = itemQuote(p, item, b.kids);
    if (!quote.total) continue;
    parts.push({
      category: p.category,
      provider: p,
      item,
      quote,
      line:
        p.category === 'catering' && adultsOnlyCatering
          ? 'samo za odrasle'
          : p.category === 'catering' && b.kidsOnlyCatering
            ? 'samo za decu'
            : (p.service?.delivery ?? p.area),
    });
  }
  const total = parts.reduce((s, x) => s + x.quote.total, 0) + cakeFee;
  return {
    label,
    title: '',
    parts,
    total,
    start: slot?.start ?? '',
    end: slot?.end ?? '',
    cakeFee,
    reasons: [],
  };
}

/** Every combination for one date: each free venue slot with the cheapest or best services. */
function candidates(
  b: PartyBrief,
  date: string,
  providers: Provider[],
  data: AvailabilityData,
  cityId: string,
): Combination[] {
  const pool = pools(providers, b, cityId);
  const daysLeft = daysBetween(todayIso(), date);
  const inTime = pool.cakes.filter((c) => (c.service?.leadDays ?? 3) <= daysLeft);
  if (inTime.length) pool.cakes = inTime;
  const want = (c: ProviderCategory) => b.services.includes(c);
  const pick = (list: Provider[], how: 'best' | 'cheap') =>
    how === 'best'
      ? list[0]
      : [...list].sort(
          (x, y) =>
            itemQuote(x, newItem(x, b.kids), b.kids).total -
            itemQuote(y, newItem(y, b.kids), b.kids).total,
        )[0];
  const services = (how: 'best' | 'cheap') =>
    [
      want('catering') ? pick(pool.catering, how) : undefined,
      want('cake') ? pick(pool.cakes, how) : undefined,
      want('animator') ? pick(pool.animators, how) : undefined,
    ].filter((p): p is Provider => !!p);

  if (!want('venue')) {
    return [build('Najjeftinije', b, date, undefined, undefined, services('cheap'), false)];
  }
  const list: Combination[] = [];
  for (const v of pool.venues) {
    const slot = freeSlots(v, date, data).find((s) => matchesTime(s.start, b.time));
    if (!slot) continue;
    list.push(build('', b, date, v, slot, services('best'), false));
    list.push(build('', b, date, v, slot, services('cheap'), false));
    const food = v.packages.some((p) => includesFood(p));
    const adultCaterer = pool.catering.find((p) => adultsMenu(p));
    if (food && want('catering') && adultCaterer && b.adults && !b.kidsOnlyCatering) {
      const rest = services('best').filter((p) => p.category !== 'catering');
      list.push(build('', b, date, v, slot, [adultCaterer, ...rest], true));
    }
  }
  return list;
}

function score(c: Combination): number {
  return c.parts.reduce((s, x) => s + x.provider.rating, 0) / Math.max(1, c.parts.length);
}

function key(c: Combination): string {
  return c.parts
    .map((p) => p.provider.id + p.item.packageId + (p.item.kidsPortions ?? ''))
    .join('|');
}

/** Three ideas: best value, cheapest, least to organize. Empty when the budget can't be met. */
export function combinations(
  b: PartyBrief,
  providers: Provider[],
  data: AvailabilityData,
  cityId: string,
): { combos: Combination[]; cheapest?: Combination } {
  if (!b.date) return { combos: [] };
  const all = candidates(b, b.date, providers, data, cityId);
  if (!all.length) return { combos: [] };
  const cheapest = all.reduce((a, c) => (c.total < a.total ? c : a));
  const fits = all.filter((c) => !b.budget || c.total <= b.budget);
  if (!fits.length) return { combos: [], cheapest };

  const picked: Combination[] = [];
  const add = (label: string, c: Combination | undefined) => {
    if (!c || picked.some((x) => key(x) === key(c))) return;
    picked.push({ ...c, label });
  };
  add('Najbolji odnos', [...fits].sort((x, y) => score(y) - score(x) || x.total - y.total)[0]);
  add('Najjeftinije', [...fits].sort((x, y) => x.total - y.total)[0]);
  add(
    'Najmanje organizacije',
    [...fits]
      .filter(
        (c) =>
          c.parts.some((p) => p.item.kidsPortions === 0) ||
          c.parts.some(
            (p) =>
              p.category === 'venue' && includesAnimator(packageOf(p.provider, p.item.packageId)),
          ),
      )
      .sort((x, y) => score(y) - score(x))[0],
  );
  const more = ['Visoko ocenjeno', 'Još jedan izbor'];
  for (const c of [...fits].sort((x, y) => score(y) - score(x))) {
    if (picked.length >= 3) break;
    add(more.find((l) => !picked.some((x) => x.label === l)) ?? 'Još jedan izbor', c);
  }
  return {
    combos: picked.map((c, i) => ({ ...c, title: `Kombinacija ${i + 1}`, reasons: reasons(c, b) })),
    cheapest,
  };
}

function reasons(c: Combination, b: PartyBrief): string[] {
  const out: string[] = [];
  const venue = c.parts.find((p) => p.category === 'venue');
  if (venue && c.parts.length > 1) {
    out.push(`Sve su slobodne u isto vreme: ${formatShort(b.date!)} u ${c.start}.`);
  }
  if (c.label === 'Najjeftinije') out.push('Najniža ukupna cena za vaš datum.');
  const adultsOnly = c.parts.find((p) => p.item.kidsPortions === 0);
  if (adultsOnly) out.push('Deca jedu u paketu rođendaonice — ketering samo za odrasle.');
  if (venue && includesAnimator(packageOf(venue.provider, venue.item.packageId))) {
    out.push('Animator je uključen u paket.');
  }
  if (venue && c.parts.some((p) => p.category === 'cake')) {
    out.push(
      cakeAllowed(venue.provider)
        ? c.cakeFee
          ? `Serviranje vaše torte se plaća ${formatDin(c.cakeFee)} — uračunato.`
          : `${venue.provider.name} dozvoljava vašu tortu, bez naknade.`
        : `${venue.provider.name} ne dozvoljava svoju tortu — proverite pre slanja.`,
    );
  }
  if (b.budget && b.budget - c.total > 0) {
    out.push(`Ostaje vam ${formatDin(b.budget - c.total)} za dekoraciju ili rezervu.`);
  }
  const perks = venue?.provider.amenityIds.filter((a) => a === 'parking' || a === 'yard');
  if (venue && perks?.length && out.length < 4) {
    out.push(
      `${venue.provider.name} ima ${perks.map((a) => (a === 'parking' ? 'parking' : 'dvorište')).join(' i ')}.`,
    );
  }
  return out.slice(0, 4);
}

export interface BudgetIdea {
  title: string;
  total: number;
  when: string;
  note: string;
  /** What changes in the brief when the parent picks this idea. */
  patch: Partial<PartyBrief>;
}

/** When nothing fits the budget: kids-only catering, food in the package, a weekday, a morning. */
export function budgetIdeas(
  b: PartyBrief,
  providers: Provider[],
  data: AvailabilityData,
  cityId: string,
): BudgetIdea[] {
  if (!b.date || !b.budget) return [];
  const ideas: BudgetIdea[] = [];
  const tryIt = (title: string, note: string, patch: Partial<PartyBrief>) => {
    const brief = { ...b, ...patch };
    const r = combinations(brief, providers, data, cityId);
    if (!r.combos.length) return false;
    const best = r.combos.reduce((a, x) => (x.total < a.total ? x : a));
    ideas.push({
      title,
      total: best.total,
      when: `${formatShort(brief.date!)} u ${best.start}`,
      note,
      patch,
    });
    return true;
  };
  if (b.services.includes('catering') && b.adults && !b.kidsOnlyCatering) {
    tryIt(
      'Ketering samo za decu',
      `Odrasli uz kafu i tortu — ketering za ${b.kids} dečjih porcija`,
      {
        kidsOnlyCatering: true,
      },
    );
  }
  if (b.services.includes('catering')) {
    tryIt(
      'Paket sa uključenom hranom',
      'Bez posebnog keteringa — hrana za decu je u paketu rođendaonice',
      {
        services: b.services.filter((x) => x !== 'catering'),
        foodInPackage: true,
      },
    );
  }
  if (isWeekend(b.date)) {
    for (let i = -3; i <= 4; i++) {
      const d = addDays(b.date, i);
      if (isWeekend(d) || i === 0 || d <= addDays(b.date, -7)) continue;
      if (tryIt('Radnim danom', 'Iste usluge, rođendaonice su jeftinije radnim danom', { date: d }))
        break;
    }
  }
  if (b.time !== 'morning') {
    tryIt('Pre podne, isti dan', 'Jutarnji termini su najmanje traženi', { time: 'morning' });
  }
  return ideas.slice(0, 3);
}
