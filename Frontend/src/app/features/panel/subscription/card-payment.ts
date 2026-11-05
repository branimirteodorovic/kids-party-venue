import { Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PLAN_LABEL, PLAN_PRICE, SubscriptionApi } from '../../../core/api/subscription-api';
import { PlanId } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { Toggle } from '../../../shared/ui/form/toggle';
import { Banner } from '../../../shared/ui/feedback/banner';
import { Illustration } from '../../../shared/ui/feedback/illustration';
import { formatDin } from '../../../shared/util/format';
import { addDays, formatDayMonthGenitive, formatShort, todayIso } from '../../../shared/util/dates';

type Stage = 'plan' | 'card' | 'done' | 'failed';

/** /panel/pretplata/kartica — choose a plan, pay on the processor's form, see the result. */
@Component({
  selector: 'app-card-payment',
  imports: [RouterLink, Icon, Toggle, Banner, Illustration],
  template: `
    <div class="mx-auto flex max-w-[560px] flex-col gap-5 px-4 pt-5 pb-32 desktop:pt-8">
      @switch (stage()) {
        @case ('plan') {
          <a
            routerLink="/panel/pretplata"
            class="inline-flex items-center gap-1 self-start font-semibold"
            ><app-icon name="chevron-left" [size]="18" />Pretplata</a
          >
          <h1 class="text-[28px]">Plati karticom</h1>
          <section class="flex flex-col gap-2">
            <span class="font-semibold">Plan</span>
            @for (pl of plans; track pl.id) {
              @let on = planId() === pl.id;
              <button
                type="button"
                class="flex items-start gap-3 rounded-lg p-4 text-left"
                [class]="
                  on
                    ? 'border-[2.5px] border-primary-600 bg-primary-50'
                    : 'border-[1.5px] border-border-strong bg-surface'
                "
                (click)="planId.set(pl.id)"
              >
                <span
                  class="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2"
                  [class]="on ? 'border-primary-600' : 'border-border-input'"
                >
                  @if (on) {
                    <span class="size-3 rounded-full bg-primary-600"></span>
                  }
                </span>
                <span class="flex flex-col"
                  ><strong>{{ label[pl.id] }} — {{ din(price[pl.id]) }}</strong
                  ><span class="text-caption text-text-muted">{{ pl.note }}</span></span
                >
              </button>
            }
          </section>
          <section class="flex flex-col gap-2 rounded-lg bg-surface-muted p-4">
            <span class="font-semibold">Šta plaćate</span>
            <div class="flex items-baseline justify-between">
              <span>Danas</span
              ><strong class="font-heading text-2xl">{{ din(price[planId()]) }}</strong>
            </div>
            <span class="text-caption text-text-secondary"
              >{{ label[planId()] }} — nastavlja se na sadašnji period do
              {{ short(sub().until) }}</span
            >
          </section>
          <div class="rounded-lg border border-border bg-surface px-4">
            <app-toggle
              [(checked)]="autoRenew"
              [onText]="
                'Sledeće plaćanje: ' +
                nextDate() +
                ' · ' +
                din(price[planId()]) +
                '. SMS podsetnik 3 dana pre.'
              "
              offText="Isključeno — plaćate ručno kad stigne faktura."
            >
              <strong>Automatsko produženje</strong>
            </app-toggle>
          </div>
          <span class="text-caption text-text-muted"
            >Isključujete jednim dodirom na stranici Pretplata — novac za tekući period se ne vraća,
            ali ništa novo se ne naplaćuje.</span
          >
          <button
            type="button"
            class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="stage.set('card')"
          >
            Nastavi na plaćanje
          </button>
          <a routerLink="/panel/pretplata" class="self-center font-semibold"
            >Plati uplatom na račun</a
          >
        }
        @case ('card') {
          <div class="flex flex-col gap-1 rounded-lg bg-surface-muted p-4">
            <span class="flex items-baseline justify-between"
              ><strong>{{ label[planId()] }}</strong
              ><strong class="font-heading text-xl">{{ din(price[planId()]) }}</strong></span
            >
            <span class="text-caption text-text-secondary"
              >Automatsko produženje:
              {{ autoRenew() ? 'uključeno · sledeće ' + nextDate() : 'isključeno' }}</span
            >
          </div>
          <form
            class="flex flex-col gap-4 rounded-lg border-2 border-border-strong bg-surface p-5"
            (submit)="pay($event)"
          >
            <div class="flex items-center justify-between">
              <span class="flex items-center gap-1.5 text-caption font-semibold text-text-secondary"
                ><app-icon name="lock" [size]="16" />Obrazac procesora plaćanja · bezbedna
                veza</span
              >
              <span
                class="rounded-[6px] bg-info-fg px-2 py-0.5 text-[13px] font-extrabold text-white"
                >VISA</span
              >
            </div>
            <label class="flex flex-col gap-1.5"
              ><span class="font-semibold">Broj kartice</span>
              <input
                class="h-14 rounded-md border-[1.5px] border-border-input px-4 text-body-lg tracking-wider tabular-nums"
                inputmode="numeric"
                autocomplete="off"
                [value]="number()"
                (input)="number.set($any($event.target).value)"
              />
            </label>
            <div class="grid grid-cols-2 gap-3">
              <label class="flex flex-col gap-1.5"
                ><span class="font-semibold">Ističe</span
                ><input
                  class="h-14 rounded-md border-[1.5px] border-border-input px-4 tabular-nums"
                  autocomplete="off"
                  [value]="expires()"
                  (input)="expires.set($any($event.target).value)"
              /></label>
              <label class="flex flex-col gap-1.5"
                ><span class="font-semibold">CVC</span
                ><input
                  class="h-14 rounded-md border-[1.5px] border-border-input px-4 tabular-nums"
                  autocomplete="off"
                  value="123"
              /></label>
            </div>
            <label class="flex flex-col gap-1.5"
              ><span class="font-semibold">Ime na kartici</span
              ><input
                class="h-14 rounded-md border-[1.5px] border-border-input px-4"
                autocomplete="off"
                value="Marija Petrović"
            /></label>
            <button
              type="submit"
              class="flex h-14 items-center justify-center gap-2 rounded-[14px] bg-ink text-button font-bold text-white hover:bg-ink-soft"
              [disabled]="paying()"
            >
              @if (paying()) {
                <app-icon name="loader-circle" [size]="20" class="animate-spin" />Obrađujemo…
              } @else {
                Plati {{ rsd() }} RSD
              }
            </button>
            <span class="text-caption text-text-muted"
              >Banka može tražiti potvrdu u svojoj aplikaciji.</span
            >
          </form>
          <app-banner tone="info" icon="wand-sparkles" heading="Demo"
            >Upisana je test kartica. Kartica koja se završava na 0002 pokazuje odbijeno
            plaćanje.</app-banner
          >
          <span class="flex gap-2 text-caption text-text-secondary"
            ><app-icon name="shield-check" [size]="18" class="mt-0.5" />Karticu unosite direktno kod
            procesora plaćanja. Slavljenik.rs ne vidi i ne čuva broj kartice.</span
          >
          <button
            type="button"
            class="h-12 font-semibold text-text-secondary"
            (click)="stage.set('plan')"
          >
            Odustani
          </button>
        }
        @case ('done') {
          <div
            class="flex flex-col items-center gap-3 rounded-lg bg-success-bg px-4 py-8 text-center"
          >
            <app-illustration name="success" />
            <h1 class="text-h1">Plaćeno {{ din(price[planId()]) }}</h1>
            <p class="text-text-secondary">Pro važi do {{ genitive(sub().until) }}.</p>
          </div>
          <div class="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
            <span class="rounded-[6px] bg-info-fg px-2 py-0.5 text-[13px] font-extrabold text-white"
              >VISA</span
            >
            <span>Visa •••• {{ sub().card?.last4 }} · ističe {{ sub().card?.expires }}</span>
          </div>
          <span
            >Automatsko produženje je <strong>{{ autoRenew() ? 'uključeno' : 'isključeno' }}</strong
            >.</span
          >
          <span class="text-text-secondary">Faktura je poslata na mejl.</span>
          <a
            routerLink="/panel/pretplata"
            class="flex h-14 items-center justify-center rounded-[14px] bg-primary-600 font-bold text-white no-underline hover:text-white"
            >Nazad na pretplatu</a
          >
        }
        @case ('failed') {
          <div
            class="flex flex-col items-center gap-3 rounded-lg bg-danger-bg px-4 py-8 text-center"
          >
            <span
              class="flex size-16 items-center justify-center rounded-full bg-white text-danger-fg"
              ><app-icon name="circle-x" [size]="36"
            /></span>
            <h1 class="text-h1">Plaćanje nije prošlo</h1>
            <p class="text-text-secondary">
              Banka je odbila karticu — najčešće zbog limita ili stanja. Ništa nije naplaćeno.
            </p>
          </div>
          <app-banner tone="info"
            >Pretplata i dalje važi do {{ short(sub().until) }} Imate vremena.</app-banner
          >
          <button
            type="button"
            class="h-14 rounded-[14px] bg-primary-600 font-bold text-white"
            (click)="stage.set('card')"
          >
            Pokušaj ponovo
          </button>
          <button
            type="button"
            class="h-14 rounded-[14px] border-2 border-primary-200 font-bold text-primary-700"
            (click)="number.set('4242 4242 4242 4242'); stage.set('card')"
          >
            Druga kartica
          </button>
          <a routerLink="/panel/pretplata" class="self-center font-semibold"
            >Plati uplatom na račun</a
          >
        }
      }
    </div>
  `,
})
export class CardPayment {
  readonly plan = input<PlanId>();

  private readonly api = inject(SubscriptionApi);

  protected readonly sub = this.api.current;
  protected readonly stage = signal<Stage>('plan');
  protected readonly planId = linkedSignal<PlanId>(
    () => this.plan() ?? (this.sub().plan === 'pro-yearly' ? 'pro-yearly' : 'pro-monthly'),
  );
  protected readonly autoRenew = signal(true);
  protected readonly number = signal('4242 4242 4242 4242');
  protected readonly expires = signal('08/28');
  protected readonly paying = signal(false);
  protected readonly plans: { id: PlanId; note: string }[] = [
    { id: 'pro-monthly', note: 'Plaćate svakog meseca. Otkazujete kad hoćete.' },
    { id: 'pro-yearly', note: 'Jedno plaćanje za 12 meseci — dva meseca gratis.' },
  ];

  protected readonly nextDate = computed(() => {
    const from = this.sub().until > todayIso() ? this.sub().until : todayIso();
    return formatShort(addDays(from, this.planId() === 'pro-yearly' ? 365 : 31));
  });

  constructor() {
    effect(() => {
      this.stage();
      window.scrollTo({ top: 0 });
    });
  }

  protected readonly rsd = computed(() => PLAN_PRICE[this.planId()].toLocaleString('de-DE'));

  protected din = formatDin;
  protected short = formatShort;
  protected genitive = formatDayMonthGenitive;
  protected label = PLAN_LABEL;
  protected price = PLAN_PRICE;

  protected async pay(event: Event) {
    event.preventDefault();
    this.paying.set(true);
    const result = await this.api.payByCard(this.planId(), {
      number: this.number(),
      expires: this.expires(),
    });
    this.paying.set(false);
    if (result.ok) {
      if (!this.autoRenew()) this.api.setAutoRenew(false);
      this.stage.set('done');
    } else {
      this.stage.set('failed');
    }
  }
}
