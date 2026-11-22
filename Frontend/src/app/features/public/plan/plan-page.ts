import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { PlanApi } from '../../../core/api/plan-api';
import { SearchState } from '../search/search-state';
import { Provider, ProviderCategory } from '../../../core/models';
import {
  adultsMenu,
  daysUntil,
  depositLine,
  includesAnimator,
  includesFood,
  itemQuote,
  ItemQuote,
  newItem,
  PLAN_SECTIONS,
  PLAN_TIMES,
  PlanItem,
  recommendedKg,
  slices,
} from '../../../core/domain/plan';
import { packageOf } from '../../../core/domain/pricing';
import { cakeAllowed, cakeFee } from '../../../core/domain/faq';
import { slotsFor } from '../../../core/domain/availability';
import { Icon } from '../../../shared/ui/icon/icon';
import { Photo } from '../../../shared/ui/media/photo';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Counter } from '../../../shared/ui/form/counter';
import { Select, SelectOption } from '../../../shared/ui/form/select';
import { Chip } from '../../../shared/ui/chip/chip';
import { PhoneInput, isValidPhone } from '../../../shared/ui/form/phone-input';
import { OtpInput, OtpState } from '../../../shared/ui/form/otp-input';
import { Illustration } from '../../../shared/ui/feedback/illustration';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import {
  addDays,
  formatDayLong,
  formatShort,
  formatUntil,
  todayIso,
} from '../../../shared/util/dates';

export interface PlanNote {
  tone: 'info' | 'warning';
  text: string;
}

export interface ItemView {
  item: PlanItem;
  provider: Provider;
  quote: ItemQuote;
  line: string;
  notes: PlanNote[];
  /** A cake shop that can still make it in time. */
  swap?: Provider;
  slotFree?: boolean;
}

interface SectionView {
  category: ProviderCategory;
  label: string;
  max: number;
  items: ItemView[];
}

const MAIN: ProviderCategory[] = ['venue', 'catering', 'cake', 'animator'];

/** /plan — one date and guest count for the venue, catering, cake and animator; send all at once. */
@Component({
  selector: 'app-plan-page',
  imports: [
    RouterLink,
    Icon,
    Photo,
    Sheet,
    Counter,
    Select,
    Chip,
    PhoneInput,
    OtpInput,
    Illustration,
  ],
  templateUrl: './plan-page.html',
})
export class PlanPage {
  protected readonly api = inject(PlanApi);
  private readonly store = inject(DemoStore);
  private readonly search = inject(SearchState);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly plan = this.api.draft;
  protected readonly today = todayIso();
  protected readonly daysLeft = computed(() => daysUntil(this.plan()?.date, this.today));
  protected readonly dismissed = signal<string[]>([]);

  private readonly hasCake = computed(() => this.itemsOf('cake').length > 0);

  protected readonly sections = computed<SectionView[]>(() => {
    const plan = this.plan();
    if (!plan) return [];
    return PLAN_SECTIONS.filter(
      (s) => MAIN.includes(s.category) || this.itemsOf(s.category).length,
    ).map((s) => ({ ...s, items: this.itemsOf(s.category).map((i) => this.view(i)) }));
  });

  protected readonly warnings = computed(() =>
    this.sections()
      .flatMap((s) => s.items)
      .flatMap((v) =>
        v.notes
          .filter((n) => n.tone === 'warning' && !this.dismissed().includes(v.provider.id))
          .map((n) => ({ id: v.provider.id, title: v.provider.name, text: n.text })),
      ),
  );

  protected readonly extrasToAdd = computed(() => {
    const have = new Set(this.plan()?.items.map((i) => this.provider(i.providerId).category));
    return (['decor', 'photo'] as ProviderCategory[])
      .filter((c) => !have.has(c))
      .map((c) => ({
        category: c,
        label: c === 'decor' ? 'Dekoracija' : 'Fotograf',
        note: c === 'decor' ? 'baloni i sto' : '1–2 sata slikanja',
        count: this.candidates(c).length,
      }))
      .filter((x) => x.count);
  });

  protected readonly totals = computed(() => {
    const views = this.sections().flatMap((s) => s.items);
    const venues = views.filter((v) => v.provider.category === 'venue');
    const others = views.filter((v) => v.provider.category !== 'venue');
    const rest = others.reduce((sum, v) => sum + v.quote.total, 0);
    const venueTotals = venues.map((v) => v.quote.total);
    const min = venueTotals.length ? Math.min(...venueTotals) : 0;
    const max = venueTotals.length ? Math.max(...venueTotals) : 0;
    return { min: min + rest, max: max + rest, venueMin: min, venueMax: max, venues, others };
  });

  protected readonly deposits = computed(() =>
    this.sections()
      .flatMap((s) => s.items)
      .map((v) => ({
        name: v.provider.name,
        ...depositLine(v.provider, v.quote.total, this.plan()?.date, this.today),
      })),
  );

  // ── Basics sheet ─────────────────────────────────────────────────────
  protected readonly basicsOpen = signal(false);
  protected readonly bDate = signal('');
  protected readonly bTime = signal('15:00');
  protected readonly bKids = signal(15);
  protected readonly bAdults = signal(10);
  protected readonly bName = signal('');
  protected readonly bAge = signal(6);
  protected readonly dateChoices = computed(() => {
    const d = this.bDate() || this.today;
    const start = d <= addDays(this.today, 1) ? addDays(this.today, 1) : addDays(d, -1);
    return [0, 1, 2].map((i) => addDays(start, i));
  });
  /** The plan's venues have their own slot times; offer those, with how many are free. */
  protected readonly timeChoices = computed(() => {
    const date = this.bDate();
    const venues = this.itemsOf('venue').map((i) => this.provider(i.providerId));
    if (!date || !venues.length) return PLAN_TIMES.map((t) => ({ ...t, free: undefined }));
    const data = this.store.availability();
    const byStart = new Map<string, { start: string; end: string; free: number }>();
    for (const v of venues) {
      for (const s of slotsFor(v, date, data)) {
        const entry = byStart.get(s.start) ?? { start: s.start, end: s.end, free: 0 };
        if (s.status === 'free') entry.free++;
        byStart.set(s.start, entry);
      }
    }
    const list = [...byStart.values()].sort((a, b) => a.start.localeCompare(b.start));
    return list.length ? list : PLAN_TIMES.map((t) => ({ ...t, free: 0 }));
  });

  // ── Provider picker ──────────────────────────────────────────────────
  protected readonly pickCategory = signal<ProviderCategory | undefined>(undefined);
  protected readonly pickOpen = computed(() => !!this.pickCategory());
  protected readonly pickList = computed(() => {
    const c = this.pickCategory();
    const plan = this.plan();
    if (!c || !plan) return [];
    return this.candidates(c).map((p) => ({
      provider: p,
      quote: itemQuote(p, newItem(p, plan.kids, plan.adults), plan.kids, plan.adults),
      inPlan: plan.items.some((i) => i.providerId === p.id),
    }));
  });
  protected readonly pickTitle = computed(
    () => PLAN_SECTIONS.find((s) => s.category === this.pickCategory())?.label ?? '',
  );

  // ── Send sheet ───────────────────────────────────────────────────────
  protected readonly sendOpen = signal(false);
  protected readonly parentName = signal('');
  protected readonly phone = signal('');
  protected readonly code = signal('');
  protected readonly codeSent = signal(false);
  protected readonly codeState = signal<OtpState>('idle');
  protected readonly sending = signal(false);
  protected readonly sendError = signal<string | undefined>(undefined);
  protected readonly phoneVerified = computed(() => {
    const verified = this.store.session().parentPhone?.replace(/\D/g, '');
    return !!verified && verified === this.phone().replace(/\D/g, '');
  });

  protected din = formatDin;
  protected range = formatTimeRange;
  protected long = formatDayLong;
  protected short = formatShort;
  protected kgText(kg: number) {
    return `${String(kg).replace('.', ',')} kg · oko ${slices(kg)} parčadi`;
  }

  protected provider(id: string): Provider {
    return this.api.provider(id);
  }

  protected packageOptions(p: Provider): SelectOption[] {
    return p.packages.map((x) => ({ value: x.id, label: x.name }));
  }

  protected adultMenu = adultsMenu;
  protected recommendedKg = recommendedKg;

  // ── Actions ──────────────────────────────────────────────────────────
  protected openBasics() {
    const p = this.plan();
    if (!p) return;
    this.bDate.set(p.date ?? '');
    this.bTime.set(p.start ?? '15:00');
    this.bKids.set(p.kids);
    this.bAdults.set(p.adults);
    this.bName.set(p.childName);
    this.bAge.set(p.childAge ?? 6);
    this.basicsOpen.set(true);
  }

  protected saveBasics() {
    const t = this.timeChoices().find((x) => x.start === this.bTime()) ?? this.timeChoices()[0];
    this.api.updateBasics({
      date: this.bDate(),
      start: t.start,
      end: t.end,
      kids: this.bKids(),
      adults: this.bAdults(),
      childName: this.bName().trim(),
      childAge: this.bAge(),
    });
    this.search.update({ date: this.bDate(), kids: this.bKids(), adults: this.bAdults() });
    this.basicsOpen.set(false);
    this.toast.show('Sačuvano za sve u planu.');
  }

  protected pickDate(event: Event) {
    const v = (event.target as HTMLInputElement).value;
    if (v) this.bDate.set(v);
  }

  protected openPicker(c: ProviderCategory) {
    this.pickCategory.set(c);
  }

  protected closePicker(open: boolean) {
    if (!open) this.pickCategory.set(undefined);
  }

  protected addFromPicker(p: Provider) {
    const plan = this.plan();
    if (!plan) return;
    const before = structuredClone(plan.items);
    const r = this.api.add(p.id, { date: plan.date, kids: plan.kids, adults: plan.adults });
    if (r.full) {
      this.toast.show('U planu su već 3 rođendaonice.', { tone: 'warning' });
      return;
    }
    this.pickCategory.set(undefined);
    this.toast.show(`${p.name} je u planu.`, { undo: () => this.api.restoreItems(before) });
  }

  protected addExtra(c: ProviderCategory) {
    const first = this.candidates(c)[0];
    if (first) this.addFromPicker(first);
  }

  protected remove(v: ItemView) {
    const before = structuredClone(this.plan()!.items);
    this.api.remove(v.provider.id);
    this.toast.show(`${v.provider.name} je izbačen iz plana.`, {
      undo: () => this.api.restoreItems(before),
    });
  }

  protected swap(v: ItemView) {
    if (!v.swap) return;
    const before = structuredClone(this.plan()!.items);
    this.api.replace(v.provider.id, v.swap.id);
    this.toast.show(`${v.swap.name} je zamenio ${v.provider.name} u planu.`, {
      undo: () => this.api.restoreItems(before),
    });
  }

  protected hasWarning(v: ItemView): boolean {
    return v.notes.some((n) => n.tone === 'warning');
  }

  protected keep(v: ItemView) {
    this.dismissed.update((list) => [...list, v.provider.id]);
  }

  protected setPackage(v: ItemView, packageId: string | undefined) {
    if (packageId) this.api.updateItem(v.provider.id, { packageId });
  }

  protected setPortions(v: ItemView, kids: number, adults: number) {
    this.api.updateItem(v.provider.id, { kidsPortions: kids, adultPortions: adults });
  }

  protected setKg(v: ItemView, kg: number) {
    this.api.updateItem(v.provider.id, { kg });
  }

  protected openSend() {
    const s = this.store.session();
    if (!this.phone() && s.parentPhone) this.phone.set(s.parentPhone);
    this.sendError.set(undefined);
    this.sendOpen.set(true);
  }

  protected requestCode() {
    if (!this.parentName().trim()) {
      this.sendError.set('Upišite vaše ime — ponuđači ga vide u upitu.');
      return;
    }
    if (!isValidPhone(this.phone())) {
      this.sendError.set('Upišite broj mobilnog, npr. 64 123 4567.');
      return;
    }
    this.sendError.set(undefined);
    if (this.phoneVerified()) {
      this.submit();
      return;
    }
    this.codeSent.set(true);
  }

  protected onCode(code: string) {
    if (code === '000000') {
      this.codeState.set('error');
      this.sendError.set('Kod nije tačan. Proverite SMS i pokušajte ponovo.');
      return;
    }
    this.codeState.set('success');
    this.submit();
  }

  private async submit() {
    this.sending.set(true);
    const { plan, skipped } = await this.api.send(this.parentName().trim(), this.phone());
    this.sending.set(false);
    this.sendOpen.set(false);
    if (skipped.length) {
      this.toast.show(`${skipped.join(', ')}: termin je u međuvremenu zauzet, upit nije poslat.`, {
        tone: 'warning',
        durationMs: 7000,
      });
    }
    this.router.navigate(['/plan', plan.token], { queryParams: { poslato: 1 } });
  }

  // ── View model ───────────────────────────────────────────────────────
  private itemsOf(c: ProviderCategory): PlanItem[] {
    return (this.plan()?.items ?? []).filter((i) => this.provider(i.providerId).category === c);
  }

  private candidates(c: ProviderCategory): Provider[] {
    const cityId = this.search.criteria().cityId;
    return this.store
      .providers()
      .filter((p) => p.category === c && p.status === 'published' && p.cityId === cityId)
      .sort((a, b) => b.rating - a.rating);
  }

  private view(item: PlanItem): ItemView {
    const plan = this.plan()!;
    const p = this.provider(item.providerId);
    const quote = itemQuote(p, item, plan.kids, plan.adults, this.hasCake(), plan.date);
    const notes: PlanNote[] = [];
    const pkg = packageOf(p, item.packageId);
    const left = this.daysLeft();
    let line = p.service?.delivery ?? p.area;
    let slotFree: boolean | undefined;
    let swap: Provider | undefined;

    if (p.category === 'venue') {
      slotFree =
        !!plan.date &&
        slotsFor(p, plan.date, this.store.availability()).some(
          (s) => s.start === plan.start && s.status === 'free',
        );
      line = `${p.area} · ${pkg.name}`;
      if (!slotFree && plan.date) {
        notes.push({
          tone: 'warning',
          text: `${formatShort(plan.date)} u ${plan.start} je zauzeto — promenite termin ili izaberite drugu rođendaonicu.`,
        });
      }
      if (includesFood(pkg) && this.itemsOf('catering').length) {
        notes.push({
          tone: 'info',
          text: `Hrana za decu je u paketu „${pkg.name}“. Ako izaberete ${p.name}, ketering vam treba samo za odrasle.`,
        });
      }
      if (this.hasCake()) {
        notes.push(
          cakeAllowed(p)
            ? {
                tone: 'info',
                text: cakeFee(p)
                  ? `Vaša torta je dozvoljena uz naknadu za serviranje od ${formatDin(cakeFee(p))}.`
                  : 'Vaša torta je dozvoljena, bez naknade.',
              }
            : { tone: 'warning', text: 'Ne dozvoljava tortu koju donosite.' },
        );
      }
      if (includesAnimator(pkg) && this.itemsOf('animator').length) {
        notes.push({ tone: 'info', text: 'Animator je već u paketu.' });
      }
    }
    if (p.category === 'catering') {
      notes.push({
        tone: 'info',
        text: `Preporuka: ${plan.kids} dečjih${adultsMenu(p) ? ` i ${plan.adults} porcija za odrasle` : ''} — po broju gostiju.`,
      });
    }
    if (p.category === 'cake') {
      const lead = p.service?.leadDays ?? 3;
      notes.push({
        tone: 'info',
        text: `Preporuka: torta od ${String(recommendedKg(plan.kids, plan.adults)).replace('.', ',')} kg / ${slices(recommendedKg(plan.kids, plan.adults))} parčadi za ${plan.kids} dece i ${plan.adults} odraslih.`,
      });
      if (left !== undefined && lead > left) {
        swap = this.candidates('cake').find(
          (x) => x.id !== p.id && (x.service?.leadDays ?? 3) <= left,
        );
        notes.push({
          tone: 'warning',
          text: `Traži porudžbinu ${lead} dana ranije — vaša proslava je za ${left} ${left === 1 ? 'dan' : 'dana'}. Ovaj upit verovatno neće biti prihvaćen.`,
        });
      }
    }
    if (p.category === 'animator') {
      const withAnimator = this.itemsOf('venue')
        .map((i) => this.provider(i.providerId))
        .filter((v) =>
          includesAnimator(
            packageOf(v, this.itemsOf('venue').find((x) => x.providerId === v.id)!.packageId),
          ),
        );
      for (const v of withAnimator) {
        notes.push({
          tone: 'info',
          text: `Ako izaberete ${v.name}, animator je već u njihovom paketu.`,
        });
      }
    }
    return { item, provider: p, quote, line, notes, swap, slotFree };
  }

  protected deadlineText(date: string) {
    return formatUntil(date);
  }
}
