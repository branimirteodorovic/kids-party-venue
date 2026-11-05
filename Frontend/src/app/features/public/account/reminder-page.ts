import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AccountApi, reminderBirthday, reminderDate } from '../../../core/api/account-api';
import { SearchState } from '../search/search-state';
import { slotsFor } from '../../../core/domain/availability';
import { Icon } from '../../../shared/ui/icon/icon';
import { Counter } from '../../../shared/ui/form/counter';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { LogoMark } from '../../../shared/ui/logo/logo';
import { ToastService } from '../../../shared/ui/feedback/toast';
import {
  addDays,
  formatDayLong,
  formatFull,
  formatShort,
  weekday,
} from '../../../shared/util/dates';
import { InquiryStatus } from '../../../shared/domain/inquiry-status';

/** Parties that didn't happen don't count as "last year". */
const GONE: InquiryStatus[] = [
  'Declined',
  'Expired',
  'Archived',
  'CancelledRefunded',
  'CancelledForfeited',
];
import { possessive } from '../tracking/party-text';

/** The child, their next birthday, and last year's party, for both reminder screens. */
function useReminder() {
  const store = inject(DemoStore);
  const account = inject(AccountApi);
  return { store, account };
}

/** /podsetnik/:child — opened from the reminder email: pick the day, search, or book last year's place. */
@Component({
  selector: 'app-reminder-page',
  imports: [RouterLink, Icon, Counter, EmptyState],
  template: `
    <div class="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 pt-5 pb-16 desktop:pt-10">
      @if (!childProfile()) {
        <app-empty-state
          class="mt-8"
          icon="bell"
          heading="Podsetnik nije pronađen"
          message="Podsetnike vidite i menjate u svom nalogu."
        >
          <a routerLink="/nalog" class="font-bold">Moj nalog</a>
        </app-empty-state>
      } @else {
        @let k = childProfile()!;
        @let b = birthday()!;
        <section class="flex flex-col gap-2 rounded-lg bg-primary-50 p-4">
          <span class="inline-flex items-center gap-1.5 text-sm font-bold text-primary-700"
            ><app-icon name="bell" [size]="16" />Podsetnik</span
          >
          <h1 class="text-[24px] leading-8">{{ owner() }} rođendan je za dva meseca</h1>
          <p class="text-ink-soft">
            {{ k.name }} puni {{ b.turns }} — {{ full(b.date) }} Želite li da rezervišete?
          </p>
        </section>

        <fieldset class="flex flex-col gap-2">
          <legend class="mb-2 font-bold">Kada slavite?</legend>
          @for (o of options(); track o.date) {
            <button
              type="button"
              class="flex min-h-14 items-center justify-between gap-3 rounded-[14px] px-4 text-left"
              [class]="
                day() === o.date
                  ? 'border-2 border-primary-600 bg-primary-50'
                  : 'border-[1.5px] border-border-input bg-surface'
              "
              [attr.aria-pressed]="day() === o.date"
              (click)="day.set(o.date)"
            >
              <span
                ><strong>{{ short(o.date) }}</strong>
                <span class="text-text-secondary">{{ o.note }}</span></span
              >
              @if (day() === o.date) {
                <app-icon name="check" [size]="20" class="text-primary-600" />
              }
            </button>
          }
        </fieldset>

        <div
          class="flex items-center justify-between gap-3 rounded-[14px] bg-surface-muted px-4 py-3"
        >
          <span class="leading-5"
            ><strong>{{ kids() }} dece</strong>
            @if (last()) {
              <span class="text-text-secondary"> kao prošle godine</span>
            }
          </span>
          <app-counter
            [(value)]="kids"
            [min]="1"
            [max]="60"
            decreaseLabel="Manje dece"
            increaseLabel="Više dece"
          />
        </div>

        <button
          type="button"
          class="flex h-14 items-center justify-center gap-2 rounded-[14px] bg-primary-600 text-lg font-bold text-white hover:bg-primary-700"
          (click)="search()"
        >
          <app-icon name="search" [size]="20" />Pretraži za taj datum
        </button>

        @if (last(); as l) {
          <section class="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
            <span class="text-sm font-semibold text-text-secondary">Prošle godine</span>
            <div class="flex items-center justify-between gap-3">
              <span class="leading-5"
                ><strong>{{ l.venue.name }}</strong
                ><br /><span
                  class="text-sm"
                  [class]="lastFree() ? 'font-bold text-success-fg' : 'text-text-secondary'"
                  >{{ short(day()) }} u {{ l.inquiry.start }} ·
                  {{ lastFree() ? 'slobodno' : 'zauzeto' }}</span
                ></span
              >
              <a
                [routerLink]="['/prostor', l.venue.slug]"
                [queryParams]="{
                  datum: day(),
                  termin: lastFree() ? l.inquiry.start : null,
                  deca: kids(),
                }"
                class="inline-flex h-11 items-center rounded-[12px] border-[1.5px] border-primary-200 px-4 font-bold text-primary-800 no-underline hover:bg-primary-50 hover:text-primary-800"
                >Ponovi</a
              >
            </div>
          </section>
        }

        <div class="flex flex-col gap-1 pt-2">
          <button
            type="button"
            class="h-12 self-start rounded-[12px] px-2 font-bold text-primary-700 hover:bg-primary-50"
            (click)="later()"
          >
            Podseti me za mesec dana
          </button>
          <button
            type="button"
            class="h-12 self-start rounded-[12px] px-2 font-semibold text-text-secondary hover:bg-surface-muted"
            (click)="off()"
          >
            Isključi podsetnike za {{ accusative() }}
          </button>
        </div>
      }
    </div>
  `,
})
export class ReminderPage {
  readonly child = input.required<string>();

  private readonly r = useReminder();
  private readonly searchState = inject(SearchState);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly childProfile = computed(() =>
    this.r.account.account()?.kids.find((k) => k.id === this.child()),
  );
  protected readonly birthday = computed(() => {
    const k = this.childProfile();
    return k ? reminderBirthday(k, this.r.account.parties()) : undefined;
  });
  protected readonly owner = computed(() => possessive(this.childProfile()?.name ?? ''));
  protected readonly accusative = computed(() => {
    const n = this.childProfile()?.name ?? '';
    return /a$/.test(n) ? n.slice(0, -1) + 'u' : n + 'a';
  });

  protected readonly options = computed(() => {
    const b = this.birthday();
    if (!b) return [];
    const list = [{ date: b.date, note: 'na sam dan' }];
    // The two weekend days closest to the birthday.
    for (const offset of [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6]) {
      const d = addDays(b.date, offset);
      if (weekday(d) >= 5 && list.length < 3) list.push({ date: d, note: 'posle podne' });
    }
    return list.sort((x, y) => x.date.localeCompare(y.date));
  });
  /** On the day when it's a weekend, otherwise the closest Saturday. */
  protected readonly day = linkedSignal(() => {
    const b = this.birthday();
    if (!b) return '';
    if (weekday(b.date) >= 5) return b.date;
    return this.options().find((o) => weekday(o.date) === 5)?.date ?? b.date;
  });

  /** Last party for this child through Slavljenik.rs. */
  protected readonly last = computed(() => {
    const k = this.childProfile();
    if (!k) return undefined;
    const q = this.r.account
      .parties()
      .filter((x) => x.childName === k.name && !GONE.includes(x.status))
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    const venue = this.r.store.providers().find((p) => p.id === q?.providerId);
    return q && venue && venue.category === 'venue' ? { inquiry: q, venue } : undefined;
  });
  protected readonly kids = linkedSignal(() => this.last()?.inquiry.kids ?? 15);
  protected readonly lastFree = computed(() => {
    const l = this.last();
    if (!l || !this.day()) return false;
    return slotsFor(l.venue, this.day(), this.r.store.availability()).some(
      (s) => s.start === l.inquiry.start && s.status === 'free',
    );
  });

  protected short = formatShort;
  protected full = (iso: string) => formatFull(iso);

  protected search() {
    const d = this.day();
    this.searchState.update({
      date: d,
      kids: this.kids(),
      time: d === this.birthday()?.date ? 'any' : 'afternoon',
    });
    this.router.navigate(['/pretraga']);
  }

  protected later() {
    this.toast.show('Važi — podsetićemo vas ponovo za mesec dana.');
  }

  protected off() {
    this.r.account.setReminders(false);
    this.toast.show(`Podsetnici za ${this.accusative()} su isključeni.`);
  }
}

/** /podsetnik/:child/obavestenje — demo: how the reminder looks on the phone's lock screen. */
@Component({
  selector: 'app-reminder-notification',
  imports: [RouterLink, LogoMark],
  template: `
    <div
      class="flex min-h-dvh flex-col items-center bg-[linear-gradient(160deg,#2A1C5C,#5B3CC4_55%,#FF8A4C)] px-4 pt-16 pb-10 text-white"
    >
      @if (profile(); as k) {
        <span class="text-lg font-semibold opacity-90">{{ day() }}</span>
        <span class="font-heading text-[72px] leading-[80px] font-extrabold">10:00</span>
        <a
          [routerLink]="['/podsetnik', k.id]"
          class="mt-10 flex w-full max-w-[380px] gap-3 rounded-[20px] bg-white/85 p-3.5 text-ink no-underline shadow-window backdrop-blur hover:text-ink"
        >
          <app-logo-mark [size]="36" class="shrink-0" />
          <span class="flex flex-col leading-5"
            ><span class="flex justify-between gap-2 text-[13px] text-text-secondary"
              ><span>Slavljenik.rs</span><span>sada</span></span
            ><strong class="mt-0.5">{{ title() }}</strong
            ><span class="text-[15px]">Želite li da rezervišete? Subote se brzo pune.</span></span
          >
        </a>
        <span class="mt-auto text-sm opacity-80">Demo: dodirnite obaveštenje</span>
      } @else {
        <p class="mt-20 text-center">
          Za demo prvo napravite nalog.
          <a routerLink="/nalog" class="font-bold text-white underline">Moj nalog</a>
        </p>
      }
    </div>
  `,
})
export class ReminderNotification {
  readonly child = input.required<string>();

  private readonly r = useReminder();
  protected readonly profile = computed(() =>
    this.r.account.account()?.kids.find((k) => k.id === this.child()),
  );
  protected readonly day = computed(() => {
    const k = this.profile();
    return k ? formatDayLong(reminderDate(reminderBirthday(k, this.r.account.parties()).date)) : '';
  });
  protected readonly title = computed(
    () => `${possessive(this.profile()?.name ?? '')} rođendan je za dva meseca`,
  );
}
