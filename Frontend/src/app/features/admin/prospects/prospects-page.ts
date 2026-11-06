import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore, newId } from '../../../demo/demo-store';
import { AdminApi } from '../../../core/api/admin-api';
import { Prospect, ProspectStatus } from '../../../core/models';
import { ADMIN_CATEGORY, CATEGORY_ORDER } from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { daysBetween, formatRelativeDay, todayIso } from '../../../shared/util/dates';
import {
  ADMIN_PAGE,
  AdminHeader,
  AdminTabs,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  ChoiceChip,
  INPUT,
  TabOption,
  TD,
  TH,
} from '../shared/admin-ui';

const STATUS: Record<ProspectStatus, { label: string; tone: BadgeTone }> = {
  todo: { label: 'Za poziv', tone: 'info' },
  visited: { label: 'Posećen', tone: 'neutral' },
  interested: { label: 'Zainteresovan', tone: 'success' },
  declined: { label: 'Odbio', tone: 'muted' },
};
const ORDER: ProspectStatus[] = ['todo', 'visited', 'interested', 'declined'];

type Tab = 'all' | ProspectStatus;

/** /admin/potencijalni — the team's own call list. Providers never see it. */
@Component({
  selector: 'app-prospects-page',
  imports: [RouterLink, Icon, Badge, Sheet, AdminHeader, AdminTabs, ChoiceChip],
  template: `
    <div [class]="page">
      <app-admin-header heading="Potencijalni ponuđači" sub="interna lista — ponuđači je ne vide">
        <button type="button" [class]="btnPrimary" (click)="openNew()">
          <app-icon name="plus" [size]="18" />Dodaj
        </button>
      </app-admin-header>

      <div class="flex flex-wrap items-end justify-between gap-3">
        <app-admin-tabs [tabs]="tabs()" [(selected)]="tab" label="Status" />
        <label
          class="flex h-10 w-full items-center gap-2 rounded-full border-[1.5px] border-border-input bg-surface px-3.5 focus-within:border-primary-600 tablet:w-[280px]"
        >
          <app-icon name="search" [size]="18" class="text-text-muted" />
          <input
            type="search"
            class="min-w-0 flex-1 bg-transparent focus:outline-none"
            placeholder="Pretraga"
            aria-label="Pretraga po nazivu ili kontaktu"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
          />
        </label>
      </div>

      <div [class]="card" class="hidden overflow-x-auto tablet:block">
        <table class="w-full border-collapse">
          <thead>
            <tr>
              @for (h of heads; track h) {
                <th scope="col" [class]="th">{{ h }}</th>
              }
              <th scope="col" [class]="th"><span class="sr-only">Akcija</span></th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.p.id) {
              <tr class="hover:bg-surface-muted">
                <th scope="row" [class]="td" class="text-left font-normal">
                  <button
                    type="button"
                    class="text-left font-bold hover:text-primary-700"
                    (click)="edit(r.p)"
                  >
                    {{ r.p.name }}</button
                  ><br /><span class="text-[13px] text-text-muted">{{ r.category }}</span>
                </th>
                <td [class]="td" class="text-[14px]">{{ r.p.contact }}</td>
                <td [class]="td" class="text-[14px]">{{ r.district }}</td>
                <td [class]="td">
                  <app-badge size="sm" [tone]="status[r.p.status].tone">{{
                    status[r.p.status].label
                  }}</app-badge>
                </td>
                <td [class]="td" class="max-w-[280px] text-[14px] text-text-secondary">
                  {{ r.p.note ?? '—' }}
                </td>
                <td [class]="td + ' text-[14px] whitespace-nowrap ' + r.nextTone">{{ r.next }}</td>
                <td [class]="td" class="text-right">
                  @if (r.p.providerId) {
                    <a
                      [routerLink]="['/admin/ponudjaci', r.p.providerId]"
                      [class]="btnSecondary"
                      class="h-9!"
                      >Profil</a
                    >
                  } @else if (r.p.status === 'interested') {
                    <a
                      routerLink="/admin/novi-ponudjac"
                      [queryParams]="{ potencijalni: r.p.id }"
                      [class]="btnSecondary"
                      class="h-9! whitespace-nowrap"
                      >Napravi profil</a
                    >
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td [class]="td" colspan="7" class="py-8 text-center text-text-secondary">
                  Nema nikoga u ovom prikazu.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <ul class="flex flex-col gap-2 tablet:hidden">
        @for (r of rows(); track r.p.id) {
          <li [class]="card" class="flex flex-col gap-1.5 p-3.5">
            <button
              type="button"
              class="flex items-start justify-between gap-2 text-left"
              (click)="edit(r.p)"
            >
              <span class="leading-5"
                ><strong>{{ r.p.name }}</strong
                ><br /><span class="text-[13px] text-text-muted"
                  >{{ r.category }} · {{ r.district }} · {{ r.p.contact }}</span
                ></span
              >
              <app-badge size="sm" [tone]="status[r.p.status].tone">{{
                status[r.p.status].label
              }}</app-badge>
            </button>
            @if (r.p.note) {
              <span class="text-[14px] text-text-secondary">{{ r.p.note }}</span>
            }
            <span class="flex items-center justify-between gap-2">
              <span [class]="'text-[13px] ' + r.nextTone">{{
                r.p.nextStep ? 'Sledeći korak: ' + r.next : ''
              }}</span>
              @if (!r.p.providerId && r.p.status === 'interested') {
                <a
                  routerLink="/admin/novi-ponudjac"
                  [queryParams]="{ potencijalni: r.p.id }"
                  [class]="btnSecondary"
                  class="h-9!"
                  >Napravi profil</a
                >
              }
            </span>
          </li>
        }
      </ul>
    </div>

    <app-sheet
      [(open)]="editing"
      [heading]="draft().name && isEdit() ? draft().name : 'Novi potencijalni ponuđač'"
    >
      <div class="flex flex-col gap-3.5">
        <label class="flex flex-col gap-1.5">
          <span class="font-bold">Naziv</span>
          <input
            [class]="input"
            [value]="draft().name"
            (input)="set('name', $any($event.target).value)"
          />
        </label>
        @if (error()) {
          <p class="-mt-2 font-semibold text-danger-fg" role="alert">{{ error() }}</p>
        }
        <div class="grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-1.5">
            <span class="font-bold">Kategorija</span>
            <select [class]="input" (change)="set('category', $any($event.target).value)">
              @for (c of categories; track c.id) {
                <option [value]="c.id" [selected]="c.id === draft().category">{{ c.label }}</option>
              }
            </select>
          </label>
          <label class="flex flex-col gap-1.5">
            <span class="font-bold">Kvart</span>
            <select [class]="input" (change)="set('districtId', $any($event.target).value)">
              @for (d of districts(); track d.id) {
                <option [value]="d.id" [selected]="d.id === draft().districtId">
                  {{ d.name }}
                </option>
              }
            </select>
          </label>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="font-bold">Kontakt</span>
          <input
            [class]="input"
            placeholder="ime i telefon, e-pošta ili Instagram"
            [value]="draft().contact"
            (input)="set('contact', $any($event.target).value)"
          />
        </label>
        <span id="pp-status" class="font-bold">Status</span>
        <div class="-mt-1.5 flex flex-wrap gap-2" role="group" aria-labelledby="pp-status">
          @for (s of order; track s) {
            <app-choice-chip [selected]="draft().status === s" (click)="set('status', s)">{{
              status[s].label
            }}</app-choice-chip>
          }
        </div>
        <label class="flex flex-col gap-1.5">
          <span class="font-bold">Beleška</span>
          <textarea
            rows="3"
            class="rounded-[10px] border-[1.5px] border-border-input px-3 py-2.5 focus:border-primary-600 focus:outline-none"
            [value]="draft().note ?? ''"
            (input)="set('note', $any($event.target).value)"
          ></textarea>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="font-bold">Sledeći korak</span>
          <input
            type="date"
            [class]="input"
            [value]="draft().nextStep ?? ''"
            (input)="set('nextStep', $any($event.target).value || undefined)"
          />
        </label>
      </div>
      <ng-container sheetFooter>
        <button
          type="button"
          [class]="btnSecondary"
          class="h-12! flex-1"
          (click)="editing.set(false)"
        >
          Odustani
        </button>
        <button type="button" [class]="btnPrimary" class="h-12! flex-1" (click)="save()">
          Sačuvaj
        </button>
      </ng-container>
    </app-sheet>
  `,
})
export class ProspectsPage {
  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly th = TH;
  protected readonly td = TD;
  protected readonly input = INPUT;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly status = STATUS;
  protected readonly order = ORDER;
  protected readonly heads = ['Naziv', 'Kontakt', 'Kvart', 'Status', 'Beleška', 'Sledeći korak'];
  protected readonly categories = CATEGORY_ORDER.map((c) => ({
    id: c,
    label: ADMIN_CATEGORY[c].one,
  }));

  protected readonly tab = signal<Tab>('all');
  protected readonly query = signal('');
  protected readonly editing = signal(false);
  protected readonly isEdit = signal(false);
  protected readonly draft = signal<Prospect>(this.blank());
  protected readonly error = signal<string | undefined>(undefined);

  protected readonly districts = computed(
    () => this.store.cities().find((c) => c.id === 'novi-sad')?.districts ?? [],
  );

  protected readonly tabs = computed<TabOption<Tab>[]>(() => {
    const list = this.store.prospects();
    return [
      { id: 'all', label: 'Svi', count: list.length },
      ...ORDER.map((s) => ({
        id: s,
        label: STATUS[s].label,
        count: list.filter((p) => p.status === s).length,
      })),
    ];
  });

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const today = todayIso();
    return this.store
      .prospects()
      .filter(
        (p) =>
          (this.tab() === 'all' || p.status === this.tab()) &&
          (!q || p.name.toLowerCase().includes(q) || p.contact.toLowerCase().includes(q)),
      )
      .map((p) => {
        const late = p.nextStep ? daysBetween(today, p.nextStep) < 0 : false;
        return {
          p,
          category: ADMIN_CATEGORY[p.category].one,
          district: this.districts().find((d) => d.id === p.districtId)?.name ?? '—',
          next: p.nextStep ? formatRelativeDay(p.nextStep) : '—',
          nextTone: late
            ? 'font-semibold text-danger-fg'
            : p.nextStep === today
              ? 'font-semibold text-primary-700'
              : '',
        };
      });
  });

  private blank(): Prospect {
    return {
      id: newId('pp'),
      name: '',
      category: 'venue',
      contact: '',
      districtId: 'centar',
      status: 'todo',
    };
  }

  protected openNew() {
    this.draft.set(this.blank());
    this.isEdit.set(false);
    this.error.set(undefined);
    this.editing.set(true);
  }

  protected edit(p: Prospect) {
    this.draft.set(structuredClone(p));
    this.isEdit.set(true);
    this.error.set(undefined);
    this.editing.set(true);
  }

  protected set<K extends keyof Prospect>(key: K, value: Prospect[K]) {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected save() {
    if (this.draft().name.trim().length < 2) {
      this.error.set('Upišite naziv.');
      return;
    }
    this.api.saveProspect({ ...this.draft(), name: this.draft().name.trim() });
    this.editing.set(false);
    this.toast.show(this.isEdit() ? 'Sačuvano.' : `${this.draft().name.trim()} je na listi.`);
  }
}
