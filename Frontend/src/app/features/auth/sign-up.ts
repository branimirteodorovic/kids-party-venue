import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { OwnerApi } from '../../core/api/owner-api';
import { ProviderHeader, PasswordField } from './auth-pages';
import { Field } from '../../shared/ui/form/field';
import { Input } from '../../shared/ui/form/input';
import { PhoneInput } from '../../shared/ui/form/phone-input';
import { OtpInput, OtpState } from '../../shared/ui/form/otp-input';
import { Checkbox } from '../../shared/ui/form/checkbox';
import { Banner } from '../../shared/ui/feedback/banner';
import { Icon } from '../../shared/ui/icon/icon';
import { delay } from '../../demo/demo-store';

/** /registracija — a new owner: contact, password, the SMS code, then the profile wizard. */
@Component({
  selector: 'app-sign-up',
  imports: [
    RouterLink,
    ProviderHeader,
    PasswordField,
    Field,
    Input,
    PhoneInput,
    OtpInput,
    Checkbox,
    Banner,
    Icon,
  ],
  template: `
    <app-provider-header />
    <div class="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 pt-6 pb-16 desktop:pt-12">
      @if (step() === 'form') {
        <form
          class="flex flex-col gap-4 rounded-lg desktop:border desktop:border-border desktop:bg-surface desktop:p-8"
          (submit)="next($event)"
        >
          <div class="flex flex-col gap-1">
            <h1 class="text-[28px] leading-9">Prijavite rođendaonicu</h1>
            <p class="text-text-secondary">
              Osnovni profil je besplatan. Pro probate 30 dana bez kartice.
            </p>
          </div>
          <app-field
            label="Ime i prezime"
            for="su-name"
            [error]="tried() && !fullName().trim() ? 'Upišite ime i prezime.' : null"
          >
            <input
              appInput
              id="su-name"
              autocomplete="name"
              [value]="fullName()"
              (input)="fullName.set($any($event.target).value)"
            />
          </app-field>
          <app-field
            label="Broj mobilnog"
            for="su-phone"
            hint="Na njega šaljemo kod i obaveštenja o novim upitima."
            [error]="tried() && !phoneOk() ? 'Upišite ceo broj, npr. 64 123 4567.' : null"
          >
            <app-phone-input
              inputId="su-phone"
              [(value)]="phone"
              [invalid]="tried() && !phoneOk()"
            />
          </app-field>
          <app-field
            label="E-pošta"
            for="su-email"
            [error]="tried() && !emailOk() ? 'Upišite e-poštu, npr. ime@primer.rs.' : null"
          >
            <input
              appInput
              id="su-email"
              type="email"
              autocomplete="email"
              [value]="email()"
              (input)="email.set($any($event.target).value)"
            />
          </app-field>
          <app-password-field inputId="su-pass" autocomplete="new-password" showStrength />
          <app-checkbox
            [(checked)]="terms"
            [error]="tried() && !terms() ? 'Potrebno je da prihvatite uslove.' : null"
          >
            Prihvatam <a routerLink="/uslovi" target="_blank">uslove korišćenja</a> za ponuđače
          </app-checkbox>
          <button
            type="submit"
            class="flex h-14 items-center justify-center gap-2 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            [class.pointer-events-none]="sending()"
          >
            @if (sending()) {
              <app-icon name="loader-circle" [size]="20" class="animate-spin" />
            }
            Pošalji kod
          </button>
          <app-banner tone="info" icon="wand-sparkles" heading="Demo"
            >Podaci su izmišljeni i ostaju samo u ovom pregledaču.</app-banner
          >
          <span class="border-t border-surface-sunken pt-4 text-text-secondary"
            >Već imate nalog? <a routerLink="/prijava" class="font-semibold">Prijava</a></span
          >
        </form>
      } @else {
        <div
          class="flex flex-col gap-4 rounded-lg desktop:border desktop:border-border desktop:bg-surface desktop:p-8"
        >
          <button
            type="button"
            class="inline-flex items-center gap-1 self-start font-semibold text-primary-600"
            (click)="step.set('form')"
          >
            <app-icon name="chevron-left" [size]="18" />Nazad
          </button>
          <h1 class="text-[28px] leading-9">Upišite kod</h1>
          <p class="text-text-secondary">
            Poslali smo SMS na <strong class="text-ink">+381 {{ phone() }}</strong
            >.
          </p>
          <app-otp-input [(value)]="code" [state]="codeState()" (completed)="verify($event)" />
          @if (codeState() === 'error') {
            <span class="text-danger-fg">Kod nije tačan. Proverite SMS i pokušajte ponovo.</span>
          }
          <app-banner tone="info" icon="wand-sparkles" heading="Demo"
            >Bilo kojih 6 cifara prolazi. 000000 pokazuje grešku.</app-banner
          >
        </div>
      }
    </div>
  `,
})
export class SignUp {
  private readonly api = inject(OwnerApi);
  private readonly router = inject(Router);

  protected readonly step = signal<'form' | 'code'>('form');
  protected readonly fullName = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly terms = signal(false);
  protected readonly tried = signal(false);
  protected readonly sending = signal(false);
  protected readonly code = signal('');
  protected readonly codeState = signal<OtpState>('idle');

  protected readonly phoneOk = computed(() => this.phone().replace(/\D/g, '').length >= 8);
  protected readonly emailOk = computed(() =>
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.email().trim()),
  );

  protected async next(event: Event) {
    event.preventDefault();
    this.tried.set(true);
    if (!this.fullName().trim() || !this.phoneOk() || !this.emailOk() || !this.terms()) return;
    this.sending.set(true);
    await delay(null, 700);
    this.sending.set(false);
    this.step.set('code');
  }

  protected async verify(code: string) {
    this.codeState.set('idle');
    await delay(null, 800);
    if (code === '000000') {
      this.codeState.set('error');
      return;
    }
    this.codeState.set('success');
    this.api.signUp({
      fullName: this.fullName(),
      phone: `+381 ${this.phone()}`,
      email: this.email(),
    });
    this.router.navigate(['/panel/profil/korak', 1]);
  }
}
