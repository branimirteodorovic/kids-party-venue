import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { InquiriesApi } from '../../../core/api/inquiries-api';
import { Inquiry, CATEGORY_META } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { InquiryStatusBadge } from '../../../shared/domain/inquiry-status-badge/inquiry-status-badge';
import { Field } from '../../../shared/ui/form/field';
import { PhoneInput, isValidPhone } from '../../../shared/ui/form/phone-input';
import { OtpInput, OtpState } from '../../../shared/ui/form/otp-input';
import { Banner } from '../../../shared/ui/feedback/banner';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import {
  daysBetween,
  formatDayLong,
  formatShort,
  formatUntil,
  todayIso,
  dateOf,
  formatClock,
} from '../../../shared/util/dates';
import { partyTitle } from './party-text';
import { JELENA_PHONE } from '../../../demo/seed/inquiries';

interface PartyGroup {
  date: string;
  title: string;
  items: Inquiry[];
}

/** /moje-proslave — every inquiry for the verified phone number, grouped by party. */
@Component({
  selector: 'app-my-parties',
  imports: [RouterLink, Icon, InquiryStatusBadge, Field, PhoneInput, OtpInput, Banner],
  template: `
    @if (phone(); as ph) {
      <div class="mx-auto flex max-w-[760px] flex-col gap-6 px-4 pt-6 pb-16 tablet:px-6">
        <div class="flex flex-col gap-1">
          <h1 class="text-h1">Moje proslave</h1>
          <span class="text-text-secondary">
            za broj +381 {{ ph }} ·
            <button
              type="button"
              class="font-semibold text-primary-600 hover:underline"
              (click)="forget()"
            >
              Nije vaš broj?
            </button>
          </span>
        </div>

        @for (g of upcoming(); track g.date + g.title) {
          <section class="flex flex-col gap-3" [attr.aria-label]="long(g.date)">
            <div class="flex items-baseline justify-between gap-3">
              <h2 class="text-xl first-letter:uppercase">{{ long(g.date) }}</h2>
              <span class="text-caption text-text-muted">{{ inDays(g.date) }}</span>
            </div>
            <div class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
              <span class="bg-surface-muted px-4 py-2.5 font-bold">
                {{ g.title }}
                @if (g.items.length > 1) {
                  <span class="font-normal text-text-muted">
                    · {{ g.items.length }} upita za isti termin</span
                  >
                }
              </span>
              @for (q of g.items; track q.id) {
                <a
                  [routerLink]="['/pracenje', q.token]"
                  class="flex items-start gap-3 border-t border-surface-sunken px-4 py-3.5 text-text no-underline hover:bg-surface-muted hover:text-text"
                >
                  <span class="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span class="flex flex-col leading-5">
                      <strong>{{ providerName(q) }}</strong>
                      <span class="text-caption text-text-muted"
                        >{{ category(q) }} · {{ range(q.start, q.end) }}</span
                      >
                    </span>
                    <app-inquiry-status-badge [status]="q.status" audience="parent" size="sm" />
                    <span class="text-caption text-text-secondary">{{ line(q) }}</span>
                  </span>
                  <app-icon name="chevron-right" [size]="20" class="mt-1 text-text-muted" />
                </a>
              }
            </div>
          </section>
        } @empty {
          <div class="rounded-lg bg-surface-muted px-4 py-6 text-center text-text-secondary">
            Nemate zakazanih proslava.
          </div>
        }

        @if (past().length) {
          <section class="flex flex-col gap-3" aria-labelledby="mp-past">
            <h2 id="mp-past" class="text-xl">Ranije</h2>
            <div class="flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
              @for (q of past(); track q.id; let first = $first) {
                <div
                  class="flex items-center gap-3 px-4 py-3.5"
                  [class.border-t]="!first"
                  [class.border-surface-sunken]="!first"
                >
                  <a
                    [routerLink]="['/pracenje', q.token]"
                    class="flex min-w-0 flex-1 flex-col gap-1 text-text no-underline hover:text-text"
                  >
                    <strong>{{ providerName(q) }}</strong>
                    <span class="text-caption text-text-muted"
                      >{{ short(q.date) }} · {{ title(q) }}</span
                    >
                    <app-inquiry-status-badge [status]="q.status" audience="parent" size="sm" />
                  </a>
                  @if (q.status === 'Completed' && !q.reviewed) {
                    <a
                      [routerLink]="['/ocena', q.token]"
                      class="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md bg-primary-600 px-3.5 font-bold text-white no-underline hover:bg-primary-700 hover:text-white"
                    >
                      <app-icon name="star" [size]="18" />Ostavite recenziju
                    </a>
                  }
                </div>
              }
            </div>
          </section>
        }

        <a
          routerLink="/"
          class="flex h-14 items-center justify-center gap-2 rounded-[14px] border-2 border-primary-200 font-bold text-primary-700 no-underline hover:bg-primary-50"
        >
          <app-icon name="plus" [size]="20" />Planiraj novu proslavu
        </a>
      </div>
    } @else {
      <!-- No valid link: verify the phone -->
      <div class="mx-auto flex max-w-[520px] flex-col gap-5 px-4 pt-8 pb-16">
        <div class="flex flex-col gap-2">
          <h1 class="text-[26px] leading-8">
            {{
              step() === 'phone' ? 'Unesite broj telefona da dobijete link' : 'Unesite kod iz SMS-a'
            }}
          </h1>
          <p class="text-text-secondary">
            @if (step() === 'phone') {
              Moje proslave otvaramo preko broja sa kog ste slali upit — nalog i lozinka ne trebaju.
            } @else {
              Poslali smo 6 cifara na <strong class="text-text">+381 {{ draft() }}</strong
              >.
              <button
                type="button"
                class="font-semibold text-primary-600 hover:underline"
                (click)="step.set('phone')"
              >
                Promeni
              </button>
            }
          </p>
        </div>
        @if (step() === 'phone') {
          <app-field label="Broj mobilnog" for="mp-phone" [error]="phoneError()">
            <app-phone-input inputId="mp-phone" [(value)]="draft" [invalid]="!!phoneError()" />
          </app-field>
          <app-banner tone="info" icon="wand-sparkles" heading="Demo">
            Jelenin broj je {{ demoPhone }}.
            <button
              bannerActions
              type="button"
              class="font-semibold text-primary-600 hover:underline"
              (click)="draft.set(demoPhone)"
            >
              Upiši ga
            </button>
          </app-banner>
          <button
            type="button"
            class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="sendCode()"
          >
            Pošalji mi SMS kod
          </button>
          <section
            class="flex flex-col gap-3 rounded-lg bg-surface-muted p-4"
            aria-labelledby="mp-next"
          >
            <h2 id="mp-next" class="font-sans text-label font-bold">Šta sledi</h2>
            <ol class="flex flex-col gap-2">
              @for (
                t of [
                  'Unesete kod iz SMS-a (6 cifara).',
                  'Otvaramo vam sve proslave za taj broj.',
                  'Ovaj telefon pamtimo 30 dana, pa kod ne treba svaki put.',
                ];
                track t
              ) {
                <li class="flex gap-2.5">
                  <span
                    class="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-600 text-caption font-bold text-white"
                    >{{ $index + 1 }}</span
                  >{{ t }}
                </li>
              }
            </ol>
          </section>
        } @else {
          <app-otp-input [(value)]="code" [state]="codeState()" (completed)="verify($event)" />
          @if (codeState() === 'error') {
            <span class="flex items-start gap-1.5 text-danger-fg" role="alert"
              ><app-icon name="circle-alert" [size]="20" class="mt-0.5" />Kod nije tačan. Proverite
              SMS i pokušajte ponovo.</span
            >
          } @else {
            <span class="text-caption text-text-muted"
              >Demo: bilo kojih 6 cifara prolazi; 000000 pokazuje grešku.</span
            >
          }
        }
      </div>
    }
  `,
})
export class MyParties {
  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(InquiriesApi);

  protected readonly demoPhone = JELENA_PHONE;
  protected readonly step = signal<'phone' | 'code'>('phone');
  protected readonly draft = signal('');
  protected readonly tried = signal(false);
  protected readonly code = signal('');
  protected readonly codeState = signal<OtpState>('idle');
  private readonly otp = viewChild(OtpInput);

  protected readonly phone = computed(() => this.session.session().parentPhone);
  protected readonly phoneError = computed(() =>
    this.tried() && !isValidPhone(this.draft()) ? 'Upišite ceo broj, npr. 64 123 4567.' : null,
  );

  private readonly mine = computed(() => {
    this.store.inquiries();
    const ph = this.phone();
    return ph ? this.api.byPhone(ph) : [];
  });
  private readonly today = todayIso();

  protected readonly upcoming = computed<PartyGroup[]>(() => {
    const groups = new Map<string, PartyGroup>();
    for (const q of this.mine().filter(
      (x) => x.date >= this.today && !['Archived'].includes(x.status),
    )) {
      const key = q.date + '|' + q.childName;
      const g = groups.get(key) ?? {
        date: q.date,
        title: partyTitle(q.childName, q.childAge),
        items: [],
      };
      g.items.push(q);
      groups.set(key, g);
    }
    return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date));
  });

  protected readonly past = computed(() =>
    this.mine()
      .filter((x) => x.date < this.today)
      .sort((a, b) => b.date.localeCompare(a.date)),
  );

  protected long = formatDayLong;
  protected short = formatShort;
  protected range = formatTimeRange;

  protected inDays(date: string) {
    const d = daysBetween(this.today, date);
    return d === 0 ? 'danas' : d === 1 ? 'sutra' : `za ${d} dana`;
  }

  protected title(q: Inquiry) {
    return partyTitle(q.childName, q.childAge);
  }

  protected providerName(q: Inquiry) {
    return this.store.providers().find((p) => p.id === q.providerId)?.name ?? '';
  }

  protected category(q: Inquiry) {
    const p = this.store.providers().find((x) => x.id === q.providerId);
    return p ? CATEGORY_META[p.category].label : '';
  }

  protected line(q: Inquiry): string {
    const p = this.store.providers().find((x) => x.id === q.providerId);
    switch (q.status) {
      case 'New':
      case 'Seen':
        return `Čekamo odgovor — obično za ${p?.responseHours ?? 3} sata.`;
      case 'AwaitingDeposit':
        return q.depositDueAt
          ? `Uplatite ${formatDin(q.deposit)} ${formatUntil(dateOf(q.depositDueAt))} u ${formatClock(q.depositDueAt)}.`
          : `Uplatite kaparu od ${formatDin(q.deposit)}.`;
      case 'DepositPaid':
        return `Kapara je primljena. Ostatak ${formatDin(q.total - q.deposit)} na dan proslave.`;
      case 'PaidInFull':
        return 'Sve je plaćeno.';
      case 'Declined':
        return q.declineReason ?? 'Termin je bio zauzet.';
      case 'Expired':
        return 'Vlasnik nije odgovorio na vreme.';
      default:
        return '';
    }
  }

  protected sendCode() {
    this.tried.set(true);
    if (!isValidPhone(this.draft())) return;
    this.step.set('code');
    setTimeout(() => this.otp()?.focus(), 50);
  }

  protected verify(code: string) {
    if (code === '000000') {
      this.codeState.set('error');
      return;
    }
    this.codeState.set('success');
    setTimeout(() => this.session.verifyParentPhone(this.draft()), 400);
  }

  protected forget() {
    this.store.update((s) => {
      s.session.parentPhone = undefined;
    });
    this.step.set('phone');
    this.code.set('');
    this.codeState.set('idle');
  }
}
