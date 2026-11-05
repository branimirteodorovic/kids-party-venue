import { Component, computed, inject, signal } from '@angular/core';
import { Inquiry } from '../../../core/models';
import { depositDueDate, OwnerApi, PaymentMethod } from '../../../core/api/owner-api';
import { DemoStore } from '../../../demo/demo-store';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { Checkbox } from '../../../shared/ui/form/checkbox';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDin } from '../../../shared/util/format';
import { addDays, formatShort, formatUntil, todayIso } from '../../../shared/util/dates';
import { bankAccount } from '../../public/tracking/party-text';
import { genitive, slotLine, firstName, dative } from '../shared/panel-format';

const DECLINE_REASONS = ['Termin je zauzet', 'Prevelik broj dece', 'Ne radimo tog dana', 'Drugo'];

/** The three decisions behind "Prihvati", "Odbij" and "Kapara primljena". Each ends with a toast and Undo. */
@Component({
  selector: 'app-inquiry-actions',
  imports: [Sheet, Icon, Chip, Checkbox],
  template: `
    @if (target(); as q) {
      <!-- Accept -->
      <app-sheet
        [open]="kind() === 'accept'"
        (openChange)="close($event)"
        variant="bottom"
        [heading]="'Prihvatate upit ' + gen(q.parentName) + '?'"
      >
        <div class="flex flex-col gap-4">
          <span class="text-text-secondary tabular-nums"
            >{{ slot(q) }} · {{ q.kids }} dece · {{ din(q.total) }}</span
          >
          <div class="flex flex-col gap-3 rounded-lg bg-surface-muted p-4">
            <strong>Šta se dešava kad prihvatite</strong>
            <span class="flex gap-2.5"
              ><app-icon name="calendar-check" [size]="20" class="mt-0.5 text-primary-600" />Termin
              je zadržan za {{ acc(q.parentName) }} {{ until(depositDue()) }} u 20:00.</span
            >
            <span class="flex gap-2.5">
              <app-icon name="banknote" [size]="20" class="mt-0.5 text-warning-fg" />{{
                first(q.parentName)
              }}
              dobija vaše podatke za uplatu kapare od {{ din(q.deposit) }} (račun {{ account(q) }},
              ili gotovina kod vas).
            </span>
            <span class="flex gap-2.5"
              ><app-icon name="hourglass" [size]="20" class="mt-0.5 text-text-muted" />Ako kapara ne
              stigne do roka, termin se sam oslobađa.</span
            >
          </div>
        </div>
        <div sheetFooter class="flex w-full flex-col gap-2">
          <button
            type="button"
            class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="doAccept(q)"
          >
            Da, prihvati upit
          </button>
          <button
            type="button"
            class="h-12 rounded-md font-semibold text-text-secondary hover:bg-surface-sunken"
            (click)="kind.set(undefined)"
          >
            Nazad
          </button>
        </div>
      </app-sheet>

      <!-- Decline -->
      <app-sheet
        [open]="kind() === 'decline'"
        (openChange)="close($event)"
        variant="bottom"
        [heading]="'Odbiti upit ' + gen(q.parentName) + '?'"
      >
        <div class="flex flex-col gap-4">
          <span class="text-text-secondary"
            >{{ first(q.parentName) }} dobija poruku i predlog drugih slobodnih prostora za isti
            termin.</span
          >
          <div class="flex flex-col gap-2">
            <span class="font-semibold"
              >Razlog
              <span class="font-normal text-text-muted"
                >(nije obavezno, vidi ga roditelj)</span
              ></span
            >
            <div class="flex flex-wrap gap-2">
              @for (r of reasons; track r) {
                <button
                  appChip
                  size="sm"
                  [selected]="reason() === r"
                  (click)="reason.set(reason() === r ? undefined : r)"
                >
                  {{ r }}
                </button>
              }
            </div>
          </div>
          <label class="flex flex-col gap-1.5">
            <span class="font-semibold"
              >Poruka {{ dat(q.parentName) }}
              <span class="font-normal text-text-muted">(nije obavezno)</span></span
            >
            <textarea
              rows="3"
              class="rounded-md border-[1.5px] border-border-input px-4 py-3 leading-[23px] focus:border-2 focus:border-primary-600 focus:outline-none"
              [value]="message()"
              (input)="message.set($any($event.target).value)"
            ></textarea>
          </label>
          <app-checkbox [(checked)]="closeSlot">Zatvori i taj termin u kalendaru</app-checkbox>
        </div>
        <div sheetFooter class="flex w-full flex-col gap-2">
          <button
            type="button"
            class="h-14 rounded-[14px] bg-danger-fg text-button font-bold text-white hover:bg-danger-hover"
            (click)="doDecline(q)"
          >
            Odbij upit
          </button>
          <button
            type="button"
            class="h-12 rounded-md font-semibold text-text-secondary hover:bg-surface-sunken"
            (click)="kind.set(undefined)"
          >
            Nazad
          </button>
        </div>
      </app-sheet>

      <!-- Deposit received -->
      <app-sheet
        [open]="kind() === 'deposit'"
        (openChange)="close($event)"
        variant="bottom"
        [heading]="'Kapara primljena od ' + gen(q.parentName)"
      >
        <div class="flex flex-col gap-4">
          <span class="text-text-secondary tabular-nums">{{ slot(q) }} · {{ q.kids }} dece</span>
          <label class="flex flex-col gap-1.5">
            <span class="font-semibold">Iznos koji ste primili</span>
            <span
              class="flex h-14 overflow-hidden rounded-md border-[1.5px] border-border-input focus-within:border-2 focus-within:border-primary-600"
            >
              <input
                type="text"
                inputmode="numeric"
                class="min-w-0 flex-1 px-4 font-heading text-[22px] font-extrabold tabular-nums focus:outline-none"
                [value]="amount()"
                (input)="setAmount($event)"
              />
              <span
                class="flex items-center bg-surface-muted px-4 font-semibold text-text-secondary"
                >din</span
              >
            </span>
            <span class="text-caption text-text-muted"
              >Upisano iz vaših uslova. Promenite samo ako ste primili drugi iznos.</span
            >
          </label>
          <div class="flex flex-col gap-2">
            <span class="font-semibold">Kako ste primili novac?</span>
            <div class="grid grid-cols-2 gap-2">
              @for (m of methods; track m.id) {
                <button
                  type="button"
                  class="flex h-12 items-center justify-center gap-1.5 rounded-md"
                  [class]="
                    method() === m.id
                      ? 'border-2 border-primary-600 bg-primary-50 font-bold text-primary-700'
                      : 'border-[1.5px] border-border-input font-semibold'
                  "
                  [attr.aria-pressed]="method() === m.id"
                  (click)="method.set(m.id)"
                >
                  <app-icon [name]="m.icon" [size]="20" />{{ m.label }}
                </button>
              }
            </div>
          </div>
          <span class="text-caption text-text-secondary">Datum: danas, {{ short(today) }}</span>
          <div
            class="flex gap-2.5 rounded-md bg-surface-muted p-3.5 text-[15px] text-text-secondary"
          >
            <app-icon name="lock" [size]="20" class="mt-0.5" />
            <span
              >Slavljenik.rs ne prima i ne prenosi novac. Ovde samo beležite šta ste vi primili — da
              vi i {{ first(q.parentName) }} imate isti pregled.</span
            >
          </div>
          <span class="text-[15px]"
            >Posle čuvanja termin je <strong>potvrđen</strong>, a {{ first(q.parentName) }} dobija
            poruku da je kapara stigla.</span
          >
        </div>
        <div sheetFooter class="flex w-full flex-col gap-2">
          <button
            type="button"
            class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="doDeposit(q)"
          >
            Sačuvaj — kapara primljena
          </button>
          <button
            type="button"
            class="h-12 rounded-md font-semibold text-text-secondary hover:bg-surface-sunken"
            (click)="kind.set(undefined)"
          >
            Nazad
          </button>
        </div>
      </app-sheet>
    }
  `,
})
export class InquiryActions {
  private readonly api = inject(OwnerApi);
  private readonly store = inject(DemoStore);
  private readonly toast = inject(ToastService);

  protected readonly kind = signal<'accept' | 'decline' | 'deposit' | undefined>(undefined);
  protected readonly target = signal<Inquiry | undefined>(undefined);
  protected readonly reason = signal<string | undefined>(undefined);
  protected readonly message = signal('');
  protected readonly closeSlot = signal(false);
  protected readonly amount = signal(0);
  protected readonly method = signal<PaymentMethod>('cash');

  protected readonly reasons = DECLINE_REASONS;
  protected readonly methods: { id: PaymentMethod; label: string; icon: string }[] = [
    { id: 'cash', label: 'Gotovina', icon: 'banknote' },
    { id: 'transfer', label: 'Uplata na račun', icon: 'building' },
  ];
  protected readonly today = todayIso();
  protected readonly depositDue = computed(() => {
    const p = this.store.providers().find((x) => x.id === this.target()?.providerId);
    return depositDueDate(this.target()?.date ?? this.today, p?.deposit.dueDays ?? 3);
  });

  protected din = formatDin;
  protected slot = slotLine;
  protected short = formatShort;
  protected until = formatUntil;
  protected gen = genitive;
  protected first = firstName;
  protected dat = dative;
  protected acc(name: string) {
    return genitive(name);
  }
  protected account(q: Inquiry) {
    const a = bankAccount(q.providerId);
    return a.slice(0, 4) + '…' + a.slice(-6);
  }

  protected setAmount(event: Event) {
    this.amount.set(Number((event.target as HTMLInputElement).value.replace(/\D/g, '')) || 0);
  }

  openAccept(q: Inquiry) {
    this.target.set(q);
    this.kind.set('accept');
  }

  openDecline(q: Inquiry) {
    this.target.set(q);
    this.reason.set(undefined);
    this.closeSlot.set(false);
    const next = this.suggestNext(q);
    this.message.set(
      `Žao nam je, taj termin je zauzet.${next ? ' Slobodni smo ' + next + '.' : ''}`,
    );
    this.kind.set('decline');
  }

  openDeposit(q: Inquiry) {
    this.target.set(q);
    this.amount.set(q.deposit);
    this.method.set('cash');
    this.kind.set('deposit');
  }

  protected close(open: boolean) {
    if (!open) this.kind.set(undefined);
  }

  protected doAccept(q: Inquiry) {
    const before = structuredClone(this.store.inquiries().find((x) => x.id === q.id)!);
    this.api.accept(q.id);
    this.kind.set(undefined);
    this.toast.show(`Upit je prihvaćen. ${firstName(q.parentName)} dobija podatke za uplatu.`, {
      undo: () => this.api.restore(before),
    });
  }

  protected doDecline(q: Inquiry) {
    const before = structuredClone(this.store.inquiries().find((x) => x.id === q.id)!);
    const blocks = this.api.snapshotBlocks();
    this.api.decline(q.id, this.reason(), this.message(), this.closeSlot());
    this.kind.set(undefined);
    this.toast.show('Upit je odbijen. Roditelj je obavešten.', {
      undo: () => this.api.restore(before, blocks),
    });
  }

  protected doDeposit(q: Inquiry) {
    const before = structuredClone(this.store.inquiries().find((x) => x.id === q.id)!);
    this.api.depositReceived(q.id, this.amount(), this.method());
    this.kind.set(undefined);
    this.toast.show(`Kapara je zabeležena. Termin je potvrđen.`, {
      undo: () => this.api.restore(before),
    });
  }

  private suggestNext(q: Inquiry): string | undefined {
    const day = addDays(q.date, 1);
    return `${formatShort(day)} u ${q.start}`;
  }
}
