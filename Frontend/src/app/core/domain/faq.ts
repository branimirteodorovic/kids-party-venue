import { FaqAnswer, Provider } from '../models';
import { formatDin } from '../../shared/util/format';

/** FAQ answers parents can filter by, next to the amenities. */
export const FAQ_FILTERS = [
  { id: 'own-cake', label: 'Sopstvena torta' },
  { id: 'own-drinks', label: 'Sopstveno piće i hrana' },
];

const allowed = (a?: FaqAnswer) => a === 'yes' || a === 'fee';

export function cakeAllowed(p: Provider): boolean {
  return allowed(p.faq.cake);
}

/** What the venue charges for serving a cake the parents bring. */
export function cakeFee(p: Provider): number {
  return p.faq.cake === 'fee' ? (p.outsideCakeFee ?? 500) : 0;
}

/** An amenity, or one of the FAQ answers in FAQ_FILTERS. */
export function hasFeature(p: Provider, id: string): boolean {
  if (id === 'own-cake') return cakeAllowed(p);
  if (id === 'own-drinks') return allowed(p.faq.drinks);
  return p.amenityIds.includes(id);
}

export interface FaqItem {
  icon: string;
  q: string;
  a: string;
}

function choice(a: FaqAnswer, fee: string, no: string): string {
  if (a === 'yes') return 'Da, bez naknade.';
  if (a === 'fee') return `Da, uz ${fee}.`;
  return no;
}

/** "Pre nego što rezervišete": the answered questions, in the order parents ask them. */
export function faqItems(p: Provider): FaqItem[] {
  const f = p.faq;
  const out: FaqItem[] = [];
  if (f.cake) {
    out.push({
      icon: 'cake',
      q: 'Možemo li doneti svoju tortu?',
      a: choice(f.cake, `naknadu za serviranje od ${formatDin(cakeFee(p))}`, 'Ne.'),
    });
  }
  if (f.drinks) {
    out.push({
      icon: 'utensils',
      q: 'Možemo li doneti svoje piće i hranu?',
      a: choice(
        f.drinks,
        f.drinksFee ? `naknadu od ${formatDin(f.drinksFee)}` : 'naknadu po dogovoru',
        'Ne, piće i hranu poručujete na licu mesta.',
      ),
    });
  }
  if (f.party) {
    out.push({
      icon: 'lock',
      q: 'Da li je proslava zatvorena?',
      a:
        f.party === 'private'
          ? 'Da, u vašem terminu je samo vaša proslava.'
          : 'Ne, u isto vreme može biti još jedna proslava.',
    });
  }
  if (f.allergies)
    out.push({ icon: 'triangle-alert', q: 'Šta ako dete ima alergiju?', a: f.allergies });
  if (p.amenityIds.includes('no-smoking') || p.amenityIds.includes('smoking-zone')) {
    out.push({
      icon: 'ban',
      q: 'Da li se puši?',
      a: p.amenityIds.includes('smoking-zone')
        ? 'Samo u odvojenoj pušačkoj zoni.'
        : 'Ne, prostor je nepušački.',
    });
  }
  if (p.parking || p.amenityIds.includes('parking')) {
    out.push({
      icon: 'square-parking',
      q: 'Ima li parkinga?',
      a: p.parking ? p.parking.replace(/\.?$/, '.') : 'Da.',
    });
  }
  if (f.card !== undefined) {
    out.push({
      icon: 'credit-card',
      q: 'Može li plaćanje karticom?',
      a: f.card ? 'Da.' : 'Ne, gotovinom ili uplatom na račun.',
    });
  }
  if (f.overCapacity) {
    out.push({
      icon: 'users',
      q: 'Šta ako dođe više dece nego što smo najavili?',
      a: f.overCapacity,
    });
  }
  if (f.animator) {
    out.push({
      icon: 'drama',
      q: 'Možemo li dovesti svog animatora ili maskotu?',
      a: choice(f.animator, 'doplatu po dogovoru', 'Ne, animaciju vode njihovi animatori.'),
    });
  }
  for (const x of f.extra ?? []) {
    if (x.q.trim() && x.a.trim()) out.push({ icon: 'circle-question-mark', q: x.q, a: x.a });
  }
  return out;
}

/** How many of the owner's own FAQ fields are filled in, for the panel's checklist. */
export function faqAnswered(p: Provider): number {
  const f = p.faq;
  return (
    [f.cake, f.drinks, f.party, f.allergies, f.card, f.overCapacity, f.animator].filter(
      (x) => x !== undefined && x !== '',
    ).length + (f.extra?.length ?? 0)
  );
}
