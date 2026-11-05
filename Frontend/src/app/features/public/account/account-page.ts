import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AccountApi, nextBirthday } from '../../../core/api/account-api';
import { CATEGORY_META, ChildProfile, Inquiry, Provider } from '../../../core/models';
import { AccountOffer } from './account-offer';
import { Icon } from '../../../shared/ui/icon/icon';
import { Toggle } from '../../../shared/ui/form/toggle';
import { Sheet, ConfirmDialog } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { addDays, formatDayMonthGenitive, formatShort, todayIso } from '../../../shared/util/dates';
import { partyTitle } from '../tracking/party-text';

/** /nalog — the parent's account: children, favorites, past parties and reminders. */
@Component({
  selector: 'app-account-page',
  imports: [RouterLink, AccountOffer, Icon, Toggle, Sheet, ConfirmDialog],
  template: `
    <div
      class="mx-auto flex w-full max-w-[1040px] flex-col gap-5 px-4 pt-5 pb-16 tablet:px-6 desktop:pt-10"
    >
      <h1 class="text-[28px] leading-9 desktop:text-[36px] desktop:leading-[44px]">Moj nalog</h1>
      @if (account(); as a) {
        <div class="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] desktop:items-start">
          <div class="flex flex-col gap-5">
            <section class="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
              <span
                class="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-100 font-heading text-2xl font-extrabold text-primary-800"
                >{{ a.name[0] }}</span
              >
              <span class="flex min-w-0 flex-1 flex-col leading-6"
                ><strong class="text-lg">{{ a.name }}</strong
                ><span class="truncate text-text-secondary"
                  >{{ a.email }} ·
                  {{ a.via === 'google' ? 'prijava preko Google-a' : 'prijava linkom' }}</span
                ></span
              >
              <button
                type="button"
                class="h-10 shrink-0 rounded-[10px] px-2 font-semibold text-text-secondary hover:bg-surface-muted"
                (click)="signOut()"
              >
                Odjavi se
              </button>
            </section>

            <section class="flex flex-col gap-2" aria-labelledby="acc-kids">
              <div class="flex items-center justify-between">
                <h2 id="acc-kids" class="text-xl">Deca</h2>
                <button
                  type="button"
                  class="inline-flex h-10 items-center gap-1 rounded-[10px] px-2 font-bold text-primary-700 hover:bg-primary-50"
                  (click)="addOpen.set(true)"
                >
                  <app-icon name="plus" [size]="16" />Dodaj
                </button>
              </div>
              @for (k of a.kids; track k.id) {
                <div
                  class="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3"
                >
                  <span
                    class="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-100 font-bold text-accent-800"
                    >{{ k.name[0] }}</span
                  >
                  <span class="flex flex-1 flex-col leading-5"
                    ><strong>{{ k.name }}</strong
                    ><span class="text-sm text-text-secondary">{{ kidLine(k) }}</span></span
                  >
                  <a
                    [routerLink]="['/podsetnik', k.id]"
                    class="inline-flex h-10 items-center rounded-[10px] px-2 text-sm font-bold text-primary-700 no-underline hover:bg-primary-50"
                    >Podsetnik</a
                  >
                  <button
                    type="button"
                    class="flex size-10 items-center justify-center rounded-full text-text-muted hover:bg-surface-muted hover:text-danger-fg"
                    [attr.aria-label]="'Obriši ' + k.name"
                    (click)="removeKid(k)"
                  >
                    <app-icon name="trash" [size]="18" />
                  </button>
                </div>
              } @empty {
                <p class="rounded-lg bg-surface-muted p-4 text-text-secondary">
                  Dodajte dete da vam javimo pred rođendan.
                </p>
              }
              <p class="flex gap-2 text-sm text-text-secondary">
                <app-icon name="shield-check" [size]="16" class="mt-0.5 shrink-0" />Čuvamo samo ime
                i dan rođenja — bez prezimena, slika ili vrtića. Koristimo ih samo za podsetnik i
                predlog za uzrast. Ponuđači ih ne vide. Brišete jednim dodirom.
              </p>
            </section>

            <section
              class="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4"
              aria-labelledby="acc-rem"
            >
              <h2 id="acc-rem" class="mb-1 text-xl">Podsetnici</h2>
              <app-toggle
                [checked]="a.reminders"
                (checkedChange)="setReminders($event)"
                onText="email · jedna poruka po detetu"
                offText="Isključeno"
                >Dva meseca pre rođendana</app-toggle
              >
              <app-toggle [checked]="a.news" (checkedChange)="setNews($event)"
                >Ponude i novosti</app-toggle
              >
            </section>
          </div>

          <div class="flex flex-col gap-5">
            <section class="flex flex-col gap-2" aria-labelledby="acc-fav">
              <h2 id="acc-fav" class="text-xl">Omiljeni</h2>
              @for (f of favorites(); track f.id) {
                <a
                  [routerLink]="[f.category === 'venue' ? '/prostor' : '/usluga', f.slug]"
                  class="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 text-text no-underline hover:border-primary-600 hover:text-text"
                  ><span class="leading-5"
                    ><strong>{{ f.name }}</strong
                    ><br /><span class="text-sm text-text-secondary">{{
                      label(f.category)
                    }}</span></span
                  ><app-icon name="heart" [size]="18" filled class="text-danger-fg"
                /></a>
              } @empty {
                <p class="rounded-lg bg-surface-muted p-4 text-text-secondary">
                  Srcem na kartici sačuvate prostor ili uslugu.
                </p>
              }
            </section>

            <section class="flex flex-col gap-2" aria-labelledby="acc-past">
              <h2 id="acc-past" class="text-xl">Prošle proslave</h2>
              @for (q of past(); track q.id) {
                <div class="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
                  <span class="leading-6"
                    ><strong>{{ title(q) }}</strong
                    ><br /><span class="text-sm text-text-secondary"
                      >{{ short(q.date) }}{{ q.date.slice(0, 4) }}. · {{ provider(q) }} ·
                      {{ q.kids }} dece</span
                    ></span
                  >
                  <div class="flex flex-wrap items-center gap-2">
                    <a
                      [routerLink]="['/prostor', slug(q)]"
                      [queryParams]="{ datum: nextYear(q.date), deca: q.kids }"
                      class="inline-flex h-10 items-center gap-1.5 rounded-[10px] border-[1.5px] border-primary-200 px-3 text-sm font-bold text-primary-800 no-underline hover:bg-primary-50 hover:text-primary-800"
                      ><app-icon name="repeat" [size]="16" />Ponovi za sledeću godinu</a
                    >
                    @if (q.reviewed) {
                      <span class="text-sm text-text-secondary">ocenjeno</span>
                    } @else {
                      <a
                        [routerLink]="['/ocena', q.token]"
                        class="inline-flex h-10 items-center gap-1 rounded-[10px] px-2 text-sm font-bold text-primary-700 no-underline hover:bg-primary-50"
                        ><app-icon name="star" [size]="16" />Oceni</a
                      >
                    }
                  </div>
                </div>
              } @empty {
                <p class="rounded-lg bg-surface-muted p-4 text-text-secondary">
                  Ovde će biti vaše proslave posle održavanja.
                </p>
              }
            </section>

            <section class="flex flex-col gap-2 border-t border-border pt-4">
              <button
                type="button"
                class="flex h-12 items-center gap-2 self-start rounded-[12px] px-2 font-semibold text-primary-700 hover:bg-primary-50"
                (click)="download()"
              >
                <app-icon name="download" [size]="18" />Preuzmi moje podatke
              </button>
              <button
                type="button"
                class="flex h-12 items-center gap-2 self-start rounded-[12px] px-2 font-semibold text-danger-fg hover:bg-danger-bg"
                (click)="deleteOpen.set(true)"
              >
                <app-icon name="trash" [size]="18" />Obriši nalog
              </button>
            </section>
          </div>
        </div>
      } @else {
        <app-account-offer always class="max-w-[560px]" />
        <p class="max-w-[560px] text-text-secondary">
          Upiti se prate i bez naloga —
          <a routerLink="/moje-proslave" class="font-semibold">Moje proslave</a> otvarate SMS kodom.
        </p>
      }
    </div>

    <app-sheet [(open)]="addOpen" heading="Dodaj dete" variant="bottom">
      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="kid-name" class="font-bold">Ime</label>
          <input
            id="kid-name"
            type="text"
            class="h-14 rounded-md border-[1.5px] border-border-input px-4 focus:border-primary-600 focus:outline-none"
            [value]="kidName()"
            (input)="kidName.set($any($event.target).value)"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="kid-born" class="font-bold">Datum rođenja</label>
          <input
            id="kid-born"
            type="date"
            class="h-14 rounded-md border-[1.5px] border-border-input px-4"
            [max]="today"
            [value]="kidBorn()"
            (change)="kidBorn.set($any($event.target).value)"
          />
          <span class="text-sm text-text-muted">Samo ime i dan — bez prezimena.</span>
        </div>
      </div>
      <button
        sheetFooter
        type="button"
        class="h-14 flex-1 rounded-[14px] bg-primary-600 text-lg font-bold text-white hover:bg-primary-700 disabled:bg-disabled-fg"
        [disabled]="!kidName().trim() || !kidBorn()"
        (click)="addKid()"
      >
        Sačuvaj
      </button>
    </app-sheet>

    <app-confirm-dialog
      [(open)]="deleteOpen"
      heading="Obrisati nalog?"
      confirmLabel="Da, obriši nalog"
      cancelLabel="Ne, zadrži"
      (confirmed)="deleteAccount()"
    >
      Brišemo e-poštu, decu i podsetnike. Vaši upiti ostaju kod rođendaonica, i dalje ih pratite
      linkom iz SMS-a.
    </app-confirm-dialog>
  `,
})
export class AccountPage {
  private readonly store = inject(DemoStore);
  protected readonly api = inject(AccountApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly today = todayIso();
  protected short = formatShort;
  protected readonly account = this.api.account;
  protected readonly addOpen = signal(false);
  protected readonly deleteOpen = signal(false);
  protected readonly kidName = signal('');
  protected readonly kidBorn = signal('');

  protected readonly favorites = computed(() =>
    this.store
      .session()
      .favorites.map((id) => this.store.providers().find((p) => p.id === id))
      .filter((p): p is Provider => !!p),
  );
  protected readonly past = computed(() =>
    this.api
      .parties()
      .filter((q) => q.status === 'Completed')
      .sort((a, b) => b.date.localeCompare(a.date)),
  );

  protected label(c: keyof typeof CATEGORY_META): string {
    return CATEGORY_META[c].label;
  }

  protected kidLine(k: ChildProfile): string {
    const n = nextBirthday(k, this.today);
    return `rođendan ${formatDayMonthGenitive(k.born)} · sledeći put puni ${n.turns}`;
  }

  protected title(q: Inquiry): string {
    return partyTitle(q.childName, q.childAge);
  }

  protected provider(q: Inquiry): string {
    return this.store.providers().find((p) => p.id === q.providerId)?.name ?? '';
  }

  protected slug(q: Inquiry): string {
    return this.store.providers().find((p) => p.id === q.providerId)?.slug ?? '';
  }

  /** The same weekday, a year later. */
  protected nextYear(date: string): string {
    const d = addDays(date, 364);
    return d < this.today ? addDays(d, 364) : d;
  }

  protected setReminders(on: boolean) {
    this.api.setReminders(on);
    this.toast.show(on ? 'Podsetnici su uključeni.' : 'Podsetnici su isključeni.');
  }

  protected setNews(on: boolean) {
    this.api.setNews(on);
  }

  protected addKid() {
    this.api.addChild(this.kidName(), this.kidBorn());
    this.addOpen.set(false);
    this.kidName.set('');
    this.kidBorn.set('');
    this.toast.show('Dete je dodato. Javićemo vam dva meseca pre rođendana.');
  }

  protected removeKid(k: ChildProfile) {
    this.api.removeChild(k.id);
    this.toast.show(`Obrisano: ${k.name}.`);
  }

  protected download() {
    const url = URL.createObjectURL(
      new Blob([this.api.exportData()], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'slavljenik-moji-podaci.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected signOut() {
    this.api.signOut();
    this.toast.show('Odjavljeni ste.');
  }

  protected deleteAccount() {
    this.api.signOut();
    this.toast.show('Nalog je obrisan.');
    this.router.navigate(['/']);
  }
}
