import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { InquiriesApi } from '../../../core/api/inquiries-api';
import { InvitationsApi, THEMES } from '../../../core/api/invitations-api';
import { InvitationTheme } from '../../../core/models';
import { InvitationCard } from './invitation-card';
import { Icon } from '../../../shared/ui/icon/icon';
import { Counter } from '../../../shared/ui/form/counter';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDayLong, formatShort, todayIso } from '../../../shared/util/dates';
import { formatTimeRange } from '../../../shared/util/format';

/** /pozivnica/nova?upit=… — the invitation is filled from the booking; the parent adds the words. */
@Component({
  selector: 'app-invitation-editor',
  imports: [RouterLink, InvitationCard, Icon, Counter, EmptyState],
  template: `
    <div class="mx-auto flex w-full max-w-[1040px] flex-col gap-4 px-4 pt-3 pb-36 desktop:pt-6">
      @if (!inquiry() || !venue()) {
        <app-empty-state
          class="mt-8"
          icon="link"
          heading="Rezervacija nije pronađena"
          message="Pozivnicu pravite sa stranice za praćenje potvrđene proslave."
        >
          <a routerLink="/moje-proslave" class="font-bold">Moje proslave</a>
        </app-empty-state>
      } @else {
        @let q = inquiry()!;
        @let v = venue()!;
        <div class="flex items-center gap-1">
          <button
            type="button"
            [attr.aria-label]="step() === 'send' ? 'Nazad na izmenu' : 'Nazad'"
            class="-ml-3 flex size-12 items-center justify-center rounded-full hover:bg-surface-muted"
            (click)="back()"
          >
            <app-icon name="chevron-left" [size]="22" />
          </button>
          <h1 class="flex-1 text-[22px] leading-7 desktop:text-[28px] desktop:leading-9">
            {{ step() === 'edit' ? 'Napravi pozivnicu' : 'Pregled i slanje' }}
          </h1>
          <span class="inline-flex items-center gap-1 text-sm font-semibold text-success-fg"
            ><app-icon name="check" [size]="16" />Sačuvano</span
          >
        </div>

        <div class="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_380px] desktop:items-start">
          @if (step() === 'edit') {
            <div class="flex flex-col gap-5">
              <fieldset class="flex flex-col gap-2">
                <legend class="mb-2 font-bold">Izgled</legend>
                <div class="grid grid-cols-4 gap-2">
                  @for (t of themes; track t.id) {
                    <button
                      type="button"
                      class="flex flex-col items-center gap-1.5 rounded-[14px] p-1.5 text-sm font-semibold"
                      [class]="
                        theme() === t.id
                          ? 'border-2 border-primary-600 bg-primary-50 text-primary-800'
                          : 'border-[1.5px] border-border'
                      "
                      [attr.aria-pressed]="theme() === t.id"
                      (click)="theme.set(t.id)"
                    >
                      <span class="h-12 w-full rounded-[10px]" [class]="swatch[t.id]"></span>
                      {{ t.label }}
                    </button>
                  }
                </div>
              </fieldset>
              <div class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                <div class="flex flex-col gap-1.5">
                  <label for="inv-name" class="font-bold">Ime slavljenika</label>
                  <input
                    id="inv-name"
                    type="text"
                    class="h-14 rounded-md border-[1.5px] border-border-input px-4 focus:border-primary-600 focus:outline-none"
                    [value]="childName()"
                    (input)="childName.set($any($event.target).value)"
                  />
                </div>
                <div class="flex flex-col gap-1.5">
                  <span class="font-bold">Puni god.</span>
                  <app-counter
                    [(value)]="age"
                    [min]="1"
                    [max]="16"
                    decreaseLabel="Manje godina"
                    increaseLabel="Više godina"
                  />
                </div>
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="inv-msg" class="font-bold">Poruka</label>
                <textarea
                  id="inv-msg"
                  rows="3"
                  maxlength="240"
                  class="resize-y rounded-md border-[1.5px] border-border-input px-4 py-3 focus:border-primary-600 focus:outline-none"
                  [value]="message()"
                  (input)="message.set($any($event.target).value)"
                ></textarea>
                <span class="text-sm text-text-muted">Možete ostaviti ovu ili napisati svoju.</span>
              </div>
              <section class="flex flex-col gap-2 rounded-lg bg-surface-muted p-4">
                <span class="text-sm font-semibold text-text-secondary"
                  >Iz vaše rezervacije — popunjeno samo</span
                >
                <span class="flex items-center gap-2 font-semibold"
                  ><app-icon name="calendar-days" [size]="18" class="text-primary-600" />{{
                    long(q.date)
                  }}
                  · {{ range(q.start, q.end) }}</span
                >
                <span class="flex items-start gap-2"
                  ><app-icon name="map-pin" [size]="18" class="mt-0.5 text-primary-600" /><span
                    ><strong>{{ v.name }}</strong
                    ><br />{{ address() }}</span
                  ></span
                >
              </section>
              <div class="flex flex-col gap-1.5">
                <label for="inv-rsvp" class="font-bold">Odgovor do</label>
                <input
                  id="inv-rsvp"
                  type="date"
                  class="h-14 rounded-md border-[1.5px] border-border-input px-4"
                  [min]="today"
                  [max]="q.date"
                  [value]="rsvpBy()"
                  (change)="rsvpBy.set($any($event.target).value)"
                />
                <span class="text-sm text-text-muted">{{ short(rsvpBy()) }}</span>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="leading-5"
                  ><strong>Pozivate</strong> <span class="text-text-muted">(nije obavezno)</span
                  ><br /><span class="text-sm text-text-secondary">porodica</span></span
                >
                <app-counter
                  [(value)]="families"
                  [min]="0"
                  [max]="60"
                  decreaseLabel="Manje porodica"
                  increaseLabel="Više porodica"
                />
              </div>
              <span class="-mt-3 text-sm text-text-muted"
                >Broj porodica nam treba samo da znamo koliko njih još nije odgovorilo.</span
              >
            </div>
          } @else {
            <div class="flex flex-col gap-5">
              <section class="flex flex-col gap-2.5">
                <h2 class="text-lg">Pošaljite roditeljima</h2>
                <div class="grid grid-cols-3 gap-2">
                  <a
                    [href]="viber()"
                    class="flex h-14 flex-col items-center justify-center rounded-[14px] bg-[#7360F2] text-sm font-bold text-white no-underline hover:text-white"
                    (click)="sent()"
                    ><app-icon name="message-circle" [size]="20" />Viber</a
                  >
                  <a
                    [href]="whatsApp()"
                    target="_blank"
                    rel="noopener"
                    class="flex h-14 flex-col items-center justify-center rounded-[14px] bg-[#1F9E4F] text-sm font-bold text-white no-underline hover:text-white"
                    (click)="sent()"
                    ><app-icon name="message-square" [size]="20" />WhatsApp</a
                  >
                  <button
                    type="button"
                    class="flex h-14 flex-col items-center justify-center rounded-[14px] border-[1.5px] border-primary-200 bg-surface text-sm font-bold text-primary-800 hover:bg-primary-50"
                    (click)="copy()"
                  >
                    <app-icon [name]="copied() ? 'check' : 'copy'" [size]="20" />{{
                      copied() ? 'Kopirano' : 'Kopiraj link'
                    }}
                  </button>
                </div>
                <code
                  class="block rounded-[12px] border border-border bg-surface-muted px-3.5 py-3 font-mono text-[13px] break-all text-ink-soft"
                  >{{ link() }}</code
                >
                <p class="flex gap-2 rounded-[14px] bg-info-bg px-3.5 py-3 text-[15px]">
                  <app-icon name="lightbulb" [size]="18" class="mt-0.5 shrink-0 text-info-fg" />
                  <span
                    ><strong>Najlakše:</strong> pošaljite link u Viber grupu vrtića ili odeljenja.
                    Svako odgovara sam, a vi vidite spisak.</span
                  >
                </p>
              </section>
              @if (invitationId()) {
                <a
                  [routerLink]="['/pozivnica', invitationId(), 'gosti']"
                  class="flex min-h-[52px] items-center justify-between rounded-md border-[1.5px] border-border-input bg-surface px-4 font-semibold text-text no-underline hover:border-primary-600 hover:text-text"
                  >Spisak gostiju<app-icon name="chevron-right" [size]="20" class="text-text-muted"
                /></a>
              }
            </div>
          }

          <aside class="flex flex-col gap-2 desktop:sticky desktop:top-6">
            <span class="text-sm font-semibold text-text-secondary">Ovako je vide gosti</span>
            <app-invitation-card
              [theme]="theme()"
              [childName]="childName()"
              [age]="age()"
              [message]="message()"
              [date]="q.date"
              [start]="q.start"
              [end]="q.end"
              [venue]="v.name"
              [address]="address()"
              class="mx-auto w-full max-w-[380px]"
            />
            @if (step() === 'send') {
              <button
                type="button"
                class="inline-flex h-11 items-center gap-1.5 self-center rounded-[12px] px-3 font-bold text-primary-700 hover:bg-primary-50"
                (click)="step.set('edit')"
              >
                <app-icon name="pencil" [size]="16" />Izmeni
              </button>
            }
          </aside>
        </div>

        @if (step() === 'edit') {
          <div
            class="fixed inset-x-0 bottom-0 z-30 bg-surface px-4 pt-3 pb-[max(24px,env(safe-area-inset-bottom))] shadow-[0_-2px_16px_rgb(31_27_24/0.10)]"
          >
            <div class="mx-auto flex max-w-[1040px] justify-end">
              <button
                type="button"
                class="flex h-14 flex-1 items-center justify-center gap-2 rounded-[14px] bg-primary-600 px-6 text-lg font-bold text-white hover:bg-primary-700 tablet:flex-none"
                (click)="preview()"
              >
                Pregledaj pozivnicu
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class InvitationEditor {
  readonly upit = input<string>();

  private readonly store = inject(DemoStore);
  private readonly inquiries = inject(InquiriesApi);
  private readonly api = inject(InvitationsApi);
  private readonly toast = inject(ToastService);

  protected readonly themes = THEMES;
  protected readonly today = todayIso();
  protected readonly swatch: Record<InvitationTheme, string> = {
    balloons: 'bg-[#FFE0CC]',
    space: 'bg-[#231A4D]',
    jungle: 'bg-success-border',
    confetti: 'bg-[repeating-linear-gradient(45deg,#E6E0FB_0_6px,#FFE4D1_6px_12px)]',
  };

  protected readonly inquiry = computed(() => this.inquiries.byToken(this.upit() ?? ''));
  protected readonly venue = computed(() =>
    this.store.providers().find((p) => p.id === this.inquiry()?.providerId),
  );
  protected readonly address = computed(() => {
    const v = this.venue();
    const city = this.store.cities().find((c) => c.id === v?.cityId);
    return v ? `${v.address}, ${city?.name ?? ''}` : '';
  });

  protected readonly step = signal<'edit' | 'send'>('edit');
  protected readonly theme = signal<InvitationTheme>('balloons');
  protected readonly childName = signal('');
  protected readonly age = signal(6);
  protected readonly message = signal('');
  protected readonly rsvpBy = signal(todayIso());
  protected readonly families = signal(0);
  protected readonly invitationId = signal<string | undefined>(undefined);
  protected readonly code = signal('');
  protected readonly copied = signal(false);

  protected readonly link = computed(() => `${location.origin}/p/${this.code()}`);
  protected readonly shareText = computed(
    () =>
      `${this.childName() || 'Slavljenik'} puni ${this.age()}! Pozivnica za rođendan — odgovorite ovde: ${this.link()}`,
  );
  protected readonly viber = computed(
    () => `viber://forward?text=${encodeURIComponent(this.shareText())}`,
  );
  protected readonly whatsApp = computed(
    () => `https://wa.me/?text=${encodeURIComponent(this.shareText())}`,
  );

  constructor() {
    // Load the saved invitation for this booking, or start from the booking itself.
    effect(() => {
      const q = this.inquiry();
      if (!q) return;
      untracked(() => {
        const saved = this.api.byInquiry().get(q.id);
        const d = saved ?? this.api.defaults(q);
        this.theme.set(d.theme);
        this.childName.set(d.childName);
        this.age.set(d.age);
        this.message.set(d.message);
        this.rsvpBy.set(d.rsvpBy < this.today ? this.today : d.rsvpBy);
        this.families.set(d.families ?? 0);
        if (saved) {
          this.invitationId.set(saved.id);
          this.code.set(saved.code);
        }
      });
    });
  }

  protected long = formatDayLong;
  protected short = formatShort;
  protected range = formatTimeRange;

  protected back() {
    if (this.step() === 'send') this.step.set('edit');
    else history.back();
  }

  protected preview() {
    const q = this.inquiry();
    if (!q) return;
    const inv = this.api.save(q.id, {
      theme: this.theme(),
      childName: this.childName().trim(),
      age: this.age(),
      message: this.message().trim(),
      rsvpBy: this.rsvpBy(),
      families: this.families() || undefined,
    });
    this.invitationId.set(inv.id);
    this.code.set(inv.code);
    this.step.set('send');
    window.scrollTo({ top: 0 });
  }

  protected sent() {
    const id = this.invitationId();
    if (id) this.api.markSent(id);
  }

  protected copy() {
    navigator.clipboard?.writeText(this.link()).catch(() => undefined);
    this.copied.set(true);
    this.sent();
    this.toast.show('Link je kopiran — nalepite ga u grupu.');
    setTimeout(() => this.copied.set(false), 2500);
  }
}
