import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { PlanApi } from '../../../core/api/plan-api';
import { SearchState } from '../search/search-state';
import { AssistantState } from './assistant-state';
import { Provider, ProviderCategory } from '../../../core/models';
import {
  BRIEF_EXAMPLES,
  BRIEF_SERVICES,
  budgetIdeas,
  Combination,
  combinations,
  parseBrief,
  PartyBrief,
  weekdayQuestion,
} from '../../../core/domain/assistant';
import { itemQuote, newItem, PLAN_SECTIONS } from '../../../core/domain/plan';
import { freeSlots } from '../../../core/domain/availability';
import { Icon } from '../../../shared/ui/icon/icon';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Counter } from '../../../shared/ui/form/counter';
import { SponsoredLabel } from '../../../shared/ui/badge/badge';
import { formatDin } from '../../../shared/util/format';
import { formatShort, todayIso, weekdayName } from '../../../shared/util/dates';

type Step = 'describe' | 'understood' | 'loading' | 'results';
type Field = 'date' | 'kids' | 'adults' | 'budget' | 'age' | 'services';

/** /predlog — "Opiši proslavu svojim rečima": a few rules turn the text into three combinations. */
@Component({
  selector: 'app-assistant-page',
  imports: [Icon, Sheet, Counter, SponsoredLabel],
  templateUrl: './assistant-page.html',
})
export class AssistantPage implements OnDestroy {
  private readonly store = inject(DemoStore);
  private readonly plan = inject(PlanApi);
  private readonly search = inject(SearchState);
  private readonly router = inject(Router);
  protected readonly state = inject(AssistantState);

  protected readonly examples = BRIEF_EXAMPLES;
  protected readonly serviceList = BRIEF_SERVICES;
  protected readonly today = todayIso();

  protected readonly text = signal(this.state.description());
  protected readonly step = signal<Step>(this.state.description() ? 'understood' : 'describe');
  protected readonly brief = signal<PartyBrief>(this.parse(this.state.description()));
  protected readonly answered = signal(false);
  protected readonly progress = signal(0);
  private timers: ReturnType<typeof setTimeout>[] = [];

  protected readonly question = computed(() =>
    this.answered() ? undefined : weekdayQuestion(this.brief()),
  );
  protected readonly needsDate = computed(() => !this.brief().date);

  protected readonly result = computed(() =>
    combinations(this.brief(), this.store.providers(), this.store.availability(), this.cityId()),
  );
  protected readonly combos = signal<Combination[]>([]);
  protected readonly ideas = computed(() =>
    this.result().combos.length
      ? []
      : budgetIdeas(this.brief(), this.store.providers(), this.store.availability(), this.cityId()),
  );
  protected readonly freeVenues = computed(() => {
    const b = this.brief();
    if (!b.date) return 0;
    return this.store
      .providers()
      .filter(
        (p) =>
          p.category === 'venue' &&
          p.status === 'published' &&
          p.cityId === this.cityId() &&
          freeSlots(p, b.date!, this.store.availability()).length,
      ).length;
  });

  protected readonly chips = computed(() => {
    const b = this.brief();
    return [
      { field: 'date' as Field, label: 'Datum', value: b.date ? formatShort(b.date) : 'izaberite' },
      { field: 'kids' as Field, label: 'Deca', value: String(b.kids) },
      { field: 'adults' as Field, label: 'Odrasli', value: String(b.adults) },
      {
        field: 'budget' as Field,
        label: 'Budžet',
        value: b.budget ? `do ${formatDin(b.budget)}` : 'bez granice',
      },
      { field: 'age' as Field, label: 'Slavljenik puni', value: b.age ? String(b.age) : '—' },
      {
        field: 'services' as Field,
        label: 'Usluge',
        value: this.serviceNames(b.services),
      },
    ];
  });
  protected readonly resultChips = computed(() => {
    const b = this.brief();
    return [
      { field: 'date' as Field, value: b.date ? formatShort(b.date) : 'datum' },
      { field: 'kids' as Field, value: `${b.kids} dece` },
      { field: 'adults' as Field, value: `${b.adults} odraslih` },
      { field: 'budget' as Field, value: b.budget ? `do ${formatDin(b.budget)}` : 'bez granice' },
    ];
  });
  protected readonly summary = computed(() => {
    const b = this.brief();
    return [
      b.date ? formatShort(b.date) : undefined,
      `${b.kids} dece · ${b.adults} odraslih`,
      b.budget ? `do ${formatDin(b.budget)}` : undefined,
      this.serviceNames(b.services),
    ].filter((x): x is string => !!x);
  });

  // ── Edit sheet ───────────────────────────────────────────────────────
  protected readonly editing = signal<Field | undefined>(undefined);
  protected readonly editOpen = computed(() => !!this.editing());
  protected readonly eDate = signal('');
  protected readonly eNumber = signal(0);
  protected readonly eServices = signal<ProviderCategory[]>([]);

  // ── Swap sheet ───────────────────────────────────────────────────────
  protected readonly swap = signal<{ combo: number; category: ProviderCategory } | undefined>(
    undefined,
  );
  protected readonly swapOpen = computed(() => !!this.swap());
  protected readonly swapList = computed(() => {
    const s = this.swap();
    if (!s) return [];
    const combo = this.combos()[s.combo];
    const current = combo.parts.find((p) => p.category === s.category);
    const b = this.brief();
    return this.store
      .providers()
      .filter(
        (p) =>
          p.category === s.category &&
          p.status === 'published' &&
          p.cityId === this.cityId() &&
          p.id !== current?.provider.id,
      )
      .map((p) => {
        const item = newItem(p, b.kids);
        if (p.category === 'catering') item.adultPortions = current?.item.adultPortions ?? 0;
        if (current?.item.kidsPortions === 0) item.kidsPortions = 0;
        const q = itemQuote(p, item, b.kids);
        const delta = q.total - (current?.quote.total ?? 0);
        return {
          provider: p,
          item,
          quote: q,
          delta,
          fits: !b.budget || combo.total + delta <= b.budget,
          over: b.budget ? combo.total + delta - b.budget : 0,
        };
      })
      .sort((a, b2) => a.quote.total - b2.quote.total);
  });
  protected readonly swapTitle = computed(() => {
    const c = this.swap()?.category;
    const what: Partial<Record<ProviderCategory, string>> = {
      venue: 'rođendaonicu',
      catering: 'ketering',
      cake: 'tortu',
      animator: 'animatora',
    };
    return c ? `Zameni ${what[c] ?? this.label(c).toLowerCase()}` : '';
  });
  protected readonly swapCurrent = computed(() => {
    const s = this.swap();
    return s ? this.combos()[s.combo].parts.find((p) => p.category === s.category) : undefined;
  });

  protected din = formatDin;
  protected short = formatShort;
  protected dayName = weekdayName;

  protected hasVenue(c: Combination): boolean {
    return c.parts.some((p) => p.category === 'venue');
  }

  ngOnDestroy() {
    this.timers.forEach(clearTimeout);
  }

  protected label(c: ProviderCategory): string {
    return PLAN_SECTIONS.find((s) => s.category === c)?.label ?? c;
  }

  protected useExample(t: string) {
    this.text.set(t);
  }

  protected understand() {
    const t = this.text().trim();
    if (!t) return;
    this.state.set(t);
    this.brief.set(this.parse(t));
    this.answered.set(false);
    this.step.set('understood');
  }

  protected pickDate(date: string) {
    this.brief.update((b) => ({ ...b, date, dayNamed: true }));
    this.answered.set(true);
  }

  protected run() {
    this.step.set('loading');
    this.progress.set(1);
    this.timers.forEach(clearTimeout);
    this.timers = [
      setTimeout(() => this.progress.set(2), 700),
      setTimeout(() => this.progress.set(3), 1400),
      setTimeout(() => {
        this.combos.set(this.result().combos);
        this.step.set('results');
        window.scrollTo({ top: 0 });
      }, 2200),
    ];
  }

  protected stop() {
    this.timers.forEach(clearTimeout);
    this.searchMyself();
  }

  protected searchMyself() {
    const b = this.brief();
    this.search.update({ date: b.date, kids: b.kids, adults: b.adults, time: b.time });
    this.router.navigate(['/pretraga']);
  }

  protected tryIdea(patch: Partial<PartyBrief>) {
    this.brief.update((b) => ({ ...b, ...patch, dayNamed: true }));
    this.run();
  }

  protected raiseBudget(total: number) {
    this.brief.update((b) => ({ ...b, budget: Math.ceil(total / 100) * 100 }));
    this.run();
  }

  // ── Editing the brief ────────────────────────────────────────────────
  protected edit(field: Field) {
    const b = this.brief();
    this.eDate.set(b.date ?? '');
    this.eNumber.set(
      field === 'kids'
        ? b.kids
        : field === 'adults'
          ? b.adults
          : field === 'age'
            ? (b.age ?? 6)
            : (b.budget ?? 30000),
    );
    this.eServices.set([...b.services]);
    this.editing.set(field);
  }

  protected closeEdit(open: boolean) {
    if (!open) this.editing.set(undefined);
  }

  protected toggleService(id: ProviderCategory) {
    this.eServices.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );
  }

  protected setBudget(event: Event) {
    const v = Number((event.target as HTMLInputElement).value.replace(/\D/g, ''));
    this.eNumber.set(v);
  }

  protected saveEdit() {
    const f = this.editing();
    this.brief.update((b) => {
      switch (f) {
        case 'date':
          return { ...b, date: this.eDate() || b.date, dayNamed: true };
        case 'kids':
          return { ...b, kids: this.eNumber() };
        case 'adults':
          return { ...b, adults: this.eNumber() };
        case 'age':
          return { ...b, age: this.eNumber() };
        case 'budget':
          return { ...b, budget: this.eNumber() || undefined };
        default:
          return { ...b, services: this.eServices().length ? this.eServices() : b.services };
      }
    });
    if (f === 'date') this.answered.set(true);
    this.editing.set(undefined);
    if (this.step() === 'results') this.run();
  }

  // ── Results ──────────────────────────────────────────────────────────
  protected openSwap(combo: number, category: ProviderCategory) {
    this.swap.set({ combo, category });
  }

  protected closeSwap(open: boolean) {
    if (!open) this.swap.set(undefined);
  }

  protected choose(provider: Provider | undefined) {
    const s = this.swap();
    if (!s) return;
    this.combos.update((list) =>
      list.map((c, i) => {
        if (i !== s.combo) return c;
        const option = this.swapList().find((x) => x.provider.id === provider?.id);
        const parts = c.parts
          .map((p) =>
            p.category !== s.category
              ? p
              : option
                ? {
                    ...p,
                    provider: option.provider,
                    item: option.item,
                    quote: option.quote,
                    line: option.provider.service?.delivery ?? option.provider.area,
                  }
                : undefined,
          )
          .filter((p): p is Combination['parts'][number] => !!p);
        return { ...c, parts, total: parts.reduce((sum, p) => sum + p.quote.total, 0) + c.cakeFee };
      }),
    );
    this.swap.set(undefined);
  }

  protected left(c: Combination): number | undefined {
    const b = this.brief().budget;
    return b ? b - c.total : undefined;
  }

  protected send(c: Combination) {
    const b = this.brief();
    this.plan.startFrom(
      {
        date: b.date,
        start: c.start || '15:00',
        end: c.end || '17:00',
        kids: b.kids,
        childName: '',
        childAge: b.age,
      },
      c.parts.map((p) => p.item),
    );
    this.search.update({ date: b.date, kids: b.kids, adults: b.adults });
    this.router.navigate(['/plan']);
  }

  protected details(c: Combination) {
    const venue = c.parts.find((p) => p.category === 'venue');
    if (!venue) return;
    this.router.navigate(['/prostor', venue.provider.slug], {
      queryParams: { datum: this.brief().date, termin: c.start, deca: this.brief().kids },
    });
  }

  private cityId(): string {
    return this.search.criteria().cityId;
  }

  private parse(text: string): PartyBrief {
    const city =
      this.store.cities().find((c) => c.id === this.search.criteria().cityId) ??
      this.store.cities()[0];
    return parseBrief(text, todayIso(), city);
  }

  private serviceNames(list: ProviderCategory[]): string {
    return BRIEF_SERVICES.filter((s) => list.includes(s.id))
      .map((s) => s.label)
      .join(' · ');
  }
}
