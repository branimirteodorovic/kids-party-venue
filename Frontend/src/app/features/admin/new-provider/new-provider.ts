import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi } from '../../../core/api/admin-api';
import { InviteChannel, ProviderCategory } from '../../../core/models';
import { ADMIN_CATEGORY, CATEGORY_ORDER } from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import { ToastService } from '../../../shared/ui/feedback/toast';
import {
  ADMIN_PAGE,
  AdminHeader,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  ChoiceChip,
  INPUT,
} from '../shared/admin-ui';

const STEPS: { n: number; label: string; owner?: boolean }[] = [
  { n: 1, label: 'Osnovno' },
  { n: 2, label: 'Slike' },
  { n: 3, label: 'Kapacitet i pogodnosti' },
  { n: 4, label: 'Paketi i ponuda' },
  { n: 5, label: 'Česta pitanja', owner: true },
  { n: 6, label: 'Kapara i otkazivanje', owner: true },
  { n: 7, label: 'Termini', owner: true },
  { n: 8, label: 'Pregled' },
];

const CHANNELS: { id: InviteChannel; label: string; icon: string }[] = [
  { id: 'viber', label: 'Viber', icon: 'message-circle' },
  { id: 'sms', label: 'SMS', icon: 'smartphone' },
  { id: 'email', label: 'Email', icon: 'mail' },
];

/** /admin/novi-ponudjac(?potencijalni=…) — a profile made for the owner, then a link to claim it. */
@Component({
  selector: 'app-new-provider',
  imports: [Icon, AdminHeader, ChoiceChip],
  template: `
    <div [class]="page" class="max-w-[1180px]!">
      <app-admin-header
        heading="Novi ponuđač"
        sub="Pravite profil u ime vlasnika. Isti koraci kao kod ponuđača; ono što ne znate ostavite vlasniku."
      />

      <div class="grid items-start gap-5 desktop:grid-cols-[1fr_440px]">
        <div class="flex flex-col gap-4">
          <section
            [class]="card"
            class="flex flex-col gap-3.5 p-4 tablet:p-5"
            aria-labelledby="np-basic"
          >
            <h2 id="np-basic" class="text-lg">
              Novi ponuđač{{ name().trim() ? ' · ' + name().trim() : '' }}
            </h2>
            <span class="-mt-2 text-text-secondary">{{ summary() }}</span>
            <label class="flex flex-col gap-1.5">
              <span class="font-bold">Naziv</span>
              <input
                [class]="input"
                [value]="name()"
                placeholder="npr. Torte Mila"
                [attr.aria-invalid]="!!errors()['name'] || null"
                (input)="name.set($any($event.target).value)"
              />
            </label>
            @if (errors()['name']) {
              <p class="-mt-2 font-semibold text-danger-fg" role="alert">{{ errors()['name'] }}</p>
            }
            <div class="grid gap-3 tablet:grid-cols-3">
              <label class="flex flex-col gap-1.5">
                <span class="font-bold">Kategorija</span>
                <select
                  [class]="input"
                  [value]="category()"
                  (change)="category.set($any($event.target).value)"
                >
                  @for (c of categories; track c.id) {
                    <option [value]="c.id" [selected]="c.id === category()">{{ c.label }}</option>
                  }
                </select>
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="font-bold">Grad</span>
                <select
                  [class]="input"
                  [value]="cityId()"
                  (change)="cityId.set($any($event.target).value)"
                >
                  @for (c of cities(); track c.id) {
                    <option [value]="c.id" [selected]="c.id === cityId()">{{ c.name }}</option>
                  }
                </select>
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="font-bold">Kvart</span>
                <select
                  [class]="input"
                  [value]="districtId()"
                  (change)="districtId.set($any($event.target).value)"
                >
                  @for (d of districts(); track d.id) {
                    <option [value]="d.id" [selected]="d.id === districtId()">{{ d.name }}</option>
                  } @empty {
                    <option value="">Ceo grad</option>
                  }
                </select>
              </label>
            </div>
          </section>

          <ol [class]="card" class="flex flex-col p-2" aria-label="Koraci profila">
            @for (s of steps; track s.n) {
              <li class="flex min-h-12 items-center gap-3 rounded-[12px] px-2.5">
                @if (s.owner) {
                  <span
                    class="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-border-input text-[13px] font-bold text-text-muted"
                    >{{ s.n }}</span
                  >
                  <span class="flex-1">{{ s.label }}</span>
                  <span class="text-[13px] font-semibold text-text-muted">ostavljeno vlasniku</span>
                } @else {
                  <span
                    class="flex size-7 shrink-0 items-center justify-center rounded-full bg-success-fg text-white"
                    ><app-icon name="check" [size]="16"
                  /></span>
                  <span class="flex-1">{{ s.label }}</span>
                  <span class="text-[13px] font-semibold text-success-fg">gotovo</span>
                }
              </li>
            }
            <li class="flex min-h-12 items-center gap-3 rounded-[12px] bg-primary-50 px-2.5">
              <span
                class="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-600 text-[13px] font-bold text-white"
                >9</span
              >
              <strong class="flex-1">Pozivnica vlasniku</strong>
              <span class="text-[13px] font-bold text-primary-700">sada</span>
            </li>
          </ol>
        </div>

        <section
          [class]="card"
          class="flex flex-col gap-3.5 p-4 tablet:p-5"
          aria-labelledby="np-invite"
        >
          <h2 id="np-invite" class="text-lg">Pozovite vlasnika da preuzme profil</h2>
          <label class="flex flex-col gap-1.5">
            <span class="font-bold">Ime vlasnika</span>
            <input
              [class]="input"
              [value]="ownerName()"
              autocomplete="off"
              [attr.aria-invalid]="!!errors()['owner'] || null"
              (input)="ownerName.set($any($event.target).value)"
            />
          </label>
          @if (errors()['owner']) {
            <p class="-mt-2 font-semibold text-danger-fg" role="alert">{{ errors()['owner'] }}</p>
          }
          <label class="flex flex-col gap-1.5">
            <span class="font-bold">{{ via() === 'email' ? 'E-pošta' : 'Telefon' }}</span>
            <input
              [class]="input"
              [type]="via() === 'email' ? 'email' : 'tel'"
              [value]="contact()"
              [placeholder]="via() === 'email' ? 'ime@primer.rs' : '+381 6x xxx xxxx'"
              [attr.aria-invalid]="!!errors()['contact'] || null"
              (input)="contact.set($any($event.target).value)"
            />
          </label>
          @if (errors()['contact']) {
            <p class="-mt-2 font-semibold text-danger-fg" role="alert">{{ errors()['contact'] }}</p>
          }
          <span id="np-how" class="font-bold">Kako da pošaljemo?</span>
          <div class="flex flex-wrap gap-2" role="group" aria-labelledby="np-how">
            @for (c of channels; track c.id) {
              <app-choice-chip [selected]="via() === c.id" (click)="via.set(c.id)"
                ><app-icon [name]="c.icon" [size]="18" />{{ c.label }}</app-choice-chip
              >
            }
          </div>
          <div class="flex flex-col gap-1">
            <span class="text-[13px] font-semibold text-text-muted"
              >{{ firstName() || 'Vlasnik' }} dobija</span
            >
            <p class="rounded-[16px] rounded-tl-[4px] bg-surface-sunken px-3.5 py-2.5 text-[15px]">
              {{ message() }}
            </p>
          </div>
          <div class="rounded-[12px] bg-surface-muted px-3.5 py-3 text-[15px]">
            <strong>Šta se dešava posle</strong>
            <ol class="mt-1 flex list-decimal flex-col gap-0.5 pl-5 text-text-secondary">
              <li>{{ firstName() || 'Vlasnik' }} otvara link i postavlja lozinku (ili Google).</li>
              <li>Dopunjuje pravila, kaparu i termine.</li>
              <li>Profil je do tada Nacrt — roditelji ga ne vide.</li>
            </ol>
          </div>
          <button type="button" [class]="btnPrimary" class="h-12!" (click)="save(true)">
            <app-icon name="send" [size]="18" />Pošalji pozivnicu
          </button>
          <button type="button" [class]="btnSecondary" class="h-12!" (click)="save(false)">
            Sačuvaj kao nacrt, pošalji kasnije
          </button>
        </section>
      </div>
    </div>
  `,
})
export class NewProvider {
  /** ?potencijalni=pp-mila: start from an entry on the prospects list. */
  readonly potencijalni = input<string>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly input = INPUT;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly steps = STEPS;
  protected readonly channels = CHANNELS;
  protected readonly categories = CATEGORY_ORDER.map((c) => ({
    id: c,
    label: ADMIN_CATEGORY[c].one,
  }));

  private readonly prospect = computed(() =>
    this.store.prospects().find((p) => p.id === this.potencijalni()),
  );

  protected readonly name = linkedSignal(() => this.prospect()?.name ?? '');
  protected readonly category = linkedSignal<ProviderCategory>(
    () => this.prospect()?.category ?? 'venue',
  );
  protected readonly cityId = signal('novi-sad');
  protected readonly districtId = linkedSignal(
    () => this.prospect()?.districtId ?? this.districts()[0]?.id ?? '',
  );
  protected readonly ownerName = linkedSignal(() => this.prospect()?.person ?? '');
  protected readonly contact = linkedSignal(() => this.prospect()?.phone ?? '');
  protected readonly via = signal<InviteChannel>('viber');
  protected readonly errors = signal<Record<string, string>>({});

  protected readonly cities = computed(() =>
    [...this.store.cities()].sort((a, b) => Number(b.open) - Number(a.open)),
  );
  protected readonly districts = computed(
    () => this.store.cities().find((c) => c.id === this.cityId())?.districts ?? [],
  );
  protected readonly firstName = computed(() => this.ownerName().trim().split(/\s+/)[0]);
  protected readonly summary = computed(() => {
    const district = this.districts().find((d) => d.id === this.districtId())?.name;
    const city = this.store.cities().find((c) => c.id === this.cityId())?.name;
    return `${ADMIN_CATEGORY[this.category()].one} · ${district ?? city} · profil popunjen 70%`;
  });
  protected readonly message = computed(() => {
    const hello = this.firstName() ? `Zdravo ${this.firstName()}` : 'Zdravo';
    return `${hello}, napravili smo profil za ${this.name().trim() || 'vaš prostor'} na Slavljenik.rs. Pogledajte ga i preuzmite besplatno — link važi 7 dana: [LINK]`;
  });

  protected save(send: boolean) {
    const e: Record<string, string> = {};
    if (this.name().trim().length < 2) e['name'] = 'Upišite naziv kako ga roditelji znaju.';
    if (send && !this.firstName()) e['owner'] = 'Upišite ime vlasnika, da poruka bude lična.';
    const c = this.contact().trim();
    if (
      send &&
      (this.via() === 'email' ? !/^\S+@\S+\.\S+$/.test(c) : c.replace(/\D/g, '').length < 9)
    ) {
      e['contact'] =
        this.via() === 'email' ? 'Upišite e-poštu, npr. ime@primer.rs' : 'Upišite broj telefona.';
    }
    this.errors.set(e);
    if (Object.keys(e).length) return;
    const id = this.api.createProvider({
      name: this.name(),
      category: this.category(),
      cityId: this.cityId(),
      districtId: this.districtId(),
      ownerName: this.ownerName(),
      ownerPhone: c,
      via: this.via(),
      send,
      prospectId: this.potencijalni(),
    });
    this.toast.show(
      send
        ? `Pozivnica je poslata. ${this.firstName()} ima 7 dana da preuzme profil.`
        : 'Profil je sačuvan kao nacrt.',
    );
    this.router.navigate(send ? ['/admin/ponudjaci', id, 'pozivnice'] : ['/admin/ponudjaci', id]);
  }
}
