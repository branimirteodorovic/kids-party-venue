import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Sheet, ConfirmDialog } from '../shared/ui/feedback/sheet';
import { Icon } from '../shared/ui/icon/icon';
import { SessionService } from '../core/session';
import { DemoStore } from './demo-store';
import { DemoRole } from '../core/models';
import { ToastService } from '../shared/ui/feedback/toast';
import { formatFull } from '../shared/util/dates';
import { OWNER_DRAGAN } from './seed/providers';
import { CompareState } from '../features/public/compare/compare-state';
import { PlanApi } from '../core/api/plan-api';
import { ChangeApi } from '../core/api/change-api';
import { AccountApi } from '../core/api/account-api';

interface Jump {
  label: string;
  link: string;
  query?: Record<string, string>;
  /** Changes the demo state before jumping. */
  run?: () => void;
}

/** A small tab on the left edge: switch between parent, owner and admin, jump to key screens, reset. */
@Component({
  selector: 'app-demo-switcher',
  imports: [Sheet, ConfirmDialog, Icon, RouterLink],
  template: `
    <button
      type="button"
      class="fixed top-1/2 right-0 z-50 flex h-12 w-9 -translate-y-1/2 items-center justify-center rounded-l-full bg-ink/80 text-white shadow-window backdrop-blur hover:w-11 hover:bg-ink"
      aria-label="Demo: promeni ulogu"
      title="Demo: promeni ulogu"
      (click)="open.set(true)"
    >
      <app-icon name="wand-sparkles" [size]="18" />
    </button>

    <app-sheet [(open)]="open" heading="Demo" variant="sheet">
      <div class="flex flex-col gap-6 pb-2">
        <p class="text-caption text-text-muted">
          Svi podaci su izmišljeni i čuvaju se samo u ovom pregledaču. Datumi se računaju od danas
          ({{ today }}).
        </p>

        <section class="flex flex-col gap-2" aria-labelledby="demo-role">
          <h2 id="demo-role" class="font-sans text-label font-bold">Uloga</h2>
          @for (r of roles; track r.id) {
            <button
              type="button"
              class="flex items-center gap-3 rounded-lg p-3.5 text-left"
              [class]="
                role() === r.id
                  ? 'border-2 border-primary-600 bg-primary-50'
                  : 'border-[1.5px] border-border-strong hover:border-primary-300'
              "
              (click)="switchTo(r.id)"
            >
              <span
                class="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-primary-700"
              >
                <app-icon [name]="r.icon" [size]="22" />
              </span>
              <span class="flex flex-1 flex-col">
                <strong>{{ r.label }}</strong>
                <span class="text-caption text-text-muted">{{
                  r.id === 'owner' ? ownerLine() : r.note
                }}</span>
              </span>
              @if (role() === r.id) {
                <app-icon name="check" [size]="20" class="text-primary-600" />
              }
            </button>
          }
          @if (role() === 'owner') {
            <div class="flex flex-wrap gap-2 pt-1">
              @for (o of owners(); track o.id) {
                <button
                  type="button"
                  class="h-10 rounded-full px-3.5 text-caption font-semibold"
                  [class]="
                    o.id === session.owner().id
                      ? 'border-2 border-primary-600 bg-primary-50 text-primary-700'
                      : 'border-[1.5px] border-border-input'
                  "
                  (click)="switchOwner(o.id)"
                >
                  {{ o.fullName }}
                </button>
              }
            </div>
          }
        </section>

        <section class="flex flex-col gap-1" aria-labelledby="demo-jump">
          <h2 id="demo-jump" class="font-sans text-label font-bold">Brzi skokovi</h2>
          @for (j of jumps(); track j.label) {
            <a
              [routerLink]="j.link"
              [queryParams]="j.query"
              class="flex min-h-11 items-center justify-between border-b border-surface-sunken font-semibold text-text no-underline hover:text-primary-700"
              (click)="j.run?.(); open.set(false)"
            >
              {{ j.label }}<app-icon name="chevron-right" [size]="18" class="text-text-muted" />
            </a>
          }
        </section>

        <button
          type="button"
          class="flex h-12 items-center justify-center gap-2 rounded-md border-2 border-danger-border font-semibold text-danger-fg hover:bg-danger-bg"
          (click)="confirmReset.set(true)"
        >
          <app-icon name="rotate-ccw" [size]="20" />Resetuj demo podatke
        </button>
      </div>
    </app-sheet>

    <app-confirm-dialog
      [(open)]="confirmReset"
      heading="Vratiti demo na početak?"
      confirmLabel="Da, resetuj podatke"
      cancelLabel="Ne, zadrži"
      (confirmed)="reset()"
    >
      Poslati upiti, izmene kalendara i profila se brišu. Ovo se ne može poništiti.
    </app-confirm-dialog>
  `,
})
export class DemoSwitcher {
  protected readonly session = inject(SessionService);
  private readonly store = inject(DemoStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly compare = inject(CompareState);
  private readonly plan = inject(PlanApi);
  private readonly change = inject(ChangeApi);
  private readonly account = inject(AccountApi);

  protected readonly open = signal(false);
  protected readonly confirmReset = signal(false);
  protected readonly role = this.session.role;
  protected readonly owners = this.store.owners;
  protected readonly today = formatFull(this.store.snapshot().seedDate);

  protected readonly roles: { id: DemoRole; label: string; note: string; icon: string }[] = [
    {
      id: 'parent',
      label: 'Roditelj',
      note: 'Javni sajt: pretraga, profil, upit, praćenje',
      icon: 'users',
    },
    { id: 'owner', label: 'Vlasnik', note: '', icon: 'store' },
    {
      id: 'admin',
      label: 'Admin portala',
      note: 'Provera profila, ponuđači, gradovi, uplate',
      icon: 'shield-check',
    },
  ];

  protected readonly ownerLine = computed(() => {
    const o = this.session.owner();
    return `${o.fullName} · ${this.session.activeProvider().name}`;
  });

  protected readonly jumps = computed<Jump[]>(() => {
    switch (this.role()) {
      case 'owner':
        return [
          { label: 'Početna panela', link: '/panel' },
          { label: 'Upiti', link: '/panel/upiti' },
          { label: 'Kalendar', link: '/panel/kalendar' },
          {
            label: 'Last minute ponuda (kalendar)',
            link: '/panel/kalendar',
            query: { lastminute: 'radni' },
          },
          { label: 'Prvo podešavanje kalendara', link: '/panel/kalendar/podesavanje' },
          { label: 'Profil', link: '/panel/profil' },
          { label: 'Ponude (profil)', link: '/panel/profil/ponude' },
          { label: 'Novi prostor (čarobnjak)', link: '/panel/novi-prostor' },
          { label: 'Statistika', link: '/panel/statistika' },
          { label: 'Predlozi', link: '/panel/predlozi' },
          { label: 'Kalendar za vaš sajt', link: '/panel/kalendar-za-sajt' },
          { label: 'Pretplata', link: '/panel/pretplata' },
          { label: 'Plaćanje karticom', link: '/panel/pretplata/kartica' },
          {
            label: 'Grad još nije otvoren (Niš)',
            link: '/panel',
            run: () => {
              this.session.signInOwner(OWNER_DRAGAN);
              this.session.setActiveProvider('igraonica-zvoncic');
            },
          },
          { label: 'Poziv za preuzimanje profila', link: '/poziv/demo' },
        ];
      case 'admin':
        return [
          { label: 'Pregled', link: '/admin' },
          { label: 'Na proveri: Loompa Land', link: '/admin/na-proveri/loompa-land' },
          { label: 'Ponuđači', link: '/admin/ponudjaci' },
          {
            label: 'Pozivnice: Ketering Kod Bake',
            link: '/admin/ponudjaci/ketering-kod-bake/pozivnice',
          },
          { label: 'Istorija izmena', link: '/admin/ponudjaci/loompa-land/istorija' },
          { label: 'Akcije: sakrij profil', link: '/admin/ponudjaci/igraonica-zabac/akcije' },
          {
            label: 'Novi ponuđač → pozivnica',
            link: '/admin/novi-ponudjac',
            query: { potencijalni: 'pp-mila' },
          },
          { label: 'Potencijalni ponuđači', link: '/admin/potencijalni' },
          { label: 'Pretplate i uplate', link: '/admin/uplate' },
          { label: 'Recenzije', link: '/admin/recenzije' },
          { label: 'Ponude', link: '/admin/ponude' },
          { label: 'Šifarnici', link: '/admin/sifarnici' },
          { label: 'Gradovi: otvori Beograd', link: '/admin/gradovi/beograd' },
        ];
      default:
        return [
          { label: 'Početna', link: '/' },
          { label: 'Rezultati pretrage', link: '/pretraga' },
          {
            label: 'Samo ponude u pretrazi',
            link: '/pretraga',
            query: { grad: 'novi-sad', ponude: '1' },
          },
          { label: 'Profil: Loompa Land', link: '/prostor/loompa-land' },
          { label: 'Profil: Igraonica Balončić', link: '/prostor/igraonica-baloncic' },
          { label: 'Moje proslave', link: '/moje-proslave' },
          { label: 'Rođendaonice na Adicama', link: '/rodjendaonice/novi-sad/adice' },
          {
            label: 'Uporedi 3 rođendaonice',
            link: '/uporedi',
            run: () =>
              this.compare.set(['loompa-land', 'igraonica-baloncic', 'mali-svet-detelinara']),
          },
          ...this.reviewJump(),
          ...this.photosJump(),
          { label: 'Plan proslave', link: '/plan' },
          ...this.planJumps(),
          ...this.changeJumps(),
          ...this.accountJumps(),
          { label: 'Kalendar na sajtu rođendaonice', link: '/k/loompa-land' },
          { label: 'Za ponuđače', link: '/za-ponudjace' },
          { label: 'Prijava nove rođendaonice', link: '/registracija' },
        ];
    }
  });

  /** Jelena's last party, still waiting for her review. */
  private reviewJump(): Jump[] {
    const q = this.store.inquiries().find((i) => i.status === 'Completed' && i.reviewed === false);
    return q ? [{ label: 'Ocena posle proslave', link: `/ocena/${q.token}` }] : [];
  }

  /** A finished party with the photos the venue shared. */
  private photosJump(): Jump[] {
    const q = this.store.inquiries().find((i) => i.photos?.length);
    return q ? [{ label: 'Slike sa proslave', link: `/pracenje/${q.token}` }] : [];
  }

  /** The newest plan that was sent: its tracking page, and providers answering it. */
  private planJumps(): Jump[] {
    const sent = this.store
      .plans()
      .filter((p) => p.sentAt && p.id !== 'plan-vuk')
      .sort((a, b) => b.sentAt!.localeCompare(a.sentAt!))[0];
    if (!sent) return [];
    return [
      { label: 'Praćenje plana', link: `/plan/${sent.token}` },
      {
        label: 'Plan: ponuđači odgovaraju',
        link: `/plan/${sent.token}`,
        run: () => this.plan.simulateReplies(sent),
      },
    ];
  }

  /** Jelena's account and the birthday reminder (the account is made on the way). */
  private accountJumps(): Jump[] {
    const kid = this.store.account()?.kids[0];
    return [
      { label: 'Moj nalog', link: '/nalog' },
      kid
        ? { label: 'Podsetnik za rođendan (telefon)', link: `/podsetnik/${kid.id}/obavestenje` }
        : {
            label: 'Podsetnik za rođendan (telefon)',
            link: '/nalog',
            run: () => void this.account.signIn('google'),
          },
    ];
  }

  /** Vuk's confirmed party: change the number of guests, and providers answering it. */
  private changeJumps(): Jump[] {
    const venue = this.store.inquiries().find((q) => q.id === 'q-vuk7-igraonica-baloncic');
    if (!venue) return [];
    const link = `/pracenje/${venue.token}/izmena`;
    const jumps: Jump[] = [
      { label: 'Proslava sa 4 ponuđača (Vuk)', link: `/plan/${this.planToken('plan-vuk')}` },
      { label: 'Promena broja gostiju', link },
    ];
    const inv = this.store.invitations().find((i) => i.id === 'inv-vuk');
    if (inv) {
      jumps.push(
        { label: 'Pozivnica: spisak gostiju', link: `/pozivnica/${inv.id}/gosti` },
        { label: 'Pozivnica: kako je vide gosti', link: `/p/${inv.code}` },
      );
    }
    if (venue.changeRequest?.status === 'pending') {
      jumps.push({
        label: 'Izmena: ponuđači odgovaraju',
        link,
        run: () => this.change.simulateAnswers(this.change.bookingsFor(venue)),
      });
    }
    return jumps;
  }

  private planToken(id: string): string {
    return this.store.plans().find((p) => p.id === id)?.token ?? '';
  }

  protected switchTo(role: DemoRole) {
    if (role === 'owner') {
      this.session.signInOwner();
      this.router.navigateByUrl('/panel');
    } else {
      this.session.setRole(role);
      this.router.navigateByUrl(role === 'admin' ? '/admin' : '/');
    }
    this.open.set(false);
  }

  protected switchOwner(ownerId: string) {
    this.session.signInOwner(ownerId);
    this.router.navigateByUrl('/panel');
  }

  protected reset() {
    this.store.reset();
    this.open.set(false);
    this.toast.show('Demo je vraćen na početak.');
    this.router.navigateByUrl(
      this.role() === 'owner' ? '/panel' : this.role() === 'admin' ? '/admin' : '/',
    );
  }
}
