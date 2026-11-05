import { booleanAttribute, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AccountApi } from '../../../core/api/account-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { ToastService } from '../../../shared/ui/feedback/toast';

const DISMISSED = 'slavljenik-nalog-ne-sada';

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISSED) === '1';
  } catch {
    return false;
  }
}

/** "Sačuvajte svoje proslave": an optional account, offered once the inquiry is sent. */
@Component({
  selector: 'app-account-offer',
  imports: [Icon],
  template: `
    @if (!api.signedIn() && (!dismissed() || always())) {
      <section
        class="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 tablet:p-5"
        aria-labelledby="offer-title"
      >
        <h2 id="offer-title" class="text-[20px] leading-7">
          Sačuvajte svoje proslave — samo email ili Google
        </h2>
        <ul class="flex flex-col gap-1.5 text-ink-soft">
          @for (b of benefits; track b.text) {
            <li class="flex gap-2">
              <app-icon [name]="b.icon" [size]="20" class="mt-0.5 shrink-0 text-primary-600" />{{
                b.text
              }}
            </li>
          }
        </ul>
        @switch (step()) {
          @case ('sent') {
            <p class="rounded-[12px] bg-success-bg px-3.5 py-3 text-[15px]" role="status">
              Poslali smo link na <strong>{{ email() }}</strong
              >. Otvorite ga na ovom telefonu i prijavljeni ste.
            </p>
            <button
              type="button"
              class="h-12 rounded-[12px] border-[1.5px] border-primary-200 font-bold text-primary-800 hover:bg-primary-50"
              (click)="openLink()"
            >
              Otvori link iz e-pošte
            </button>
          }
          @case ('email') {
            <label for="offer-email" class="font-bold">E-pošta</label>
            <input
              id="offer-email"
              type="email"
              autocomplete="email"
              placeholder="ime@primer.rs"
              class="h-14 rounded-md border-[1.5px] border-border-input px-4 focus:border-primary-600 focus:outline-none"
              [value]="email()"
              (input)="email.set($any($event.target).value)"
            />
            @if (error()) {
              <p class="font-semibold text-danger-fg" role="alert">{{ error() }}</p>
            }
            <button
              type="button"
              class="h-12 rounded-[12px] bg-primary-600 font-bold text-white hover:bg-primary-700"
              (click)="sendLink()"
            >
              Pošalji link
            </button>
          }
          @default {
            <button
              type="button"
              class="flex h-12 items-center justify-center gap-2 rounded-[12px] border-[1.5px] border-border-strong bg-surface font-bold hover:bg-surface-muted disabled:opacity-70"
              [disabled]="busy()"
              (click)="google()"
            >
              <span
                class="flex size-6 items-center justify-center rounded-full bg-[#4285F4] text-sm font-bold text-white"
                aria-hidden="true"
                >G</span
              >
              {{ busy() ? 'Prijavljujemo…' : 'Nastavi sa Google nalogom' }}
            </button>
            <button
              type="button"
              class="h-12 rounded-[12px] border-[1.5px] border-primary-200 font-bold text-primary-800 hover:bg-primary-50"
              (click)="step.set('email')"
            >
              Pošalji link na email
            </button>
          }
        }
        <span class="text-sm text-text-secondary"
          >Bez lozinke — šaljemo link za prijavu na email. Nalog nije potreban za praćenje
          upita.</span
        >
        @if (!always()) {
          <button
            type="button"
            class="h-10 self-center rounded-[10px] px-3 font-semibold text-text-secondary hover:bg-surface-muted"
            (click)="notNow()"
          >
            Ne sada
          </button>
        }
      </section>
    }
  `,
})
export class AccountOffer {
  /** On the account page the offer stays; elsewhere "Ne sada" hides it. */
  readonly always = input(false, { transform: booleanAttribute });

  protected readonly api = inject(AccountApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly benefits = [
    { icon: 'calendar-days', text: 'Sve proslave na jednom mestu, i sa drugog telefona' },
    { icon: 'heart', text: 'Sačuvani omiljeni prostori' },
    { icon: 'bell', text: 'Podsetnik pred sledeći rođendan (ako želite)' },
  ];
  protected readonly dismissed = signal(wasDismissed());
  protected readonly step = signal<'choose' | 'email' | 'sent'>('choose');
  protected readonly email = signal('');
  protected readonly error = signal<string | undefined>(undefined);
  protected readonly busy = signal(false);

  protected async google() {
    this.busy.set(true);
    const a = await this.api.signIn('google');
    this.busy.set(false);
    this.toast.show(`Prijavljeni ste kao ${a.email}.`);
  }

  protected sendLink() {
    if (!/^\S+@\S+\.\S+$/.test(this.email().trim())) {
      this.error.set('Upišite e-poštu, npr. ime@primer.rs');
      return;
    }
    this.error.set(undefined);
    this.step.set('sent');
  }

  protected async openLink() {
    const a = await this.api.signIn('email', this.email().trim());
    this.toast.show(`Prijavljeni ste kao ${a.email}.`);
    this.router.navigate(['/nalog']);
  }

  protected notNow() {
    this.dismissed.set(true);
    try {
      sessionStorage.setItem(DISMISSED, '1');
    } catch {
      // Storage blocked: the offer just hides for now.
    }
  }
}
