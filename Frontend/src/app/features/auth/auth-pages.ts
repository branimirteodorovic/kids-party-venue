import { booleanAttribute, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Logo } from '../../shared/ui/logo/logo';
import { Icon } from '../../shared/ui/icon/icon';
import { Field } from '../../shared/ui/form/field';
import { Input } from '../../shared/ui/form/input';
import { Checkbox } from '../../shared/ui/form/checkbox';
import { Banner } from '../../shared/ui/feedback/banner';
import { Photo } from '../../shared/ui/media/photo';
import { Illustration } from '../../shared/ui/feedback/illustration';
import { SessionService } from '../../core/session';
import { DemoStore } from '../../demo/demo-store';
import { OWNER_LOOMPA } from '../../demo/seed/providers';

/** "Slavljenik.rs za ponuđače" header used by the sign-in and invitation screens. */
@Component({
  selector: 'app-provider-header',
  imports: [RouterLink, Logo],
  template: `
    <header
      class="flex h-16 items-center border-b border-surface-sunken bg-surface px-4 tablet:px-8"
    >
      <a routerLink="/" class="flex items-center gap-2 text-text no-underline hover:text-text">
        <app-logo [size]="32" [textSize]="20" />
        <span class="text-caption font-semibold text-text-muted">za ponuđače</span>
      </a>
    </header>
  `,
})
export class ProviderHeader {}

/** Password field with "Prikaži" and a plain-language strength hint. */
@Component({
  selector: 'app-password-field',
  imports: [Icon],
  template: `
    <div class="flex flex-col gap-1.5">
      <label [for]="inputId()" class="font-semibold">{{ label() }}</label>
      <span
        class="flex h-14 overflow-hidden rounded-md bg-surface"
        [class]="
          invalid()
            ? 'border-2 border-danger-fg'
            : 'border-[1.5px] border-border-input focus-within:border-primary-600 focus-within:shadow-[0_0_0_0.5px_var(--color-primary-600)]'
        "
      >
        <input
          [id]="inputId()"
          [type]="visible() ? 'text' : 'password'"
          [attr.autocomplete]="autocomplete()"
          class="min-w-0 flex-1 bg-transparent px-4 text-body-lg focus:outline-none"
          [value]="value()"
          (input)="value.set($any($event.target).value)"
        />
        <button
          type="button"
          class="px-4 font-semibold text-primary-600"
          (click)="visible.set(!visible())"
        >
          {{ visible() ? 'Sakrij' : 'Prikaži' }}
        </button>
      </span>
      @if (showStrength() && value()) {
        <span class="flex items-start gap-1.5 text-caption" [class]="strength().tone">
          <app-icon [name]="strength().icon" [size]="18" />{{ strength().text }}
        </span>
      }
    </div>
  `,
})
export class PasswordField {
  readonly value = signal('');
  readonly label = input('Lozinka');
  readonly inputId = input('password');
  readonly autocomplete = input('current-password');
  readonly showStrength = input(false, { transform: booleanAttribute });
  readonly invalid = input(false);
  protected readonly visible = signal(false);

  protected readonly strength = computed(() => {
    const v = this.value();
    if (v.length < 8)
      return {
        tone: 'text-danger-fg',
        icon: 'circle-alert',
        text: 'Prekratka — najmanje 8 znakova.',
      };
    if (v.length < 12 && !/\s/.test(v))
      return {
        tone: 'text-warning-fg',
        icon: 'triangle-alert',
        text: 'Može, ali lako se pogađa. Dodajte još jednu reč — npr. „loompa7 adice“.',
      };
    return {
      tone: 'text-success-fg',
      icon: 'circle-check',
      text: 'Odlična lozinka — laka za pamćenje, teška za pogađanje.',
    };
  });
}

/** /prijava — owners sign in. Any password works in the demo, except an empty one. */
@Component({
  selector: 'app-sign-in',
  imports: [RouterLink, ProviderHeader, Icon, Field, Input, Checkbox, Banner, PasswordField],
  template: `
    <app-provider-header />
    <div
      class="mx-auto grid max-w-[1100px] gap-10 px-4 pt-8 pb-16 tablet:px-8 desktop:grid-cols-2 desktop:items-center desktop:pt-16"
    >
      <div class="hidden flex-col gap-6 desktop:flex">
        <h1 class="text-[40px] leading-[48px]">Upiti, kalendar i profil — na jednom mestu.</h1>
        <ul class="flex flex-col gap-4 text-body-lg">
          @for (b of benefits; track b.text) {
            <li class="flex items-center gap-3">
              <span
                class="flex size-11 items-center justify-center rounded-full bg-primary-50 text-primary-600"
                ><app-icon [name]="b.icon" [size]="22" /></span
              >{{ b.text }}
            </li>
          }
        </ul>
      </div>
      <form
        class="flex w-full max-w-[440px] flex-col gap-4 justify-self-center rounded-lg desktop:border desktop:border-border desktop:bg-surface desktop:p-8"
        (submit)="signIn($event)"
      >
        <h1 class="text-[28px] desktop:text-h2-lg">Prijava</h1>
        @if (error()) {
          <app-banner tone="danger"
            >Lozinka nije tačna. Pokušajte ponovo ili pošaljite sebi novu.</app-banner
          >
        }
        <app-field label="Email ili broj telefona" for="si-user">
          <input
            appInput
            id="si-user"
            autocomplete="username"
            [value]="user()"
            (input)="user.set($any($event.target).value)"
          />
        </app-field>
        <app-password-field [invalid]="error()" inputId="si-pass" />
        <div class="flex items-center justify-between">
          <app-checkbox [(checked)]="remember">Zapamti me na ovom telefonu</app-checkbox>
        </div>
        <a href="#" class="-mt-2 self-start font-semibold" (click)="$event.preventDefault()"
          >Zaboravljena lozinka?</a
        >
        <button
          type="submit"
          class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
        >
          Prijavi se
        </button>
        <span class="text-center text-caption text-text-muted">ili</span>
        <button
          type="button"
          class="flex h-14 items-center justify-center gap-2 rounded-[14px] border-2 border-border-strong bg-surface font-bold hover:bg-surface-muted"
          (click)="enter()"
        >
          <span class="font-heading text-lg font-extrabold text-info-fg">G</span>Nastavi preko
          Google naloga
        </button>
        <app-banner tone="info" icon="wand-sparkles" heading="Demo"
          >Upisani su podaci Loompa Landa. Bilo koja lozinka prolazi.</app-banner
        >
        <div class="flex flex-col gap-1 border-t border-surface-sunken pt-4 text-text-secondary">
          <span
            >Imate rođendaonicu?
            <a routerLink="/za-ponudjace" class="font-semibold"
              >Dodajte je na Slavljenik.rs</a
            ></span
          >
          <span
            >Roditelj ste? <a routerLink="/moje-proslave" class="font-semibold">Moje proslave</a> ne
            traže lozinku.</span
          >
        </div>
      </form>
    </div>
  `,
})
export class SignIn {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  protected readonly user = signal('loompa.land@outlook.com');
  protected readonly remember = signal(true);
  protected readonly error = signal(false);
  protected readonly benefits = [
    { icon: 'check', text: 'Prihvatite upit jednim dodirom' },
    { icon: 'calendar-days', text: 'Termini se sami ažuriraju' },
    { icon: 'banknote', text: 'Kapare i rokovi pod kontrolom' },
  ];

  protected signIn(event: Event) {
    event.preventDefault();
    const pass = (document.getElementById('si-pass') as HTMLInputElement | null)?.value ?? '';
    if (!pass) {
      this.error.set(true);
      return;
    }
    this.enter();
  }

  protected enter() {
    this.session.signInOwner(OWNER_LOOMPA);
    this.router.navigateByUrl('/panel');
  }
}

/** /poziv/:token — the owner takes over a profile the portal prepared. Token "istekao" shows the expired link. */
@Component({
  selector: 'app-invite',
  imports: [RouterLink, ProviderHeader, Icon, Photo, Illustration, PasswordField],
  template: `
    <app-provider-header />
    @let p = provider();
    @if (token() === 'istekao') {
      <div class="mx-auto flex max-w-[480px] flex-col gap-4 px-4 pt-10 pb-16 text-center">
        <app-illustration name="link" class="self-center" />
        <h1 class="text-[28px]">Link je istekao</h1>
        <p class="text-text-secondary">
          Zbog bezbednosti, link za preuzimanje profila važi 7 dana. Vaš profil {{ p.name }} je i
          dalje tu — samo vam treba novi link.
        </p>
        @if (!resent()) {
          <button
            type="button"
            class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="resent.set(true)"
          >
            Pošalji mi novi link
          </button>
          <span class="text-caption text-text-muted">Stiže na Viber i SMS na +381 63 ••• 0101</span>
        } @else {
          <span
            class="flex items-center justify-center gap-2 rounded-md bg-success-bg p-3.5 text-success-fg"
            ><app-icon name="check" [size]="20" />Novi link je poslat. Otvorite poruku od
            Slavljenik.rs.</span
          >
        }
        <span class="text-caption text-text-muted"
          >Ne stiže poruka? Pozovite nas: 021 123 4567 · radnim danima 9–17 h</span
        >
      </div>
    } @else {
      <div
        class="mx-auto grid max-w-[1000px] gap-8 px-4 pt-6 pb-16 tablet:px-8 desktop:grid-cols-2 desktop:pt-12"
      >
        @if (step() < 2) {
          <section class="flex-col gap-4" [class]="step() === 1 ? 'hidden desktop:flex' : 'flex'">
            <h1 class="text-[28px] leading-9 desktop:text-[36px] desktop:leading-[44px]">
              Zdravo, Loompa Land!
            </h1>
            <p class="text-body-lg text-text-secondary">
              Pripremili smo profil za <strong class="text-text">{{ p.name }}</strong
              >. Pogledajte ga i preuzmite — traje jedan minut.
            </p>
            <div class="overflow-hidden rounded-lg border border-border bg-surface">
              <app-photo [photo]="p.photos[0]" class="h-44" [iconSize]="28">
                <span
                  class="absolute right-3 bottom-3 inline-flex h-7 items-center rounded-full bg-ink/72 px-2.5 text-[13px] font-semibold text-white"
                  >{{ p.photos.length }} slika</span
                >
              </app-photo>
              <div class="flex flex-col gap-1.5 p-4">
                <strong class="text-body-lg">{{ p.name }}</strong>
                <span class="text-text-muted">{{ p.address }}, {{ p.area }}</span>
                <span class="flex flex-wrap gap-x-3 text-caption text-text-secondary">
                  <span>do {{ p.kidsCapacity }} dece</span
                  ><span>{{ p.packages.length }} paketa</span><span>Parking</span>
                </span>
              </div>
            </div>
            <span
              class="flex items-center gap-3 rounded-md bg-surface-muted p-3.5 text-caption text-text-secondary"
            >
              <span
                class="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-100 font-bold text-primary-800"
                >NJ</span
              >
              Poziv vam šalje Nikola iz Slavljenik.rs. Profil je pripremljen po razgovoru sa vama.
            </span>
            @if (step() === 0) {
              <button
                type="button"
                class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
                (click)="step.set(1)"
              >
                Preuzmi profil
              </button>
              <a href="#" class="self-center font-semibold" (click)="$event.preventDefault()"
                >Nešto nije tačno? Javite nam</a
              >
            }
          </section>
        }
        @if (step() === 1) {
          <section
            class="flex flex-col gap-4 rounded-lg desktop:border desktop:border-border desktop:bg-surface desktop:p-8"
          >
            <span class="text-caption text-text-muted">Korak 2 od 2 · {{ p.name }}</span>
            <h2 class="text-[26px]">Izaberite lozinku</h2>
            <p class="text-text-secondary">Sa njom ćete ulaziti u svoj profil.</p>
            <span class="rounded-md bg-surface-muted p-3.5 text-caption"
              >Prijavljujete se sa <strong>loompa.land&#64;outlook.com</strong> ili
              <strong>+381 64 222 3344</strong></span
            >
            <app-password-field
              label="Nova lozinka"
              inputId="inv-pass"
              autocomplete="new-password"
              showStrength
            />
            <button
              type="button"
              class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
              (click)="finish()"
            >
              Sačuvaj i uđi
            </button>
            <span class="text-center text-caption text-text-muted">ili</span>
            <button
              type="button"
              class="flex h-14 items-center justify-center gap-2 rounded-[14px] border-2 border-border-strong bg-surface font-bold hover:bg-surface-muted"
              (click)="finish()"
            >
              <span class="font-heading text-lg font-extrabold text-info-fg">G</span>Nastavi preko
              Google naloga
            </button>
            <span class="text-center text-caption text-text-muted"
              >Bez lozinke — koristite nalog sa loompa.land&#64;outlook.com</span
            >
          </section>
        }
        @if (step() === 2) {
          <section class="flex flex-col gap-4 desktop:col-span-2 desktop:mx-auto desktop:w-[520px]">
            <div
              class="flex flex-col items-center gap-2 rounded-lg bg-success-bg px-4 py-6 text-center"
            >
              <app-illustration name="success" />
              <h1 class="text-h1">Sve je spremno!</h1>
              <p class="text-text-secondary">
                Roditelji već mogu da vide {{ p.name }} i da vam šalju upite.
              </p>
            </div>
            <a
              [routerLink]="['/prostor', p.slug]"
              class="flex items-center gap-3 rounded-lg border border-border bg-surface p-3.5 text-text no-underline hover:text-text"
            >
              <app-photo
                [photo]="p.photos[0]"
                [showLabel]="false"
                [showIcon]="false"
                class="size-14 rounded-md"
              />
              <span class="flex flex-1 flex-col"
                ><strong>{{ p.name }}</strong
                ><span class="text-caption text-text-muted"
                  >{{ p.area }} · do {{ p.kidsCapacity }} dece</span
                ></span
              >
              <span class="inline-flex items-center gap-1 text-caption font-bold text-success-fg"
                ><app-icon name="eye" [size]="16" />Vidljiv</span
              >
            </a>
            <div class="flex flex-col gap-1">
              <div class="flex items-baseline justify-between">
                <h2 class="font-sans text-body-lg font-bold">3 stvari koje vredi proveriti</h2>
                <span class="text-caption text-text-muted">0 od 3</span>
              </div>
              @for (t of todo; track t.title) {
                <a
                  [routerLink]="t.link"
                  class="flex items-center gap-3 border-b border-surface-sunken py-3 text-text no-underline hover:text-text"
                >
                  <span class="size-6 shrink-0 rounded-full border-2 border-border-input"></span>
                  <span class="flex flex-1 flex-col"
                    ><strong>{{ t.title }}</strong
                    ><span class="text-caption text-text-muted">{{ t.note }}</span></span
                  >
                  <app-icon name="chevron-right" [size]="20" class="text-text-muted" />
                </a>
              }
              <span class="pt-2 text-caption text-text-muted"
                >Ništa od ovoga nije obavezno — možete i kasnije, sa početne strane.</span
              >
            </div>
            <a
              routerLink="/panel"
              class="flex h-14 items-center justify-center rounded-[14px] bg-primary-600 text-button font-bold text-white no-underline hover:bg-primary-700 hover:text-white"
              >Idi na početnu</a
            >
          </section>
        }
      </div>
    }
  `,
})
export class Invite {
  readonly token = input('demo');

  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  protected readonly step = signal(0);
  protected readonly resent = signal(false);
  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.id === 'loompa-land')!,
  );
  protected readonly todo = [
    {
      title: 'Proverite pakete i cene',
      note: '3 paketa — da li su cene tačne?',
      link: '/panel/profil',
    },
    {
      title: 'Podesite termine',
      note: 'Označite dane kad ste već zauzeti',
      link: '/panel/kalendar/podesavanje',
    },
    { title: 'Dodajte još slika', note: 'Roditelji prvo gledaju slike', link: '/panel/profil' },
  ];

  protected finish() {
    this.session.signInOwner(OWNER_LOOMPA);
    this.step.set(2);
  }
}
