import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OffersApi, OwnerOffer } from '../../../core/api/offers-api';
import { Offer, Provider } from '../../../core/models';
import { benefitLabel, benefitText, periodText, scopeText } from '../../../core/domain/offers';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, OfferBadge } from '../../../shared/ui/badge/badge';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { pluralSr } from '../../../shared/util/format';
import { dateOf, formatDayMonth, formatShort, todayIso } from '../../../shared/util/dates';
import {
  ADMIN_PAGE,
  AdminHeader,
  AdminTabs,
  BTN_QUIET,
  BTN_SECONDARY,
  CARD,
  ChoiceChip,
  INPUT,
  TabOption,
} from '../shared/admin-ui';

type Tab = 'active' | 'ended';
type Row = OwnerOffer & { provider?: Provider };

const REASONS = [
  'Obmanjujuća cena',
  'Ponuda nije tačna',
  'Na zahtev ponuđača',
  'Kršenje pravila portala',
];
const OFFER_FORMS = { one: 'aktivna ponuda', few: 'aktivne ponude', other: 'aktivnih ponuda' };
const VENUE_FORMS = { one: 'prostor', few: 'prostora', other: 'prostora' };

/** /admin/ponude — every running offer on the portal; the team can take one down with a reason. */
@Component({
  selector: 'app-admin-offers',
  imports: [RouterLink, Icon, Badge, OfferBadge, Sheet, AdminHeader, AdminTabs, ChoiceChip],
  template: `
    <div [class]="page" class="max-w-[1100px]!">
      <app-admin-header heading="Ponude" [sub]="sub()" />
      <app-admin-tabs [tabs]="tabs()" [(selected)]="tab" label="Ponude" />

      <ul class="grid gap-3 desktop:grid-cols-2">
        @for (r of list(); track r.offer.id) {
          <li [class]="card" class="flex flex-col gap-2.5 p-4">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <span class="flex flex-col leading-5">
                <a
                  [routerLink]="['/admin/ponudjaci', r.offer.providerId]"
                  class="font-bold text-text no-underline hover:text-primary-700"
                  >{{ r.provider?.name ?? r.offer.providerId }}</a
                >
                <span class="text-[13px] text-text-muted"
                  >{{ r.provider?.area }} · od {{ dm(r.offer.createdAt) }}</span
                >
              </span>
              <app-offer-badge [kind]="r.offer.kind" [label]="label(r.offer)" />
            </div>
            <strong class="text-body-lg">{{
              r.offer.kind === 'lastMinute' ? 'Last minute' : r.offer.title
            }}</strong>
            <span class="text-text-secondary">{{ text(r) }}</span>
            @if (r.offer.kind === 'special') {
              <span class="flex flex-wrap items-center gap-2 text-[14px] text-text-muted"
                >{{ scope(r) }} · {{ period(r.offer) }}
                @if (r.state === 'scheduled') {
                  <app-badge size="sm" tone="info">Još ne važi</app-badge>
                }
              </span>
            } @else if (r.state !== 'ended') {
              <ul class="flex flex-wrap gap-1.5">
                @for (s of r.openSlots; track s.date + s.start) {
                  <li
                    class="inline-flex h-8 items-center rounded-md bg-accent-50 px-2.5 text-[14px] font-semibold text-accent-800 tabular-nums"
                  >
                    {{ short(s.date) }} · {{ s.start }}
                  </li>
                }
              </ul>
            }
            @if (r.state === 'ended') {
              <span class="text-[14px] text-text-secondary">{{ endedText(r.offer) }}</span>
            } @else {
              <div class="flex flex-wrap gap-2 pt-1">
                <a
                  [routerLink]="['/prostor', r.provider?.slug]"
                  [class]="btnSecondary"
                  class="h-10!"
                  ><app-icon name="eye" [size]="18" />Na profilu</a
                >
                <button
                  type="button"
                  [class]="btnQuiet"
                  class="h-10! text-danger-fg!"
                  (click)="askRemove(r.offer)"
                >
                  <app-icon name="trash" [size]="18" />Ukloni
                </button>
              </div>
            }
          </li>
        } @empty {
          <li class="py-10 text-center text-text-secondary desktop:col-span-2">
            {{ tab() === 'active' ? 'Trenutno nema aktivnih ponuda.' : 'Nema završenih ponuda.' }}
          </li>
        }
      </ul>
    </div>

    <app-sheet [(open)]="removing" heading="Ukloni ponudu — razlog" variant="bottom">
      <div class="flex flex-col gap-3">
        @if (target(); as o) {
          <p>
            <strong>{{ providerName(o) }}</strong> ·
            {{ o.kind === 'lastMinute' ? 'Last minute' : '„' + o.title + '“' }} ({{ label(o) }})
          </p>
        }
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Razlog">
          @for (r of reasons; track r) {
            <app-choice-chip [selected]="reason() === r" (click)="reason.set(r)">{{
              r
            }}</app-choice-chip>
          }
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="font-semibold"
            >Poruka ponuđaču <span class="font-normal text-text-muted">nije obavezno</span></span
          >
          <input
            [class]="input"
            placeholder="npr. Popust mora važiti na cenu koja je objavljena"
            [value]="comment()"
            (input)="comment.set($any($event.target).value)"
          />
        </label>
        <p class="text-text-secondary">
          Roditelji ponudu više ne vide. Vlasnik dobija obaveštenje sa razlogom. Upiti koji su već
          poslati zadržavaju svoju cenu.
        </p>
      </div>
      <ng-container sheetFooter>
        <button
          type="button"
          [class]="btnSecondary"
          class="h-12! flex-1"
          (click)="removing.set(false)"
        >
          Odustani
        </button>
        <button
          type="button"
          class="h-12 flex-1 rounded-[12px] bg-danger-fg font-bold text-white hover:bg-danger-hover"
          (click)="remove()"
        >
          Ukloni ponudu
        </button>
      </ng-container>
    </app-sheet>
  `,
})
export class AdminOffers {
  private readonly api = inject(OffersApi);
  private readonly toast = inject(ToastService);
  private readonly today = todayIso();

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly input = INPUT;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly btnQuiet = BTN_QUIET;
  protected readonly reasons = REASONS;
  protected readonly short = formatShort;

  protected readonly tab = signal<Tab>('active');
  protected readonly removing = signal(false);
  protected readonly target = signal<Offer | undefined>(undefined);
  protected readonly reason = signal(REASONS[0]);
  protected readonly comment = signal('');

  private readonly rows = computed(() => this.api.all());
  private readonly active = computed(() => this.rows().filter((r) => r.state !== 'ended'));
  private readonly ended = computed(() => this.rows().filter((r) => r.state === 'ended'));

  protected readonly tabs = computed<TabOption<Tab>[]>(() => [
    { id: 'active', label: 'Aktivne', count: this.active().length },
    { id: 'ended', label: 'Završene', count: this.ended().length },
  ]);
  protected readonly sub = computed(() => {
    const n = this.active().length;
    const venues = new Set(this.active().map((r) => r.offer.providerId)).size;
    return n
      ? `${pluralSr(n, OFFER_FORMS)} · ${pluralSr(venues, VENUE_FORMS)} · samo Pro planovi`
      : 'nema aktivnih ponuda';
  });
  protected readonly list = computed(() =>
    this.tab() === 'active' ? this.active() : this.ended(),
  );

  protected label(o: Offer) {
    return benefitLabel(o.benefit);
  }
  protected text(r: Row) {
    return r.provider ? benefitText(r.offer.benefit, r.provider) : '';
  }
  protected scope(r: Row) {
    return r.provider ? scopeText(r.offer, r.provider) : '';
  }
  protected period(o: Offer) {
    return periodText(o, this.today);
  }
  protected dm(timestamp: string) {
    return formatDayMonth(dateOf(timestamp));
  }
  protected providerName(o: Offer) {
    return this.rows().find((r) => r.offer.id === o.id)?.provider?.name ?? '';
  }

  protected endedText(o: Offer): string {
    if (o.endedAt) {
      const who = o.endedBy === 'admin' ? 'Uklonio tim portala' : 'Završio vlasnik';
      return `${who} ${this.dm(o.endedAt)}${o.endReason ? ' · ' + o.endReason : ''}`;
    }
    return o.kind === 'lastMinute' ? 'Termini su prošli ili su zauzeti' : 'Period je istekao';
  }

  protected askRemove(o: Offer) {
    this.target.set(o);
    this.reason.set(REASONS[0]);
    this.comment.set('');
    this.removing.set(true);
  }

  protected async remove() {
    const o = this.target();
    if (!o) return;
    const before = structuredClone(o);
    const note = this.comment().trim();
    this.removing.set(false);
    await this.api.end(o.id, 'admin', note ? `${this.reason()}: ${note}` : this.reason());
    this.toast.show(`Ponuda je uklonjena: ${this.reason().toLowerCase()}.`, {
      undo: () => this.api.restore(before),
    });
  }
}
