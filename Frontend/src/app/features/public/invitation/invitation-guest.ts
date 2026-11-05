import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InvitationsApi } from '../../../core/api/invitations-api';
import { Rsvp, RsvpAnswer } from '../../../core/models';
import { InvitationCard } from './invitation-card';
import { Icon } from '../../../shared/ui/icon/icon';
import { Counter } from '../../../shared/ui/form/counter';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { LogoMark } from '../../../shared/ui/logo/logo';
import { formatShort } from '../../../shared/util/dates';
import { possessive } from '../tracking/party-text';

const ANSWERS: { id: RsvpAnswer; label: string; icon: string }[] = [
  { id: 'yes', label: 'Dolazimo', icon: 'party-popper' },
  { id: 'maybe', label: 'Možda', icon: 'circle-question-mark' },
  { id: 'no', label: 'Ne možemo', icon: 'circle-x' },
];

function storageKey(code: string) {
  return `slavljenik-rsvp-${code}`;
}

/** /p/:code — what guests open from the Viber group. No account, one answer per family. */
@Component({
  selector: 'app-invitation-guest',
  imports: [RouterLink, InvitationCard, Icon, Counter, EmptyState, LogoMark],
  template: `
    <div class="min-h-dvh bg-surface-muted">
      <div class="mx-auto flex w-full max-w-[520px] flex-col gap-5 px-4 pt-5 pb-10 desktop:pt-10">
        @if (!invitation() || !party()) {
          <app-empty-state
            class="mt-8"
            icon="link"
            heading="Pozivnica nije pronađena"
            message="Proverite da li ste otvorili ceo link."
          />
        } @else {
          @let inv = invitation()!;
          @let p = party()!;
          <app-invitation-card
            [theme]="inv.theme"
            [childName]="inv.childName"
            [age]="inv.age"
            [message]="inv.message"
            [date]="p.inquiry.date"
            [start]="p.inquiry.start"
            [end]="p.inquiry.end"
            [venue]="p.venue.name"
            [address]="address()"
          />
          <div class="grid grid-cols-2 gap-2">
            <a
              [href]="mapLink()"
              target="_blank"
              rel="noopener"
              class="flex h-12 items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-primary-200 bg-surface font-bold text-primary-800 no-underline hover:bg-primary-50 hover:text-primary-800"
              ><app-icon name="map" [size]="18" />Otvori mapu</a
            >
            <button
              type="button"
              class="flex h-12 items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-primary-200 bg-surface font-bold text-primary-800 hover:bg-primary-50"
              (click)="addToCalendar()"
            >
              <app-icon name="calendar-plus" [size]="18" />Dodaj u kalendar
            </button>
          </div>

          @if (mine() && !changing()) {
            <section
              class="flex flex-col gap-2 rounded-lg border-[1.5px] p-4"
              [class]="
                mine()!.answer === 'no'
                  ? 'border-border bg-surface'
                  : 'border-success-border bg-success-bg'
              "
              role="status"
            >
              <strong class="text-xl">{{ thanks() }}</strong>
              <span class="font-semibold">{{ answerLine() }}</span>
              <button
                type="button"
                class="mt-1 h-11 self-start rounded-[12px] border-[1.5px] border-primary-200 bg-surface px-4 font-bold text-primary-800 hover:bg-primary-50"
                (click)="changing.set(true)"
              >
                Promeni odgovor
              </button>
              <span class="text-sm text-text-secondary"
                >Odgovor možete promeniti do {{ short(inv.rsvpBy) }} preko istog linka.</span
              >
            </section>
          } @else {
            <section class="flex flex-col gap-4 rounded-lg bg-surface p-4" aria-labelledby="rsvp-q">
              <h2 id="rsvp-q" class="text-lg">
                Dolazite?
                <span class="block text-[15px] font-normal text-ink-soft"
                  >Javite do {{ short(inv.rsvpBy) }} — {{ parents() }} roditelji spremaju hranu i
                  tortu.</span
                >
              </h2>
              <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="rsvp-q">
                @for (a of answers; track a.id) {
                  <button
                    type="button"
                    role="radio"
                    class="flex h-16 flex-col items-center justify-center gap-1 rounded-[14px] font-bold"
                    [class]="
                      answer() === a.id
                        ? 'border-2 border-primary-600 bg-primary-50 text-primary-800'
                        : 'border-[1.5px] border-border-input'
                    "
                    [attr.aria-checked]="answer() === a.id"
                    (click)="answer.set(a.id)"
                  >
                    <app-icon [name]="a.icon" [size]="20" />{{ a.label }}
                  </button>
                }
              </div>
              @if (answer() !== 'no') {
                <div class="flex items-center justify-between gap-3">
                  <span class="leading-5"
                    ><strong>Dece</strong><br /><span class="text-sm text-text-muted"
                      >uključujući braću i sestre</span
                    ></span
                  >
                  <app-counter
                    [(value)]="kids"
                    [min]="0"
                    [max]="6"
                    decreaseLabel="Manje dece"
                    increaseLabel="Više dece"
                  />
                </div>
                <div class="flex items-center justify-between gap-3">
                  <span class="leading-5"
                    ><strong>Odraslih</strong><br /><span class="text-sm text-text-muted"
                      >ako ostajete na proslavi</span
                    ></span
                  >
                  <app-counter
                    [(value)]="adults"
                    [min]="0"
                    [max]="6"
                    decreaseLabel="Manje odraslih"
                    increaseLabel="Više odraslih"
                  />
                </div>
              }
              <div class="flex flex-col gap-1.5">
                <label for="rsvp-name" class="font-bold">Vaše ime</label>
                <input
                  id="rsvp-name"
                  type="text"
                  placeholder="npr. Mila i mama Ana"
                  class="h-14 rounded-md border-[1.5px] border-border-input px-4 focus:border-primary-600 focus:outline-none"
                  [value]="name()"
                  (input)="name.set($any($event.target).value)"
                />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="rsvp-note" class="font-bold"
                  >Poruka za roditelje
                  <span class="font-normal text-text-muted">(nije obavezno)</span></label
                >
                <textarea
                  id="rsvp-note"
                  rows="2"
                  placeholder="npr. alergije, dolazimo malo kasnije…"
                  class="resize-y rounded-md border-[1.5px] border-border-input px-4 py-3 focus:border-primary-600 focus:outline-none"
                  [value]="note()"
                  (input)="note.set($any($event.target).value)"
                ></textarea>
              </div>
              @if (error()) {
                <p class="font-semibold text-danger-fg" role="alert">{{ error() }}</p>
              }
              <button
                type="button"
                class="flex h-14 items-center justify-center gap-2 rounded-[14px] bg-primary-600 text-lg font-bold text-white hover:bg-primary-700 disabled:opacity-70"
                [disabled]="saving()"
                (click)="send()"
              >
                @if (saving()) {
                  <app-icon name="loader-circle" [size]="20" class="animate-spin" />Šaljemo…
                } @else {
                  Pošalji odgovor
                }
              </button>
              <span class="flex gap-2 text-sm text-text-secondary"
                ><app-icon name="lock" [size]="16" class="mt-0.5 shrink-0" />Bez registracije.
                Odgovor vidi samo {{ family() }} porodica.</span
              >
            </section>
          }

          <a
            routerLink="/"
            class="flex items-center justify-center gap-2 text-sm text-text-secondary no-underline hover:text-text"
            ><app-logo-mark [size]="20" /><span
              >Pozivnica napravljena na <strong>Slavljenik.rs</strong> — rođendaonice i ketering u
              Novom Sadu</span
            ></a
          >
        }
      </div>
    </div>
  `,
})
export class InvitationGuest {
  readonly code = input.required<string>();

  private readonly api = inject(InvitationsApi);

  protected readonly answers = ANSWERS;
  protected readonly invitation = computed(() => this.api.byCode(this.code()));
  protected readonly party = computed(() => {
    const inv = this.invitation();
    return inv ? this.api.party(inv) : undefined;
  });
  protected readonly address = computed(() => `${this.party()?.venue.address ?? ''}, Novi Sad`);
  /** "Vukovi roditelji", "Vukova porodica" */
  protected readonly parents = computed(
    () => possessive(this.invitation()?.childName || 'Slavljenik') + 'i',
  );
  protected readonly family = computed(
    () => possessive(this.invitation()?.childName || 'Slavljenik') + 'a',
  );
  protected readonly mapLink = computed(() => {
    const v = this.party()?.venue;
    return v ? `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}` : '#';
  });

  /** This browser's answer, if it already sent one. */
  private readonly myId = linkedSignal<string | undefined>(() => this.readMine());
  protected readonly mine = computed(() =>
    this.invitation()?.rsvps.find((r) => r.id === this.myId()),
  );
  protected readonly changing = signal(false);

  protected readonly answer = linkedSignal<RsvpAnswer>(() => this.mine()?.answer ?? 'yes');
  protected readonly kids = linkedSignal(() => this.mine()?.kids || 1);
  protected readonly adults = linkedSignal(() => this.mine()?.adults ?? 1);
  protected readonly name = linkedSignal(() => this.mine()?.name ?? '');
  protected readonly note = linkedSignal(() => this.mine()?.note ?? '');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | undefined>(undefined);

  protected readonly thanks = computed(() => {
    const r = this.mine();
    if (!r) return '';
    const words = r.name.split(/\s+/);
    const first = r.name.includes(' i ') ? words.at(-1)! : words[0];
    const child = this.invitation()?.childName || 'Slavljenik';
    if (r.answer === 'no') return `Hvala, ${first}! Žao nam je što ne stižete.`;
    if (r.answer === 'maybe') return `Hvala, ${first}! Javite kad budete znali.`;
    return `Hvala, ${first}! ${child} vas čeka.`;
  });
  protected readonly answerLine = computed(() => {
    const r = this.mine();
    if (!r) return '';
    const label = ANSWERS.find((a) => a.id === r.answer)!.label;
    if (r.answer === 'no') return label;
    return `${label} · ${r.kids} ${r.kids === 1 ? 'dete' : 'dece'} · ${r.adults} ${r.adults === 1 ? 'odrasla osoba' : 'odraslih'}`;
  });

  protected short = formatShort;

  protected async send() {
    if (!this.name().trim()) {
      this.error.set(`Upišite ime, da ${this.parents()} roditelji znaju ko dolazi.`);
      return;
    }
    this.error.set(undefined);
    this.saving.set(true);
    const r: Rsvp = await this.api.answer(
      this.code(),
      {
        name: this.name().trim(),
        answer: this.answer(),
        kids: this.kids(),
        adults: this.adults(),
        note: this.note().trim() || undefined,
      },
      this.myId(),
    );
    this.saving.set(false);
    this.myId.set(r.id);
    this.changing.set(false);
    try {
      localStorage.setItem(storageKey(this.code()), r.id);
    } catch {
      // Storage blocked: the answer is saved, only changing it later needs the form again.
    }
    window.scrollTo({ top: 0 });
  }

  /** A calendar file with the party, so guests don't forget. */
  protected addToCalendar() {
    const p = this.party();
    const inv = this.invitation();
    if (!p || !inv) return;
    const stamp = (date: string, time: string) =>
      `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Slavljenik.rs//Pozivnica//SR',
      'BEGIN:VEVENT',
      `UID:${inv.code}@slavljenik.rs`,
      `DTSTART:${stamp(p.inquiry.date, p.inquiry.start)}`,
      `DTEND:${stamp(p.inquiry.date, p.inquiry.end)}`,
      `SUMMARY:${inv.childName || 'Slavljenik'} puni ${inv.age}!`,
      `LOCATION:${p.venue.name}\\, ${this.address()}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rodjendan.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private readMine(): string | undefined {
    try {
      return localStorage.getItem(storageKey(this.code())) ?? undefined;
    } catch {
      return undefined;
    }
  }
}
