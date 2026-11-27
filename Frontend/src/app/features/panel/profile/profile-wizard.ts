import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore, newId } from '../../../demo/demo-store';
import { withPhoto } from '../../../demo/seed/photos';
import { GOOGLE_PLACES } from '../../../demo/seed/providers';
import { SessionService } from '../../../core/session';
import { OwnerApi } from '../../../core/api/owner-api';
import { PackageOption, Provider } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { Counter } from '../../../shared/ui/form/counter';
import { Field } from '../../../shared/ui/form/field';
import { Input } from '../../../shared/ui/form/input';
import { Select, SelectOption } from '../../../shared/ui/form/select';
import { Progress } from '../../../shared/ui/feedback/progress';
import { Banner } from '../../../shared/ui/feedback/banner';
import { Photo, PhotoData, PhotoTone } from '../../../shared/ui/media/photo';
import { VenueMap, MapMarker } from '../../../shared/ui/media/venue-map';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDin, pluralSr } from '../../../shared/util/format';
import {
  addDays,
  formatUntil,
  formatWeekdayDayMonth,
  nextWeekday,
  todayIso,
} from '../../../shared/util/dates';

export const WIZARD_STEPS = [
  { id: 1, label: 'Osnovno' },
  { id: 2, label: 'Slike' },
  { id: 3, label: 'Kapacitet i pogodnosti' },
  { id: 4, label: 'Paketi' },
  { id: 5, label: 'Česta pitanja' },
  { id: 6, label: 'Kapara i otkazivanje' },
  { id: 7, label: 'Termini' },
  { id: 8, label: 'Pregled i slanje' },
];

const INCLUDES = [
  'Animator',
  'Sok i voda',
  'Grickalice',
  'Pica',
  'Pozivnice',
  'Dekoracija',
  'Pokloni za decu',
  'Face painting',
];
const DURATIONS = [1.5, 2, 2.5, 3];
const TONES: PhotoTone[] = ['primary', 'accent', 'paid', 'sunken', 'lavender', 'info'];

type FaqChoiceId = 'cake' | 'drinks' | 'party' | 'card' | 'animator';

interface FaqChoice {
  id: FaqChoiceId;
  question: string;
  options: { value: string | boolean; label: string }[];
}

const YES_FEE_NO = [
  { value: 'yes', label: 'Da' },
  { value: 'fee', label: 'Uz naknadu' },
  { value: 'no', label: 'Ne' },
];

const FAQ_CHOICES: FaqChoice[] = [
  { id: 'cake', question: 'Mogu li roditelji doneti svoju tortu?', options: YES_FEE_NO },
  { id: 'drinks', question: 'Mogu li doneti svoje piće i hranu?', options: YES_FEE_NO },
  {
    id: 'party',
    question: 'Da li je proslava zatvorena?',
    options: [
      { value: 'private', label: 'Da, samo jedna u terminu' },
      { value: 'shared', label: 'Ne, može više u isto vreme' },
    ],
  },
  {
    id: 'card',
    question: 'Primate li plaćanje karticom?',
    options: [
      { value: true, label: 'Da' },
      { value: false, label: 'Ne' },
    ],
  },
  {
    id: 'animator',
    question: 'Mogu li dovesti svog animatora ili maskotu?',
    options: [
      { value: 'yes', label: 'Da' },
      { value: 'fee', label: 'Uz doplatu' },
      { value: 'no', label: 'Ne' },
    ],
  },
];

const FAQ_TEXTS: { id: 'allergies' | 'overCapacity'; question: string; placeholder: string }[] = [
  {
    id: 'allergies',
    question: 'Šta ako dete ima alergiju?',
    placeholder: 'npr. Javite pri rezervaciji, pa prilagodimo grickalice i sokove.',
  },
  {
    id: 'overCapacity',
    question: 'Šta ako dođe više dece nego što je najavljeno?',
    placeholder: 'npr. Svako dete preko broja u paketu doplaćuje se 700 din.',
  },
];

const ADDRESS_HINTS = [
  'Bulevar cara Lazara 50',
  'Bulevar cara Lazara 5',
  'Bulevar cara Lazara 56',
  'Bulevar despota Stefana 7',
  'Fruškogorska 12',
  'Narodnog fronta 71',
];

/** /panel/profil/korak/:step — eight short steps; everything saves itself. */
@Component({
  selector: 'app-profile-wizard',
  imports: [
    RouterLink,
    Icon,
    Chip,
    Counter,
    Field,
    Input,
    Select,
    Progress,
    Banner,
    Photo,
    VenueMap,
  ],
  templateUrl: './profile-wizard.html',
})
export class ProfileWizard {
  readonly step = input('1');

  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(OwnerApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly steps = WIZARD_STEPS;
  protected readonly includes = INCLUDES;
  protected readonly durations = DURATIONS;
  protected readonly faqChoices = FAQ_CHOICES;
  protected readonly faqTexts = FAQ_TEXTS;

  protected readonly p = this.session.activeProvider;

  constructor() {
    // A new venue left before its first save is not created.
    inject(DestroyRef).onDestroy(() => {
      const p = this.p();
      if (p.unsaved) this.api.discardUnsaved(p.id);
    });
  }
  protected readonly n = computed(() => Math.min(Math.max(Number(this.step()) || 1, 1), 8));
  protected readonly published = computed(() => this.p().status === 'published');

  protected readonly cities = computed<SelectOption[]>(() =>
    this.store.cities().map((c) => ({ value: c.id, label: c.name })),
  );
  protected readonly city = computed(() =>
    this.store.cities().find((c) => c.id === this.p().cityId),
  );
  protected readonly districts = computed<SelectOption[]>(
    () => this.city()?.districts.map((d) => ({ value: d.id, label: d.name })) ?? [],
  );
  /** Ones the admin switched off stay only on profiles that already have them. */
  protected readonly amenities = computed(() =>
    this.store.amenities().filter((a) => !a.off || this.p().amenityIds.includes(a.id)),
  );

  protected readonly addressOpen = signal(false);
  protected readonly pinConfirmed = signal(false);
  protected readonly addressHints = computed(() => {
    const q = this.p().address.toLowerCase();
    return ADDRESS_HINTS.filter((a) => !q || a.toLowerCase().includes(q.slice(0, 6))).slice(0, 4);
  });
  protected readonly marker = computed<MapMarker[]>(() => [
    {
      id: 'me',
      lat: this.p().lat,
      lng: this.p().lng,
      label: this.p().name || 'Vaš prostor',
      state: 'free',
    },
  ]);

  protected readonly openPackage = signal<string | undefined>(undefined);
  protected readonly uploading = signal<number | undefined>(undefined);
  protected readonly photoMenu = signal<number | undefined>(undefined);
  protected readonly customInclude = signal('');

  // Deposit preview
  private readonly sampleDate = nextWeekday(addDays(todayIso(), 9), 5);
  protected readonly sample = computed(() => {
    const d = this.p().deposit;
    return {
      date: formatWeekdayDayMonth(this.sampleDate),
      kids: formatUntil(addDays(this.sampleDate, -d.changeKidsDays)),
    };
  });
  protected readonly typicalTotal = computed(() => {
    const pk = this.p().packages.find((x) => x.popular) ?? this.p().packages[0];
    return pk ? (pk.pricing === 'perChild' ? pk.price * 15 : pk.price) : 0;
  });

  protected readonly missing = computed(() => {
    const p = this.p();
    const list: { step: number; title: string; note: string }[] = [];
    if (!p.name || !p.address)
      list.push({
        step: 1,
        title: 'Naziv i adresa',
        note: 'Osnovno — roditelji moraju da znaju gde ste',
      });
    if (p.tagline.length < 20)
      list.push({ step: 1, title: 'Kratak opis', note: 'Osnovno — 2–3 rečenice o prostoru' });
    if (p.photos.length < 3)
      list.push({ step: 2, title: 'Slike', note: `Imate ${p.photos.length} — dodajte bar 3` });
    if (!p.packages.length || p.packages.some((x) => !x.price))
      list.push({ step: 4, title: 'Paketi', note: 'Bar jedan paket sa cenom' });
    if (p.depositMode === undefined && !p.deposit.amount)
      list.push({
        step: 6,
        title: 'Kapara i otkazivanje',
        note: 'Preskočeno — izaberite bar „Bez kapare“',
      });
    return list;
  });
  protected readonly scheduleSet = computed(() => this.p().schedule.some((d) => d.length));
  protected readonly weeklySlots = computed(() =>
    this.p().schedule.reduce((n, d) => n + d.length, 0),
  );

  protected din = formatDin;
  protected plural = pluralSr;

  // ── Helpers ──────────────────────────────────────────────────────────
  protected save(recipe: (p: Provider) => void) {
    this.api.updateProvider(this.p().id, recipe);
  }

  protected text(field: 'name' | 'address' | 'phone' | 'tagline', event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.save((p) => (p[field] = value));
  }

  protected readonly googleQuery = signal('');
  protected readonly googleResult = signal<
    { name: string; address: string; rating: number; count: number; url: string } | undefined
  >(undefined);

  /** Demo: the Google Places search always finds the owner's own place. */
  protected searchGoogle() {
    const p = this.p();
    const known = GOOGLE_PLACES[p.id] ?? {
      rating: 4.7,
      count: 86,
      url: 'https://maps.google.com/',
    };
    this.googleResult.set({
      ...known,
      name: this.googleQuery().trim() || p.name,
      address: [p.address, this.city()?.name].filter(Boolean).join(', '),
    });
  }

  protected linkGoogle() {
    const r = this.googleResult();
    if (!r) return;
    this.save((p) => (p.google = { rating: r.rating, count: r.count, url: r.url }));
    this.googleResult.set(undefined);
    this.toast.show('Google profil je povezan.');
  }

  protected unlinkGoogle() {
    this.save((p) => (p.google = undefined));
  }

  protected readonly tourError = signal<string | null>(null);

  protected setTour(event: Event) {
    const value = (event.target as HTMLInputElement).value.trim();
    if (value && !/^https:\/\/\S+$/.test(value)) {
      this.tourError.set('Link treba da počinje sa https://');
      return;
    }
    this.tourError.set(null);
    this.save((p) => (p.tourUrl = value || undefined));
  }

  protected setCity(id: string | undefined) {
    if (!id) return;
    const c = this.store.cities().find((x) => x.id === id)!;
    this.save((p) => {
      p.cityId = id;
      p.districtId = c.districts[0]?.id ?? '';
      p.area = c.districts[0]?.name ?? c.name;
      p.lat = c.lat;
      p.lng = c.lng;
    });
  }

  protected setDistrict(id: string | undefined) {
    const d = this.city()?.districts.find((x) => x.id === id);
    if (!d) return;
    this.save((p) => {
      p.districtId = d.id;
      p.area = d.name;
    });
  }

  protected pickAddress(a: string) {
    this.save((p) => {
      p.address = a;
      if (!p.districtId && this.city()?.districts.some((d) => d.id === 'liman')) {
        p.districtId = 'liman';
        p.area = 'Liman';
      }
      const c = this.city();
      const liman = c?.id === 'novi-sad';
      p.lat = (liman ? 45.2447 : (c?.lat ?? 45.2447)) + Math.random() * 0.004;
      p.lng = (liman ? 19.8462 : (c?.lng ?? 19.8462)) + Math.random() * 0.004;
    });
    this.addressOpen.set(false);
    this.pinConfirmed.set(false);
  }

  // Photos
  protected addPhotos(event: Event) {
    const files = Array.from((event.target as HTMLInputElement).files ?? []);
    if (!files.length) return;
    this.uploading.set(0);
    const timer = setInterval(() => {
      this.uploading.update((v) => Math.min((v ?? 0) + 18, 100));
      if ((this.uploading() ?? 0) >= 100) {
        clearInterval(timer);
        this.save((p) => {
          files.forEach((f, i) =>
            p.photos.push({
              label: f.name.replace(/\.[^.]+$/, ''),
              tone: TONES[(p.photos.length + i) % TONES.length],
              url: URL.createObjectURL(f),
            }),
          );
        });
        this.uploading.set(undefined);
        this.toast.show(
          pluralSr(files.length, {
            one: 'slika je dodata',
            few: 'slike su dodate',
            other: 'slika je dodato',
          }),
        );
      }
    }, 120);
  }

  protected addSample() {
    const labels = [
      'Glavna sala',
      'Lavirint',
      'Kafić za roditelje',
      'Torta i sto',
      'Ulaz',
      'Trampolina',
    ];
    this.save((p) =>
      p.photos.push(
        withPhoto(
          {
            label: labels[p.photos.length % labels.length],
            tone: TONES[p.photos.length % TONES.length],
          },
          Math.floor(p.photos.length / labels.length),
        ),
      ),
    );
  }

  protected movePhoto(i: number, dir: -1 | 1) {
    this.save((p) => {
      const j = i + dir;
      if (j < 0 || j >= p.photos.length) return;
      [p.photos[i], p.photos[j]] = [p.photos[j], p.photos[i]];
    });
  }

  protected makeCover(i: number) {
    this.save((p) => p.photos.unshift(...p.photos.splice(i, 1)));
    this.photoMenu.set(undefined);
  }

  protected renamePhoto(i: number, photo: PhotoData) {
    const label = prompt('Opis slike', photo.label);
    if (label) this.save((p) => (p.photos[i].label = label));
    this.photoMenu.set(undefined);
  }

  protected removePhoto(i: number) {
    const before = structuredClone(this.p().photos);
    this.save((p) => p.photos.splice(i, 1));
    this.photoMenu.set(undefined);
    this.toast.show('Slika je obrisana.', { undo: () => this.save((p) => (p.photos = before)) });
  }

  // Capacity
  protected setNum(field: 'kidsCapacity' | 'adultsCapacity' | 'minAge' | 'maxAge', value: number) {
    this.save((p) => (p[field] = value));
  }

  protected toggleAmenity(id: string) {
    this.save(
      (p) =>
        (p.amenityIds = p.amenityIds.includes(id)
          ? p.amenityIds.filter((a) => a !== id)
          : [...p.amenityIds, id]),
    );
  }

  // Packages
  protected editPackage(id: string, recipe: (pk: PackageOption) => void) {
    this.save((p) => {
      const pk = p.packages.find((x) => x.id === id);
      if (pk) recipe(pk);
    });
  }

  protected pkName(pk: PackageOption, event: Event) {
    const v = (event.target as HTMLInputElement).value;
    this.editPackage(pk.id, (x) => (x.name = v));
  }

  protected pkPricing(pk: PackageOption, pricing: 'perChild' | 'flat') {
    this.editPackage(pk.id, (x) => (x.pricing = pricing));
  }

  protected pkPrice(pk: PackageOption, price: number) {
    this.editPackage(pk.id, (x) => (x.price = price));
  }

  protected pkWeekendPrice(pk: PackageOption, price: number) {
    this.editPackage(
      pk.id,
      (x) => (x.weekendPrice = price && price !== x.price ? price : undefined),
    );
  }

  protected pkRule(pk: PackageOption, field: 'includedKids' | 'extraKidPrice', value: number) {
    this.editPackage(pk.id, (x) => (x[field] = value || undefined));
  }

  protected pkDiscount(pk: PackageOption, field: 'fromKids' | 'percent', value: number) {
    this.editPackage(pk.id, (x) => {
      const next = { fromKids: 0, percent: 0, ...x.groupDiscount, [field]: value };
      x.groupDiscount = next.fromKids && next.percent ? next : undefined;
    });
  }

  protected pkActivities(pk: PackageOption, event: Event) {
    const list = (event.target as HTMLInputElement).value
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    this.editPackage(pk.id, (x) => (x.activities = list.length ? list : undefined));
  }

  protected pkAddVariant(pk: PackageOption) {
    this.editPackage(pk.id, (x) =>
      (x.variants ??= []).push({ id: newId('var'), name: 'Nova varijanta', surcharge: 2000 }),
    );
  }

  protected pkVariant(pk: PackageOption, id: string, field: 'name' | 'surcharge', event: Event) {
    const raw = (event.target as HTMLInputElement).value;
    this.editPackage(pk.id, (x) => {
      const v = x.variants?.find((y) => y.id === id);
      if (!v) return;
      if (field === 'name') v.name = raw.trim() || v.name;
      else
        v.surcharge = (raw.trim().startsWith('-') ? -1 : 1) * (Number(raw.replace(/\D/g, '')) || 0);
    });
  }

  protected pkRemoveVariant(pk: PackageOption, id: string) {
    this.editPackage(pk.id, (x) => {
      x.variants = x.variants?.filter((v) => v.id !== id);
      if (!x.variants?.length) x.variants = undefined;
    });
  }

  protected pkMin(pk: PackageOption, min: number) {
    this.editPackage(pk.id, (x) => (x.minKids = min));
  }

  protected pkDuration(pk: PackageOption, hours: number) {
    this.editPackage(pk.id, (x) => (x.durationHours = hours));
  }

  protected toggleInclude(pk: PackageOption, item: string) {
    this.editPackage(
      pk.id,
      (x) =>
        (x.includes = x.includes.includes(item)
          ? x.includes.filter((i) => i !== item)
          : [...x.includes, item]),
    );
  }

  protected addCustomInclude(pk: PackageOption) {
    const v = this.customInclude().trim();
    if (!v) return;
    this.editPackage(pk.id, (x) => x.includes.push(v));
    this.customInclude.set('');
  }

  protected addPackage(copyOf?: PackageOption) {
    const id = newId('pk');
    this.save((p) =>
      p.packages.push(
        copyOf
          ? { ...structuredClone(copyOf), id, name: copyOf.name + ' (kopija)', popular: false }
          : {
              id,
              name: `Paket ${p.packages.length + 1}`,
              pricing: 'perChild',
              price: 1300,
              minKids: 10,
              durationHours: 2,
              includes: ['Animator', 'Sok i voda'],
            },
      ),
    );
    this.openPackage.set(id);
  }

  protected removePackage(id: string) {
    this.save((p) => (p.packages = p.packages.filter((x) => x.id !== id)));
  }

  protected packageLine(pk: PackageOption) {
    const weekend = pk.weekendPrice ? ` (vikendom ${formatDin(pk.weekendPrice)})` : '';
    const price =
      pk.pricing === 'perChild'
        ? `${formatDin(pk.price)} po detetu${weekend}`
        : `${formatDin(pk.price)} za ceo paket${weekend}`;
    const min =
      pk.pricing === 'perChild'
        ? ` · najmanje ${pk.minKids} dece`
        : pk.includedKids
          ? ` · ${pk.includedKids} dece u ceni`
          : '';
    return `${price} · ${String(pk.durationHours).replace('.', ',')} h${min}`;
  }

  protected example(pk: PackageOption) {
    return pk.pricing === 'perChild'
      ? `npr. 15 dece = ${formatDin(Math.max(15, pk.minKids) * pk.price)}`
      : `do ${pk.maxKids ?? this.p().kidsCapacity} dece`;
  }

  protected addExtra() {
    this.save((p) => p.extras.push({ id: newId('ex'), name: 'Novi dodatak', price: 2000 }));
  }

  protected editExtra(id: string, field: 'name' | 'price', event: Event) {
    const v = (event.target as HTMLInputElement).value;
    this.save((p) => {
      const e = p.extras.find((x) => x.id === id);
      if (!e) return;
      if (field === 'price') e.price = Number(v.replace(/\D/g, '')) || 0;
      else e.name = v;
    });
  }

  protected removeExtra(id: string) {
    this.save((p) => (p.extras = p.extras.filter((x) => x.id !== id)));
  }

  protected numberFrom(event: Event): number {
    return Number((event.target as HTMLInputElement).value.replace(/\D/g, '')) || 0;
  }

  // FAQ
  protected setFaq(id: FaqChoiceId, value: string | boolean) {
    this.save((p) => Object.assign(p.faq, { [id]: value }));
  }

  protected setFaqFee(id: FaqChoiceId, event: Event) {
    const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '');
    this.save((p) => {
      if (id === 'cake') p.outsideCakeFee = Number(raw) || 0;
      else p.faq.drinksFee = raw ? Number(raw) : undefined;
    });
  }

  protected setFaqText(id: 'allergies' | 'overCapacity', event: Event) {
    const value = (event.target as HTMLTextAreaElement).value.trim();
    this.save((p) => (p.faq[id] = value || undefined));
  }

  protected addFaqExtra() {
    this.save((p) => (p.faq.extra ??= []).push({ q: '', a: '' }));
  }

  protected setFaqExtra(i: number, field: 'q' | 'a', event: Event) {
    const value = (event.target as HTMLInputElement).value.trim();
    this.save((p) => {
      const x = p.faq.extra?.[i];
      if (x) x[field] = value;
    });
  }

  protected removeFaqExtra(i: number) {
    this.save((p) => p.faq.extra?.splice(i, 1));
  }

  // Deposit
  protected depositMode = computed(
    () => this.p().depositMode ?? (this.p().deposit.amount ? 'fixed' : undefined),
  );

  protected setDepositMode(mode: 'none' | 'fixed' | 'percent') {
    this.save((p) => {
      p.depositMode = mode;
      if (mode === 'none') p.deposit.amount = 0;
      if (mode === 'fixed' && !p.deposit.amount) p.deposit.amount = 5000;
      if (mode === 'percent') {
        p.depositPercent ??= 30;
        p.deposit.amount = Math.round((this.typicalTotal() * p.depositPercent) / 100 / 50) * 50;
      }
    });
  }

  protected setDepositNumber(field: 'amount' | 'dueDays' | 'changeKidsDays', value: number) {
    this.save((p) => (p.deposit[field] = value));
  }

  protected setPercent(event: Event) {
    const pct = Math.min(this.numberFrom(event), 100);
    this.save((p) => {
      p.depositPercent = pct;
      p.deposit.amount = Math.round((this.typicalTotal() * pct) / 100 / 50) * 50;
    });
  }

  // Navigation
  protected saveAndNext() {
    if (this.p().unsaved) this.api.keepDraft(this.p().id);
    this.go(this.n() + 1);
  }

  /** Leaving the wizard drops the unsaved venue. */
  protected cancelNew() {
    this.router.navigate(['/panel']);
    this.toast.show('Novi prostor nije napravljen.');
  }

  protected go(n: number) {
    this.router.navigate(['/panel/profil/korak', n]);
    window.scrollTo({ top: 0 });
  }

  protected doneEditing() {
    this.toast.show('Izmene su sačuvane.');
    this.router.navigate(['/panel/profil']);
  }

  protected submit() {
    if (this.missing().length) return;
    this.api.submitForReview(this.p().id);
    this.router.navigate(['/panel/profil']);
  }
}
