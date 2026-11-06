import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { SearchState } from '../search/search-state';
import { Gallery } from '../../../shared/ui/media/gallery';
import { Icon } from '../../../shared/ui/icon/icon';
import { Counter } from '../../../shared/ui/form/counter';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { AddToPlan } from '../plan/add-to-plan';
import { CATEGORY_META } from '../../../core/models';
import { slotsFor } from '../../../core/domain/availability';
import { quote } from '../../../core/domain/pricing';
import { formatDin, pluralSr } from '../../../shared/util/format';
import {
  addDays,
  formatDayMonth,
  formatShort,
  formatUntil,
  formatWeekdayDayMonth,
  todayIso,
  weekdayShort,
} from '../../../shared/util/dates';

/** /usluga/:slug — cakes, catering, animators: "do they deliver on my date?" and the offer. */
@Component({
  selector: 'app-service-profile',
  imports: [RouterLink, Gallery, Icon, Counter, EmptyState, AddToPlan],
  template: `
    @if (provider(); as p) {
      <div
        class="mx-auto max-w-[1240px] pb-36 tablet:px-6 tablet:pt-4 desktop:px-8 desktop:pt-6 desktop:pb-16"
      >
        <nav aria-label="Putanja" class="mb-3 hidden text-caption tablet:block">
          <a routerLink="/pretraga" class="inline-flex items-center gap-1 font-semibold"
            ><app-icon name="chevron-left" [size]="16" />Nazad na
            {{ meta().plural.toLowerCase() }}</a
          >
        </nav>
        <app-gallery
          [photos]="p.photos"
          [rounded]="false"
          class="block tablet:overflow-hidden tablet:rounded-[20px]"
        />

        <div
          class="flex flex-col gap-10 px-4 pt-5 desktop:flex-row desktop:items-start desktop:px-0 desktop:pt-8"
        >
          <main id="main" class="flex min-w-0 flex-1 flex-col gap-8">
            <div class="flex flex-col gap-1.5">
              <span class="text-caption font-bold text-accent-700">{{ meta().label }}</span>
              <h1 class="text-[28px] leading-[34px] desktop:text-[36px] desktop:leading-[44px]">
                {{ p.name }}
              </h1>
              <span class="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-secondary">
                <span class="inline-flex items-center gap-1 font-bold text-text"
                  ><app-icon name="star" [size]="18" filled class="text-accent-600" />{{
                    p.rating.toFixed(1).replace('.', ',')
                  }}</span
                >
                {{ reviews(p.reviewCount) }} · {{ p.area }}
              </span>
              <p class="mt-1 text-[17px] leading-[26px]">{{ p.tagline }}</p>
            </div>

            <section
              aria-label="Osnovno"
              class="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface p-4 text-[15px] tablet:grid-cols-4"
            >
              <span class="flex gap-2 leading-5"
                ><app-icon name="route" [size]="22" class="shrink-0 text-primary-600" /><span
                  ><strong>Dostava</strong><br /><span class="text-text-muted">{{
                    p.service!.delivery
                  }}</span></span
                ></span
              >
              <span class="flex gap-2 leading-5"
                ><app-icon name="clock" [size]="22" class="shrink-0 text-primary-600" /><span
                  ><strong>{{ p.service!.leadDays }} dana ranije</strong><br /><span
                    class="text-text-muted"
                    >najkasnije poručiti</span
                  ></span
                ></span
              >
              <span class="flex gap-2 leading-5"
                ><app-icon name="pencil" [size]="22" class="shrink-0 text-primary-600" /><span
                  ><strong>Izmene</strong><br /><span class="text-text-muted"
                    >do {{ p.deposit.changeKidsDays }} dana pre</span
                  ></span
                ></span
              >
              <span class="flex gap-2 leading-5"
                ><app-icon name="banknote" [size]="22" class="shrink-0 text-primary-600" /><span
                  ><strong>Kapara {{ din(p.deposit.amount) }}</strong
                  ><br /><span class="text-text-muted">posle potvrde</span></span
                ></span
              >
            </section>

            <section aria-labelledby="sp-dates" class="flex flex-col gap-3">
              <h2 id="sp-dates" class="text-[22px]">Da li stižu za vaš datum?</h2>
              <div
                class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 desktop:mx-0 desktop:px-0"
              >
                @for (d of days(); track d.iso) {
                  <button
                    type="button"
                    class="flex h-20 w-[76px] shrink-0 flex-col items-center justify-center rounded-[14px] leading-[19px]"
                    [class]="
                      d.iso === date()
                        ? 'bg-primary-600 text-white'
                        : d.free === 0
                          ? 'bg-surface-muted text-disabled-fg'
                          : 'border-[1.5px] border-border bg-surface hover:border-primary-600'
                    "
                    [attr.aria-pressed]="d.iso === date()"
                    (click)="date.set(d.iso)"
                  >
                    <span class="text-caption">{{ d.weekday }}</span>
                    <strong class="text-body-lg">{{ d.label }}</strong>
                    <span
                      class="text-xs font-bold"
                      [class.text-success-fg]="d.free > 1 && d.iso !== date()"
                      >{{ d.text }}</span
                    >
                  </button>
                }
              </div>
              @if (dayInfo(); as info) {
                <div
                  class="flex gap-3 rounded-lg p-4"
                  [class]="
                    info.free ? 'border border-success-border bg-success-bg' : 'bg-surface-muted'
                  "
                >
                  <app-icon
                    [name]="info.free ? 'circle-check' : 'circle-minus'"
                    [size]="22"
                    [class]="info.free ? 'text-success-fg' : 'text-text-muted'"
                  />
                  <span>
                    @if (info.free) {
                      <strong
                        >Još {{ info.free }} slobodne porudžbine za
                        {{ weekdayDate(date()) }}.</strong
                      >
                      Poručite najkasnije {{ info.orderBy }}.
                    } @else {
                      <strong>Za {{ weekdayDate(date()) }} su popunjeni.</strong> Izaberite drugi
                      dan.
                    }
                  </span>
                </div>
              }
            </section>

            <section aria-labelledby="sp-offer" class="flex flex-col gap-3">
              <h2 id="sp-offer" class="text-[22px]">Ponuda i cene</h2>
              <div class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
                @for (pk of p.packages; track pk.id; let first = $first) {
                  <button
                    type="button"
                    class="flex items-start justify-between gap-3 px-4 py-3.5 text-left hover:bg-surface-muted"
                    [class]="
                      (first ? '' : 'border-t border-surface-sunken ') +
                      (pk.id === packageId() ? 'bg-primary-50' : '')
                    "
                    [attr.aria-pressed]="pk.id === packageId()"
                    (click)="packageId.set(pk.id)"
                  >
                    <span class="flex flex-col">
                      <strong class="flex items-center gap-1.5">
                        @if (pk.id === packageId()) {
                          <app-icon name="check" [size]="18" class="text-primary-600" />
                        }
                        {{ pk.name }}
                      </strong>
                      <span class="text-caption text-text-muted">{{
                        pk.includes.join(' · ')
                      }}</span>
                    </span>
                    <span class="text-right whitespace-nowrap"
                      ><strong class="font-heading text-lg">{{ din(pk.price) }}</strong
                      ><br /><span class="text-caption text-text-muted">{{
                        pk.pricing === 'perChild' ? 'po osobi' : p.service!.priceUnit
                      }}</span></span
                    >
                  </button>
                }
              </div>
            </section>

            <section aria-labelledby="sp-terms" class="flex flex-col gap-3">
              <h2 id="sp-terms" class="text-[22px]">Dostava, kapara i izmene</h2>
              <div class="flex flex-col gap-3.5 rounded-lg border border-border bg-surface p-4">
                <span class="flex gap-3"
                  ><app-icon name="route" [size]="22" class="mt-0.5 text-primary-600" /><span
                    ><strong>{{ p.service!.delivery }}.</strong> Može i preuzimanje u radnji.</span
                  ></span
                >
                <span class="flex gap-3"
                  ><app-icon name="clock" [size]="22" class="mt-0.5 text-warning-fg" /><span
                    ><strong
                      >Poručiti najkasnije
                      {{ until(addDays(date(), -p.service!.leadDays)) }}</strong
                    >
                    za {{ dm(date()) }}</span
                  ></span
                >
                <span class="flex gap-3"
                  ><app-icon name="banknote" [size]="22" class="mt-0.5 text-success-fg" /><span
                    ><strong>Kapara: {{ din(p.deposit.amount) }}</strong> u roku od
                    {{ p.deposit.dueDays }} dana od potvrde; ne vraća se posle
                    {{ dm(addDays(date(), -p.deposit.freeCancelDays)) }}</span
                  ></span
                >
              </div>
            </section>
          </main>

          <aside
            aria-label="Porudžbina"
            class="sticky top-4 hidden w-[380px] shrink-0 desktop:block"
          >
            <div
              class="flex flex-col gap-3.5 rounded-[20px] border border-border bg-surface p-6 shadow-[0_1px_2px_rgb(31_27_24/0.06),0_12px_32px_rgb(31_27_24/0.1)]"
            >
              <span
                ><span class="text-text-muted">od </span
                ><strong class="font-heading text-2xl">{{ din(p.service!.priceFrom) }}</strong
                ><span class="text-text-muted"> {{ p.service!.priceUnit }}</span></span
              >
              <div
                class="flex flex-col rounded-[14px] border-[1.5px] border-border-input px-3.5 py-2 leading-5"
              >
                <span class="text-[13px] font-semibold text-text-muted">DATUM PROSLAVE</span
                ><strong>{{ weekdayDate(date()) }}</strong>
              </div>
              <div class="flex items-center justify-between">
                <span class="font-semibold">Gosti</span>
                <app-counter
                  [value]="guests()"
                  (valueChange)="guests.set($event)"
                  [min]="1"
                  [max]="80"
                />
              </div>
              <div class="flex items-baseline justify-between border-t border-surface-sunken pt-3">
                <strong>Ukupno</strong
                ><strong class="font-heading text-[26px]">{{ din(total()) }}</strong>
              </div>
              <button
                type="button"
                class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
                (click)="send()"
              >
                Pošalji upit
              </button>
              <app-add-to-plan [providerId]="p.id" large class="[&>button]:w-full" />
              <span class="text-center text-caption text-text-secondary"
                >Još ništa ne plaćate. {{ p.name }} potvrđuje porudžbinu i cenu, pa uplaćujete
                kaparu.</span
              >
            </div>
          </aside>
        </div>
      </div>

      <div
        class="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 bg-surface px-4 pt-2.5 pb-[max(18px,env(safe-area-inset-bottom))] shadow-[0_-2px_16px_rgb(31_27_24/0.12)] desktop:hidden"
      >
        <span class="flex flex-1 flex-col leading-5"
          ><strong class="font-heading text-xl">{{ din(total()) }}</strong
          ><span class="text-caption text-text-secondary"
            >{{ shortDate(date()) }} · {{ guests() }} gostiju</span
          ></span
        >
        <app-add-to-plan [providerId]="p.id" large />
        <button
          type="button"
          class="h-14 rounded-[14px] bg-primary-600 px-[22px] text-button font-bold text-white"
          (click)="send()"
        >
          Pošalji upit
        </button>
      </div>
    } @else {
      <div class="mx-auto max-w-[640px] px-4 py-16">
        <app-empty-state
          heading="Ova usluga ne postoji"
          illustration="empty-calendar"
          headingLevel="h2"
          ><a routerLink="/" class="font-semibold">Na početnu</a></app-empty-state
        >
      </div>
    }
  `,
})
export class ServiceProfile {
  readonly slug = input.required<string>();
  readonly datum = input<string>();

  private readonly store = inject(DemoStore);
  protected readonly session = inject(SessionService);
  private readonly search = inject(SearchState);
  private readonly router = inject(Router);

  /** A profile the admin hid is gone from its public address too. */
  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.slug === this.slug() && p.status !== 'paused'),
  );
  protected readonly meta = computed(() => CATEGORY_META[this.provider()?.category ?? 'cake']);
  protected readonly date = linkedSignal(
    () => this.datum() ?? this.search.criteria().date ?? addDays(todayIso(), 7),
  );
  protected readonly packageId = linkedSignal(
    () =>
      this.provider()?.packages.find((p) => p.popular)?.id ??
      this.provider()?.packages[0]?.id ??
      '',
  );
  protected readonly guests = linkedSignal(() => this.search.criteria().kids);

  protected readonly days = computed(() => {
    const p = this.provider();
    if (!p) return [];
    const start = this.date() < addDays(todayIso(), 3) ? todayIso() : addDays(this.date(), -3);
    return Array.from({ length: 10 }, (_, i) => {
      const iso = addDays(start, i);
      const slots = slotsFor(p, iso, this.store.availability());
      const free = slots.filter((s) => s.status === 'free').length;
      return {
        iso,
        weekday: weekdayShort(iso),
        label: formatDayMonth(iso),
        free,
        text: !slots.length
          ? 'ne radimo'
          : free === 0
            ? 'popunjeno'
            : free <= 2
              ? `još ${free}`
              : 'slobodno',
      };
    });
  });
  protected readonly dayInfo = computed(() => {
    const p = this.provider();
    const d = this.days().find((x) => x.iso === this.date());
    if (!p) return undefined;
    return { free: d?.free ?? 0, orderBy: formatUntil(addDays(this.date(), -p.service!.leadDays)) };
  });
  protected readonly total = computed(() => {
    const p = this.provider();
    return p ? quote(p, this.packageId(), this.guests(), 0).total : 0;
  });

  protected din = formatDin;
  protected until = formatUntil;
  protected dm = formatDayMonth;
  protected addDays = addDays;
  protected weekdayDate = formatWeekdayDayMonth;
  protected shortDate = formatShort;
  protected reviews(n: number) {
    return pluralSr(n, { one: 'ocena', few: 'ocene', other: 'ocena' });
  }

  protected send() {
    const p = this.provider();
    if (!p) return;
    const free = slotsFor(p, this.date(), this.store.availability()).find(
      (s) => s.status === 'free',
    );
    this.router.navigate(['/upit', p.slug], {
      queryParams: {
        datum: this.date(),
        termin: free?.start ?? '10:00',
        paket: this.packageId(),
        deca: this.guests(),
        odrasli: 0,
      },
    });
  }
}
