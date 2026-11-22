import { Component, computed, inject, input, signal } from '@angular/core';
import { Inquiry } from '../../../core/models';
import { DemoStore } from '../../../demo/demo-store';
import { OwnerApi } from '../../../core/api/owner-api';
import { adultsMenu, changeDeadline } from '../../../core/domain/plan';
import { packageOf, packagePrice } from '../../../core/domain/pricing';
import { deltaText } from '../../../core/domain/guest-change';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Counter } from '../../../shared/ui/form/counter';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDin } from '../../../shared/util/format';
import { todayIso } from '../../../shared/util/dates';
import { firstName } from '../shared/panel-format';

const REASONS = {
  catering: ['Namirnice su već nabavljene', 'Rok je prošao', 'Drugo'],
  other: ['Rok je prošao', 'Sve je spremljeno za taj broj', 'Drugo'],
};

/** "Zahtev za izmenu" in the owner's inquiry: old and new numbers, accept, or say no with a proposal. */
@Component({
  selector: 'app-change-request-box',
  imports: [Icon, Chip, Sheet, Counter],
  template: `
    @let q = inquiry();
    @let cr = q.changeRequest!;
    <section
      class="flex flex-col gap-3 rounded-lg border-2 border-primary-200 bg-primary-50 p-4"
      aria-label="Zahtev za izmenu"
    >
      <span class="leading-6"
        ><strong class="text-lg">Zahtev za izmenu</strong><br /><span class="text-ink-soft"
          >{{ q.parentName }} · {{ q.childName }} · odgovorite danas</span
        ></span
      >
      <table class="w-full rounded-[12px] bg-surface text-[15px]">
        <thead>
          <tr class="text-left text-sm text-text-muted">
            <th class="px-3 py-2 font-semibold">Stavka</th>
            <th class="px-3 py-2 font-semibold">bilo</th>
            <th class="px-3 py-2 font-semibold">novo</th>
          </tr>
        </thead>
        <tbody>
          @for (l of lines(); track l.label) {
            <tr class="border-t border-surface-sunken">
              <td class="px-3 py-2">{{ l.label }}</td>
              <td class="px-3 py-2 text-text-muted tabular-nums">{{ l.from }}</td>
              <td class="px-3 py-2 font-bold tabular-nums">{{ l.to }}</td>
            </tr>
          }
          <tr class="border-t border-surface-sunken">
            <td class="px-3 py-2">Cena</td>
            <td class="px-3 py-2 text-text-muted tabular-nums">{{ din(q.total) }}</td>
            <td class="px-3 py-2 font-bold tabular-nums">
              {{ din(cr.totalTo ?? q.total + cr.priceDelta) }}
              <span class="block text-sm font-semibold text-text-secondary">{{
                delta(cr.priceDelta)
              }}</span>
            </td>
          </tr>
        </tbody>
      </table>
      <span class="flex gap-2 text-sm text-ink-soft"
        ><app-icon name="info" [size]="16" class="mt-0.5 shrink-0 text-info-fg" />{{
          ruleText()
        }}</span
      >
      <div class="grid grid-cols-2 gap-2">
        <button
          type="button"
          class="h-12 rounded-md border-2 border-border-strong bg-surface font-bold text-text-secondary"
          (click)="openDecline()"
        >
          Odbij
        </button>
        <button
          type="button"
          class="h-12 rounded-md bg-primary-600 font-bold text-white hover:bg-primary-700"
          (click)="accept()"
        >
          Prihvati izmenu
        </button>
      </div>
      <span class="text-sm text-text-secondary"
        >Ako prihvatite, nova cena se upisuje u rezervaciju, a {{ first(q.parentName) }} dobija SMS.
        Kapara ostaje ista.</span
      >
    </section>

    <app-sheet [(open)]="declineOpen" heading="Odbiti izmenu?" variant="bottom">
      <div class="flex flex-col gap-5">
        <p class="text-ink-soft">Rezervacija ostaje: {{ current() }}, {{ din(q.total) }}.</p>
        <fieldset class="flex flex-col gap-2">
          <legend class="mb-2 font-bold">Razlog (vidi ga roditelj)</legend>
          <div class="flex flex-wrap gap-2">
            @for (r of reasons(); track r) {
              <button appChip [selected]="reason() === r" (click)="reason.set(r)">{{ r }}</button>
            }
          </div>
        </fieldset>
        <fieldset class="flex flex-col gap-2">
          <legend class="mb-2 font-bold">
            Predložite drugo rešenje
            <span class="font-normal text-text-muted">(nije obavezno)</span>
          </legend>
          @if (isCatering()) {
            <div class="flex items-center justify-between gap-3">
              <span class="leading-5"
                ><strong>Dečje porcije</strong><br /><span class="text-sm text-text-muted"
                  >traže {{ cr.kidsPortionsTo }}</span
                ></span
              >
              <app-counter
                [(value)]="pKids"
                [min]="0"
                [max]="80"
                decreaseLabel="Manje dečjih porcija"
                increaseLabel="Više dečjih porcija"
              />
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="leading-5"
                ><strong>Za odrasle</strong><br /><span class="text-sm text-text-muted"
                  >traže {{ cr.adultPortionsTo }}</span
                ></span
              >
              <app-counter
                [(value)]="pAdults"
                [min]="0"
                [max]="80"
                decreaseLabel="Manje porcija za odrasle"
                increaseLabel="Više porcija za odrasle"
              />
            </div>
          } @else {
            <div class="flex items-center justify-between gap-3">
              <span class="leading-5"
                ><strong>Dece</strong><br /><span class="text-sm text-text-muted"
                  >traže {{ cr.kidsTo }}</span
                ></span
              >
              <app-counter
                [(value)]="pKids"
                [min]="1"
                [max]="80"
                decreaseLabel="Manje dece"
                increaseLabel="Više dece"
              />
            </div>
          }
          @if (proposalChanged()) {
            <span class="font-bold">Nova cena: {{ din(proposalTotal()) }}</span>
          }
        </fieldset>
      </div>
      <button
        sheetFooter
        type="button"
        class="h-14 flex-1 rounded-[14px] bg-danger-fg text-lg font-bold text-white hover:bg-danger-hover"
        (click)="decline()"
      >
        {{ proposalChanged() ? 'Odbij i pošalji predlog' : 'Odbij' }}
      </button>
    </app-sheet>
  `,
})
export class ChangeRequestBox {
  readonly inquiry = input.required<Inquiry>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(OwnerApi);
  private readonly toast = inject(ToastService);

  protected readonly reasons = computed(() =>
    this.isCatering() ? REASONS.catering : REASONS.other,
  );
  protected readonly declineOpen = signal(false);
  protected readonly reason = signal('');
  protected readonly pKids = signal(0);
  protected readonly pAdults = signal(0);

  private readonly provider = computed(() =>
    this.store.providers().find((p) => p.id === this.inquiry().providerId)!,
  );
  protected readonly isCatering = computed(() => this.provider().category === 'catering');

  protected readonly lines = computed(() => {
    const q = this.inquiry();
    const cr = q.changeRequest!;
    if (this.isCatering()) {
      return [
        {
          label: 'Dečje porcije',
          from: String(q.kidsPortions ?? q.kids),
          to: String(cr.kidsPortionsTo ?? cr.kidsTo),
        },
        {
          label: 'Za odrasle',
          from: String(q.adultPortions ?? 0),
          to: String(cr.adultPortionsTo ?? 0),
        },
      ];
    }
    const pkg = packageOf(this.provider(), q.packageId);
    const lines = [{ label: 'Deca', from: String(cr.kidsFrom), to: String(cr.kidsTo) }];
    if (pkg.pricing === 'perChild' && pkg.minKids > cr.kidsTo) {
      lines.push({
        label: 'Naplaćuje se',
        from: String(Math.max(cr.kidsFrom, pkg.minKids)),
        to: `${pkg.minKids} (minimum paketa)`,
      });
    }
    return lines;
  });

  protected readonly ruleText = computed(() => {
    const q = this.inquiry();
    const days = this.provider().deposit.changeKidsDays;
    const onTime = changeDeadline(this.provider(), q.date) >= todayIso();
    return onTime
      ? `Po vašim pravilima izmena važi do ${days} dana pre — zahtev je stigao na vreme.`
      : `Po vašim pravilima izmena važi do ${days} dana pre — rok je prošao, možete da odbijete.`;
  });

  protected readonly current = computed(() => {
    const q = this.inquiry();
    return this.isCatering()
      ? `${q.kidsPortions ?? q.kids} dečjih + ${q.adultPortions ?? 0} za odrasle`
      : `${q.kids} dece`;
  });

  protected readonly proposalChanged = computed(() => {
    const q = this.inquiry();
    return this.isCatering()
      ? this.pKids() !== (q.kidsPortions ?? q.kids) || this.pAdults() !== (q.adultPortions ?? 0)
      : this.pKids() !== q.kids;
  });

  protected readonly proposalTotal = computed(() => {
    const q = this.inquiry();
    const p = this.provider();
    if (this.isCatering()) {
      const kidsPrice = p.packages[0].price;
      const adultPrice = adultsMenu(p)?.price ?? 0;
      return (
        q.total +
        (this.pKids() - (q.kidsPortions ?? q.kids)) * kidsPrice +
        (this.pAdults() - (q.adultPortions ?? 0)) * adultPrice
      );
    }
    const pkg = packageOf(p, q.packageId);
    if (pkg.pricing !== 'perChild') return q.total;
    return (
      q.total +
      (Math.max(this.pKids(), pkg.minKids) - Math.max(q.kids, pkg.minKids)) *
        packagePrice(pkg, q.date)
    );
  });

  protected din = formatDin;
  protected delta = deltaText;
  protected first = firstName;

  protected openDecline() {
    const q = this.inquiry();
    this.pKids.set(this.isCatering() ? (q.kidsPortions ?? q.kids) : q.kids);
    this.pAdults.set(q.adultPortions ?? 0);
    this.reason.set(this.reasons()[0]);
    this.declineOpen.set(true);
  }

  protected accept() {
    const q = this.inquiry();
    const before = structuredClone(q);
    this.api.answerChange(q.id, true);
    this.toast.show(`Izmena je prihvaćena. ${firstName(q.parentName)} dobija SMS.`, {
      undo: () => this.api.restore(before),
    });
  }

  protected decline() {
    const q = this.inquiry();
    const before = structuredClone(q);
    const owner = this.store.owners().find((o) => o.providerIds.includes(q.providerId));
    const proposal = this.proposalChanged()
      ? {
          kids: this.isCatering() ? undefined : this.pKids(),
          kidsPortions: this.isCatering() ? this.pKids() : undefined,
          adultPortions: this.isCatering() ? this.pAdults() : undefined,
          total: this.proposalTotal(),
          note: `${this.reason()}. Možemo ${this.isCatering() ? `${this.pKids()} dečjih i ${this.pAdults()} porcija za odrasle` : `${this.pKids()} dece`}.`,
          by: owner?.name ?? this.provider().name,
          at: new Date().toISOString(),
        }
      : undefined;
    this.api.answerChange(q.id, false, this.reason(), proposal);
    this.declineOpen.set(false);
    this.toast.show(proposal ? 'Izmena je odbijena, predlog je poslat.' : 'Izmena je odbijena.', {
      undo: () => this.api.restore(before),
    });
  }
}
