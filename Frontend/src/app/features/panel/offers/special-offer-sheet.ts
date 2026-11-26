import { Component, computed, inject, input, linkedSignal, model, signal } from '@angular/core';
import { Offer, OfferBenefit, Provider } from '../../../core/models';
import { OffersApi } from '../../../core/api/offers-api';
import {
  benefitLabel,
  offerPackagePrice,
  quoteWithOffers,
  WEEKDAY_SHORT,
  weekdaysText,
} from '../../../core/domain/offers';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { RadioCardOption, RadioCards } from '../../../shared/ui/form/radio-cards';
import { MonthCalendar } from '../../../shared/ui/form/month-calendar';
import { BenefitPicker, benefitValid } from './benefit-picker';
import { formatDin } from '../../../shared/util/format';
import { addDays, formatShort, todayIso } from '../../../shared/util/dates';

type Scope = 'package' | 'days';

/** Create or edit a special offer: what it covers, when, and the discount. */
@Component({
  selector: 'app-special-offer-sheet',
  imports: [Sheet, Icon, Chip, OfferBadge, RadioCards, MonthCalendar, BenefitPicker],
  template: `
    <app-sheet [(open)]="open" [heading]="offer() ? 'Izmeni ponudu' : 'Nova ponuda'">
      <div class="flex flex-col gap-6">
        <label class="flex flex-col gap-1.5">
          <span class="font-semibold"
            >Naziv
            <span class="font-normal text-text-muted">roditelji ga vide na profilu</span></span
          >
          <input
            class="h-14 rounded-md border-[1.5px] border-border-input px-4 text-body-lg focus:border-primary-600 focus:shadow-[0_0_0_0.5px_var(--color-primary-600)] focus:outline-none"
            maxlength="40"
            [placeholder]="'npr. ' + suggestedTitle()"
            [value]="title()"
            (input)="title.set($any($event.target).value)"
          />
        </label>

        <div class="flex flex-col gap-2.5">
          <span class="text-label font-bold">Na šta se odnosi</span>
          <app-radio-cards [options]="scopes" [(value)]="scope" label="Na šta se odnosi" />
        </div>

        @if (scope() === 'package') {
          <div class="flex flex-col gap-2.5">
            <span class="font-semibold">Paket</span>
            <div class="flex flex-wrap gap-2">
              @for (pk of provider().packages; track pk.id) {
                <button
                  appChip
                  size="sm"
                  [selected]="packageId() === pk.id"
                  (click)="packageId.set(pk.id)"
                >
                  {{ pk.name }}
                </button>
              }
            </div>
          </div>
        } @else {
          <div class="flex flex-col gap-2.5">
            <span class="font-semibold">Dani</span>
            <div class="grid grid-cols-7 gap-1.5">
              @for (d of days; track d.id) {
                <button
                  type="button"
                  class="h-11 rounded-md text-[15px]"
                  [class]="
                    weekdays().includes(d.id)
                      ? 'border-2 border-primary-600 bg-primary-50 font-bold text-primary-800'
                      : 'border-[1.5px] border-border-input bg-surface font-semibold text-text-secondary hover:border-primary-600'
                  "
                  [attr.aria-pressed]="weekdays().includes(d.id)"
                  (click)="toggleDay(d.id)"
                >
                  {{ d.label }}
                </button>
              }
            </div>
            <span class="pt-1 font-semibold">Termini</span>
            <div class="flex flex-wrap gap-2">
              <button appChip size="sm" [selected]="!times().length" (click)="times.set([])">
                Svi termini
              </button>
              @for (t of timeOptions(); track t) {
                <button appChip size="sm" [selected]="times().includes(t)" (click)="toggleTime(t)">
                  {{ t }}
                </button>
              }
            </div>
            @if (!weekdays().length) {
              <span class="text-caption font-semibold text-danger-fg"
                >Izaberite bar jedan dan.</span
              >
            }
          </div>
        }

        <div class="flex flex-col gap-2.5">
          <span class="text-label font-bold">Period</span>
          <div class="grid grid-cols-2 gap-2">
            <span
              class="flex flex-col rounded-md border-[1.5px] border-border-input px-3.5 py-2 leading-5"
            >
              <span class="text-[13px] font-semibold text-text-muted">OD</span
              ><strong>{{ from() ? short(from()!) : 'izaberite' }}</strong>
            </span>
            <span
              class="flex flex-col rounded-md border-[1.5px] border-border-input px-3.5 py-2 leading-5"
            >
              <span class="text-[13px] font-semibold text-text-muted">DO</span
              ><strong>{{ to() ? short(to()!) : 'izaberite' }}</strong>
            </span>
          </div>
          <app-month-calendar
            mode="range"
            [(value)]="from"
            [(rangeEnd)]="to"
            [minDate]="minDate()"
            [showLegend]="false"
            allowFull
          />
        </div>

        <app-benefit-picker [(type)]="type" [(value)]="value" />

        @if (provider().extras.length) {
          <div class="flex flex-col gap-2.5">
            <span class="font-semibold"
              >Poklon uz ponudu <span class="font-normal text-text-muted">nije obavezno</span></span
            >
            <div class="flex flex-wrap gap-2">
              <button
                appChip
                size="sm"
                [selected]="!freeExtraId()"
                (click)="freeExtraId.set(undefined)"
              >
                Bez poklona
              </button>
              @for (e of provider().extras; track e.id) {
                <button
                  appChip
                  size="sm"
                  [selected]="freeExtraId() === e.id"
                  (click)="freeExtraId.set(e.id)"
                >
                  {{ e.name }}
                </button>
              }
            </div>
          </div>
        }

        @if (preview(); as pv) {
          <section class="flex flex-col gap-2.5" aria-labelledby="so-preview">
            <h3 id="so-preview" class="flex items-center gap-1.5 font-sans text-label font-bold">
              <app-icon name="eye" [size]="18" class="text-text-muted" />Ovako vide roditelji
            </h3>
            <div class="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-4">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <strong class="text-[17px]">{{ title().trim() || suggestedTitle() }}</strong>
                <app-offer-badge kind="special" [label]="pv.label" />
              </div>
              <span>
                Paket „{{ pv.name }}“:
                @if (pv.perChild) {
                  <span class="text-text-muted line-through">{{ din(pv.price) }}</span>
                  <strong class="font-heading text-[19px] font-extrabold text-accent-700">
                    {{ din(pv.perChild) }}</strong
                  >
                  po detetu
                } @else {
                  <span class="text-text-muted line-through">{{ din(pv.regular) }}</span>
                  <strong class="font-heading text-[19px] font-extrabold text-accent-700">
                    {{ din(pv.total) }}</strong
                  >
                  {{ pv.unit }}
                }
              </span>
              @if (pv.extra) {
                <span class="flex items-center gap-1.5 font-semibold text-accent-800"
                  ><app-icon name="gift" [size]="18" />{{ pv.extra }} gratis</span
                >
              }
            </div>
          </section>
        }
      </div>

      <ng-container sheetFooter>
        <button
          type="button"
          class="h-14 rounded-md px-4 font-semibold text-text-secondary"
          (click)="open.set(false)"
        >
          Nazad
        </button>
        <button
          type="button"
          class="flex h-14 flex-1 items-center justify-center gap-2 rounded-md text-button font-bold"
          [class]="
            canSave()
              ? 'bg-primary-600 text-white hover:bg-primary-700'
              : 'bg-border text-disabled-fg'
          "
          [disabled]="!canSave()"
          (click)="save()"
        >
          @if (busy()) {
            <app-icon name="loader-circle" [size]="20" class="animate-spin" />
          }
          {{ offer() ? 'Sačuvaj izmene' : 'Objavi ponudu' }}
        </button>
      </ng-container>
    </app-sheet>
  `,
})
export class SpecialOfferSheet {
  readonly open = model(false);
  readonly provider = input.required<Provider>();
  /** Editing this offer; a new one when empty. */
  readonly offer = input<Offer>();

  private readonly api = inject(OffersApi);
  private readonly toast = inject(ToastService);
  private readonly today = todayIso();

  protected readonly scopes: RadioCardOption<Scope>[] = [
    {
      value: 'days',
      title: 'Dani i termini',
      description: 'Npr. radnim danima posle podne, za sve pakete',
    },
    { value: 'package', title: 'Jedan paket', description: 'Svaki dan, samo za taj paket' },
  ];
  protected readonly days = WEEKDAY_SHORT.map((label, id) => ({ id, label }));

  protected readonly title = linkedSignal(() => this.offer()?.title ?? '');
  protected readonly scope = linkedSignal<Scope>(() =>
    this.offer()?.packageId ? 'package' : 'days',
  );
  protected readonly packageId = linkedSignal(
    () =>
      this.offer()?.packageId ??
      (this.provider().packages.find((p) => p.popular) ?? this.provider().packages[0])?.id,
  );
  protected readonly weekdays = linkedSignal(() => this.offer()?.weekdays ?? [0, 1, 2, 3]);
  protected readonly times = linkedSignal(() => this.offer()?.times ?? []);
  protected readonly from = linkedSignal<string | undefined>(
    () => this.offer()?.from ?? this.today,
  );
  protected readonly to = linkedSignal<string | undefined>(
    () => this.offer()?.to ?? addDays(this.today, 30),
  );
  protected readonly type = linkedSignal<OfferBenefit['type']>(
    () => this.offer()?.benefit.type ?? 'percent',
  );
  protected readonly value = linkedSignal(() => this.offer()?.benefit.value ?? 15);
  protected readonly freeExtraId = linkedSignal(() => this.offer()?.benefit.freeExtraId);
  protected readonly busy = signal(false);

  /** A running offer keeps its start date; a new one starts today at the earliest. */
  protected readonly minDate = computed(() => {
    const f = this.offer()?.from;
    return f && f < this.today ? f : this.today;
  });

  /** Slot start times on the chosen days. */
  protected readonly timeOptions = computed(() => {
    const starts = new Set<string>();
    for (const d of this.weekdays())
      for (const t of this.provider().schedule[d] ?? []) starts.add(t.start);
    return [...starts].sort();
  });

  protected readonly suggestedTitle = computed(() => {
    if (this.scope() === 'package') {
      const pkg = this.provider().packages.find((p) => p.id === this.packageId());
      return `Paket ${pkg?.name ?? ''}`.trim();
    }
    const text = weekdaysText(this.weekdays());
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Posebna ponuda';
  });

  private readonly benefit = computed<OfferBenefit>(() => ({
    type: this.type(),
    value: this.value(),
    freeExtraId: this.freeExtraId(),
  }));

  protected readonly canSave = computed(() => {
    const from = this.from();
    const to = this.to() ?? from;
    return (
      !this.busy() &&
      benefitValid(this.type(), this.value()) &&
      !!from &&
      !!to &&
      to >= this.today &&
      (this.scope() === 'package' ? !!this.packageId() : this.weekdays().length > 0)
    );
  });

  /** The chosen (or popular) package with the discount. */
  protected readonly preview = computed(() => {
    if (!benefitValid(this.type(), this.value())) return undefined;
    const p = this.provider();
    const pkg =
      p.packages.find(
        (x) => x.id === (this.scope() === 'package' ? this.packageId() : undefined),
      ) ??
      p.packages.find((x) => x.popular) ??
      p.packages[0];
    if (!pkg) return undefined;
    const b = this.benefit();
    const draft: Offer = {
      id: 'preview',
      providerId: p.id,
      kind: 'special',
      title: '',
      benefit: b,
      packageId: pkg.id,
      createdAt: '',
    };
    const kids = Math.max(15, pkg.minKids);
    const q = quoteWithOffers(p, pkg.id, kids, [], [draft], this.today);
    const perChild =
      pkg.pricing === 'perChild' && b.type === 'percent' ? offerPackagePrice(pkg.price, b) : 0;
    return {
      label: benefitLabel(b),
      name: pkg.name,
      price: pkg.price,
      perChild,
      regular: q.regularTotal ?? q.total,
      total: q.total,
      unit: pkg.pricing === 'perChild' ? `za ${kids} dece` : `za ${pkg.durationHours} sata`,
      extra: q.offer?.freeExtra,
    };
  });

  protected din = formatDin;
  protected short = formatShort;

  protected toggleDay(d: number) {
    this.weekdays.update((list) =>
      list.includes(d) ? list.filter((x) => x !== d) : [...list, d].sort((a, b) => a - b),
    );
    const allowed = this.timeOptions();
    this.times.update((list) => list.filter((t) => allowed.includes(t)));
  }

  protected toggleTime(t: string) {
    this.times.update((list) =>
      list.includes(t) ? list.filter((x) => x !== t) : [...list, t].sort(),
    );
  }

  protected async save() {
    if (!this.canSave()) return;
    this.busy.set(true);
    const before = this.api.snapshotAll();
    const from = this.from()!;
    const result = await this.api.saveSpecial({
      id: this.offer()?.id,
      providerId: this.provider().id,
      title: this.title().trim() || this.suggestedTitle(),
      benefit: this.benefit(),
      from,
      to: this.to() ?? from,
      packageId: this.scope() === 'package' ? this.packageId() : undefined,
      weekdays: this.scope() === 'days' ? this.weekdays() : undefined,
      times: this.scope() === 'days' ? this.times() : undefined,
    });
    this.busy.set(false);
    if (!result.ok) {
      this.toast.show(
        result.reason === 'limit'
          ? 'Već imate 3 aktivne ponude. Završite jednu pa dodajte novu.'
          : 'Ponude su deo Pro plana.',
        { tone: 'warning' },
      );
      return;
    }
    const edited = !!this.offer();
    this.open.set(false);
    this.toast.show(
      edited
        ? 'Ponuda je izmenjena. Već poslati upiti zadržavaju svoju cenu.'
        : 'Ponuda je objavljena.',
      { undo: () => this.api.restoreAll(before) },
    );
  }
}
