import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { Offer, OfferBenefit, Provider } from '../../../core/models';
import { OffersApi } from '../../../core/api/offers-api';
import { quoteWithOffers } from '../../../core/domain/offers';
import { benefitLabel } from '../../../core/domain/offers';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { formatDin, formatTimeRange, pluralSr } from '../../../shared/util/format';
import { formatShort } from '../../../shared/util/dates';

export interface PickedSlot {
  date: string;
  start: string;
  end: string;
}

const PERCENTS = [10, 15, 20, 25, 30];
const AMOUNTS = [1000, 1500, 2000, 3000];
const SLOT_FORMS = { one: 'termin', few: 'termina', other: 'termina' };

/** "Last minute ponuda": a discount on chosen open slots, with the price parents will see. */
@Component({
  selector: 'app-last-minute-sheet',
  imports: [Sheet, Icon, Chip, OfferBadge],
  template: `
    <app-sheet [(open)]="open" heading="Last minute ponuda">
      <div class="flex flex-col gap-6">
        <p class="text-text-secondary">
          Popust važi samo za izabrane termine. Kad termin počne ili ga neko zakaže, sam izlazi iz
          ponude.
        </p>

        <section class="flex flex-col gap-2.5" aria-labelledby="lm-slots">
          <h3 id="lm-slots" class="font-sans text-label font-bold">
            {{ slotCount() }}
          </h3>
          <ul class="flex flex-wrap gap-2">
            @for (s of slots(); track s.date + s.start) {
              <li
                class="inline-flex h-11 items-center gap-1 rounded-md border-[1.5px] border-accent-200 bg-accent-50 pr-1 pl-3 font-bold text-accent-800 tabular-nums"
              >
                {{ short(s.date) }} · {{ range(s.start, s.end) }}
                @if (slots().length > 1) {
                  <button
                    type="button"
                    class="flex size-9 items-center justify-center rounded-full hover:bg-accent-100"
                    [attr.aria-label]="'Ukloni ' + short(s.date) + ' ' + s.start"
                    (click)="drop(s)"
                  >
                    <app-icon name="x" [size]="16" />
                  </button>
                }
              </li>
            }
          </ul>
        </section>

        <fieldset class="flex flex-col gap-3">
          <legend class="pb-2.5 text-label font-bold">Popust</legend>
          <div
            role="tablist"
            aria-label="Vrsta popusta"
            class="grid grid-cols-2 rounded-[14px] bg-surface-sunken p-1"
          >
            @for (t of types; track t.id) {
              <button
                type="button"
                role="tab"
                class="h-11 rounded-[10px]"
                [attr.aria-selected]="type() === t.id"
                [class]="
                  type() === t.id
                    ? 'bg-surface font-bold text-text shadow-[0_1px_3px_rgb(31_27_24/0.12)]'
                    : 'font-semibold text-text-secondary'
                "
                (click)="setType(t.id)"
              >
                {{ t.label }}
              </button>
            }
          </div>
          <div class="flex flex-wrap gap-2">
            @for (v of choices(); track v) {
              <button appChip size="sm" [selected]="value() === v" (click)="value.set(v)">
                {{ type() === 'percent' ? '−' + v + '%' : '−' + din(v) }}
              </button>
            }
          </div>
          <label class="flex flex-col gap-1.5">
            <span class="font-semibold"
              >Drugi iznos
              <span class="font-normal text-text-muted">{{
                type() === 'percent' ? 'od 5 do 50%' : 'u dinarima, do 10.000'
              }}</span></span
            >
            <input
              type="text"
              inputmode="numeric"
              class="h-14 rounded-md border-[1.5px] border-border-input px-4 text-body-lg focus:border-2 focus:border-primary-600 focus:outline-none"
              [class.border-danger-fg]="!valid()"
              [placeholder]="type() === 'percent' ? 'npr. 35' : 'npr. 2.500'"
              [value]="choices().includes(value()) ? '' : value() || ''"
              (input)="setCustom($event)"
            />
            @if (!valid()) {
              <span class="text-caption font-semibold text-danger-fg">{{
                type() === 'percent' ? 'Unesite od 5 do 50%.' : 'Unesite od 500 do 10.000 din.'
              }}</span>
            }
          </label>
        </fieldset>

        @if (preview(); as pv) {
          <section class="flex flex-col gap-2.5" aria-labelledby="lm-preview">
            <h3 id="lm-preview" class="flex items-center gap-1.5 font-sans text-label font-bold">
              <app-icon name="eye" [size]="18" class="text-text-muted" />Ovako vide roditelji
            </h3>
            <div class="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <span class="flex flex-col leading-[22px]"
                  ><strong class="text-[17px]">{{ provider().name }}</strong
                  ><span class="text-caption text-text-muted">{{ provider().area }}</span></span
                >
                <app-offer-badge [label]="label()" />
              </div>
              <span
                class="inline-flex h-11 items-center gap-2 self-start rounded-md border-[1.5px] border-accent-600 bg-accent-50 px-3.5 font-bold text-accent-800 tabular-nums"
                >{{ range(pv.slot.start, pv.slot.end) }}
                <span class="text-caption">{{ label() }}</span></span
              >
              @if (pv.perChild; as pc) {
                <span
                  >od <span class="text-text-muted line-through">{{ din(pc.regular) }}</span>
                  <strong class="font-heading text-[21px] font-extrabold text-accent-700">
                    {{ din(pc.offer) }}</strong
                  >
                  po detetu</span
                >
              }
              <span class="text-caption text-text-secondary"
                >{{ pv.example }}: <span class="line-through">{{ din(pv.regular) }}</span> →
                <strong class="text-text">{{ din(pv.total) }}</strong></span
              >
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
            canPublish()
              ? 'bg-primary-600 text-white hover:bg-primary-700'
              : 'bg-border text-disabled-fg'
          "
          [disabled]="!canPublish()"
          (click)="publish()"
        >
          @if (busy()) {
            <app-icon name="loader-circle" [size]="20" class="animate-spin" />
          }
          Objavi ponudu
        </button>
      </ng-container>
    </app-sheet>
  `,
})
export class LastMinuteSheet {
  readonly open = model(false);
  readonly provider = input.required<Provider>();
  readonly slots = model<PickedSlot[]>([]);
  readonly published = output<void>();

  private readonly api = inject(OffersApi);
  private readonly toast = inject(ToastService);

  protected readonly types = [
    { id: 'percent' as const, label: 'Procenat' },
    { id: 'amount' as const, label: 'Iznos u dinarima' },
  ];
  protected readonly type = signal<OfferBenefit['type']>('percent');
  protected readonly value = signal(20);
  protected readonly busy = signal(false);

  protected readonly choices = computed(() => (this.type() === 'percent' ? PERCENTS : AMOUNTS));
  protected readonly valid = computed(() => {
    const v = this.value();
    return this.type() === 'percent' ? v >= 5 && v <= 50 : v >= 500 && v <= 10000;
  });
  protected readonly benefit = computed<OfferBenefit>(() => ({
    type: this.type(),
    value: this.value(),
  }));
  protected readonly label = computed(() => benefitLabel(this.benefit()));
  protected readonly slotCount = computed(() => pluralSr(this.slots().length, SLOT_FORMS));
  protected readonly canPublish = computed(
    () => this.valid() && this.slots().length > 0 && !this.busy(),
  );

  /** The popular package for 15 children, with and without the discount. */
  protected readonly preview = computed(() => {
    const p = this.provider();
    const slot = this.slots()[0];
    if (!slot || !this.valid()) return undefined;
    const pkg = p.packages.find((x) => x.popular) ?? p.packages[0];
    if (!pkg) return undefined;
    const kids = Math.max(15, pkg.minKids);
    const draft: Offer = {
      id: 'preview',
      providerId: p.id,
      kind: 'lastMinute',
      title: 'Last minute',
      benefit: this.benefit(),
      slots: [{ date: slot.date, start: slot.start }],
      createdAt: '',
    };
    const q = quoteWithOffers(p, pkg.id, kids, 0, [], [draft], slot.date, slot.start);
    const b = this.benefit();
    return {
      slot,
      regular: q.regularTotal ?? q.total,
      total: q.total,
      example:
        pkg.pricing === 'perChild' ? `Paket „${pkg.name}“, ${kids} dece` : `Paket „${pkg.name}“`,
      perChild:
        pkg.pricing === 'perChild' && b.type === 'percent'
          ? { regular: pkg.price, offer: Math.round((pkg.price * (100 - b.value)) / 1000) * 10 }
          : undefined,
    };
  });

  protected din = formatDin;
  protected short = formatShort;
  protected range = formatTimeRange;

  protected setType(type: OfferBenefit['type']) {
    this.type.set(type);
    this.value.set(type === 'percent' ? 20 : 1500);
  }

  protected setCustom(event: Event) {
    const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '');
    if (raw) this.value.set(Number(raw));
  }

  protected drop(slot: PickedSlot) {
    this.slots.update((list) => list.filter((s) => s !== slot));
  }

  protected async publish() {
    if (!this.canPublish()) return;
    this.busy.set(true);
    const before = this.api.snapshotAll();
    const result = await this.api.createLastMinute(
      this.provider().id,
      this.slots().map((s) => ({ date: s.date, start: s.start })),
      this.benefit(),
    );
    this.busy.set(false);
    if (!result.ok) {
      this.toast.show(
        result.reason === 'locked'
          ? 'Last minute ponude su deo Pro plana.'
          : 'Izabrani termini više nisu slobodni.',
        { tone: 'warning' },
      );
      return;
    }
    const n = result.offer.slots?.length ?? 0;
    this.open.set(false);
    this.published.emit();
    this.toast.show(
      `Last minute ponuda je objavljena: ${pluralSr(n, SLOT_FORMS)}, ${this.label()}`,
      {
        undo: () => this.api.restoreAll(before),
      },
    );
  }
}
