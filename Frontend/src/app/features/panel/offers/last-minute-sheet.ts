import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { Offer, OfferBenefit, Provider } from '../../../core/models';
import { OffersApi } from '../../../core/api/offers-api';
import { quoteWithOffers } from '../../../core/domain/offers';
import { benefitLabel } from '../../../core/domain/offers';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { Icon } from '../../../shared/ui/icon/icon';
import { BenefitPicker, benefitValid } from './benefit-picker';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { formatDin, formatTimeRange, pluralSr } from '../../../shared/util/format';
import { formatShort } from '../../../shared/util/dates';

export interface PickedSlot {
  date: string;
  start: string;
  end: string;
}

const SLOT_FORMS = { one: 'termin', few: 'termina', other: 'termina' };

/** "Last minute ponuda": a discount on chosen open slots, with the price parents will see. */
@Component({
  selector: 'app-last-minute-sheet',
  imports: [Sheet, Icon, OfferBadge, BenefitPicker],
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

        <app-benefit-picker [(type)]="type" [(value)]="value" />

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

  protected readonly type = signal<OfferBenefit['type']>('percent');
  protected readonly value = signal(20);
  protected readonly busy = signal(false);

  protected readonly valid = computed(() => benefitValid(this.type(), this.value()));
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
