import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { Provider } from '../../../core/models';
import {
  activityText,
  ADMIN_CATEGORY,
  CATEGORY_ORDER,
  CLAIM_META,
  inactiveDays,
  planText,
  STATUS_META,
  STATUS_ORDER,
  subscriptionOf,
} from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import {
  ADMIN_PAGE,
  AdminHeader,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  FilterSelect,
  ProviderStatusBadge,
  TD,
  TH,
} from '../shared/admin-ui';

const PAGE_SIZE = 12;

interface Row {
  p: Provider;
  category: string;
  district: string;
  claim: { label: string; tone: string };
  plan: { label: string; tone: string };
  activity: string;
  inactive: boolean;
}

/** /admin/ponudjaci — every profile, with status, owner, subscription and last activity. */
@Component({
  selector: 'app-providers-page',
  imports: [RouterLink, Icon, AdminHeader, FilterSelect, ProviderStatusBadge],
  template: `
    <div [class]="page">
      <app-admin-header heading="Ponuđači" [sub]="sub()">
        <a routerLink="/admin/novi-ponudjac" [class]="btnPrimary"
          ><app-icon name="plus" [size]="18" />Novi ponuđač</a
        >
      </app-admin-header>

      <div class="flex flex-wrap items-center gap-2">
        <label
          class="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-full border-[1.5px] border-border-input bg-surface px-3.5 focus-within:border-primary-600 tablet:max-w-[320px]"
        >
          <app-icon name="search" [size]="18" class="text-text-muted" />
          <input
            type="search"
            class="min-w-0 flex-1 bg-transparent focus:outline-none"
            placeholder="Pretraga"
            aria-label="Pretraga po nazivu ili vlasniku"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
          />
        </label>
        <app-filter-select label="Grad" [options]="cityOptions()" [(value)]="city" />
        <app-filter-select label="Kategorija" [options]="categoryOptions" [(value)]="category" />
        <app-filter-select label="Status" [options]="statusOptions" [(value)]="status" />
        <app-filter-select label="Vlasnik" [options]="claimOptions" [(value)]="claim" />
        <app-filter-select label="Pretplata" [options]="planOptions" [(value)]="plan" />
        <button
          type="button"
          class="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5"
          [class]="
            inactiveOnly()
              ? 'border-2 border-primary-600 bg-primary-50 font-bold text-primary-800'
              : 'border-[1.5px] border-border-input bg-surface font-semibold'
          "
          [attr.aria-pressed]="inactiveOnly()"
          (click)="inactiveOnly.set(!inactiveOnly())"
        >
          @if (inactiveOnly()) {
            <app-icon name="check" [size]="16" />
          }
          Neaktivni 30+ dana
        </button>
      </div>

      <!-- Tablet and up: the table -->
      <div [class]="card" class="hidden overflow-x-auto tablet:block">
        <table class="w-full border-collapse">
          <thead>
            <tr>
              @for (h of heads; track h) {
                <th scope="col" [class]="th">{{ h }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (r of pageRows(); track r.p.id) {
              <tr class="hover:bg-surface-muted">
                <th scope="row" [class]="td" class="text-left font-normal">
                  <a
                    [routerLink]="['/admin/ponudjaci', r.p.id]"
                    class="font-bold text-text no-underline hover:text-primary-700"
                    >{{ r.p.name }}</a
                  ><br /><span class="text-[13px] text-text-muted">{{ r.category }}</span>
                </th>
                <td [class]="td">{{ r.district }}</td>
                <td [class]="td">
                  <span class="flex flex-col gap-0.5">
                    <app-provider-status [status]="r.p.status" />
                    @if (r.p.pendingChanges) {
                      <span class="text-[13px] font-semibold text-warning-fg"
                        >izmene na proveri</span
                      >
                    }
                  </span>
                </td>
                <td [class]="td + ' text-[14px] ' + r.claim.tone">{{ r.claim.label }}</td>
                <td [class]="td + ' text-[14px] whitespace-nowrap ' + r.plan.tone">
                  {{ r.plan.label }}
                </td>
                <td
                  [class]="td"
                  class="text-[14px] whitespace-nowrap"
                  [class.text-danger-fg]="r.inactive"
                  [class.font-semibold]="r.inactive"
                >
                  {{ r.activity }}
                </td>
              </tr>
            } @empty {
              <tr>
                <td [class]="td" colspan="6" class="py-8 text-center text-text-secondary">
                  Nema ponuđača za ove filtere.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Phone: cards -->
      <ul class="flex flex-col gap-2 tablet:hidden">
        @for (r of pageRows(); track r.p.id) {
          <li>
            <a
              [routerLink]="['/admin/ponudjaci', r.p.id]"
              [class]="card"
              class="flex flex-col gap-1.5 p-3.5 text-text no-underline hover:text-text"
            >
              <span class="flex items-start justify-between gap-2">
                <span class="leading-5"
                  ><strong>{{ r.p.name }}</strong
                  ><br /><span class="text-[13px] text-text-muted"
                    >{{ r.category }} · {{ r.district }}</span
                  ></span
                >
                <app-provider-status [status]="r.p.status" />
              </span>
              <span class="flex flex-wrap gap-x-3 text-[13px]">
                <span [class]="r.claim.tone">{{ r.claim.label }}</span>
                <span [class]="r.plan.tone">{{ r.plan.label }}</span>
                <span [class.text-danger-fg]="r.inactive" class="text-text-muted">{{
                  r.activity
                }}</span>
              </span>
            </a>
          </li>
        } @empty {
          <li class="py-6 text-center text-text-secondary">Nema ponuđača za ove filtere.</li>
        }
      </ul>

      @if (rows().length > pageSize) {
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span class="text-text-secondary">{{ from() }}–{{ to() }} od {{ rows().length }}</span>
          <div class="flex gap-2">
            <button
              type="button"
              [class]="btnSecondary"
              [disabled]="pageIndex() === 0"
              class="disabled:opacity-50"
              (click)="pageIndex.set(pageIndex() - 1)"
            >
              <app-icon name="chevron-left" [size]="18" />Prethodna
            </button>
            <button
              type="button"
              [class]="btnSecondary"
              [disabled]="to() >= rows().length"
              class="disabled:opacity-50"
              (click)="pageIndex.set(pageIndex() + 1)"
            >
              Sledeća<app-icon name="chevron-right" [size]="18" />
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class ProvidersPage {
  /** ?kategorija=venue from the overview table. */
  readonly kategorija = input<string>();

  private readonly store = inject(DemoStore);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly th = TH;
  protected readonly td = TD;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly heads = ['Naziv', 'Kvart', 'Status', 'Vlasnik', 'Pretplata', 'Aktivnost'];

  protected readonly query = signal('');
  protected readonly city = signal('');
  protected readonly category = linkedSignal(() => this.kategorija() ?? '');
  protected readonly status = signal('');
  protected readonly claim = signal('');
  protected readonly plan = signal('');
  protected readonly inactiveOnly = signal(false);

  protected readonly cityOptions = computed(() => [
    { value: '', label: 'Svi' },
    ...this.store
      .cities()
      .filter((c) => this.store.providers().some((p) => p.cityId === c.id))
      .map((c) => ({ value: c.id, label: c.name })),
  ]);
  protected readonly categoryOptions = [
    { value: '', label: 'Sve' },
    ...CATEGORY_ORDER.map((c) => ({ value: c, label: ADMIN_CATEGORY[c].many })),
  ];
  protected readonly statusOptions = [
    { value: '', label: 'Svi' },
    ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_META[s].label })),
  ];
  protected readonly claimOptions = [
    { value: '', label: 'Svi' },
    ...(['claimed', 'opened', 'invited', 'none'] as const).map((c) => ({
      value: c,
      label: CLAIM_META[c].label,
    })),
  ];
  protected readonly planOptions = [
    { value: '', label: 'Sve' },
    { value: 'paid', label: 'Pro' },
    { value: 'trial', label: 'Probni' },
    { value: 'late', label: 'Kasni' },
    { value: 'free', label: 'Besplatni' },
  ];

  private readonly allRows = computed<Row[]>(() => {
    const subs = this.store.subscriptions();
    const owners = this.store.owners();
    const cities = this.store.cities();
    return this.store.providers().map((p) => {
      const city = cities.find((c) => c.id === p.cityId);
      const district = city?.districts.find((d) => d.id === p.districtId)?.name ?? city?.name ?? '';
      const claim = CLAIM_META[p.admin?.claim ?? 'none'];
      const plan = planText(subscriptionOf(p, subs, owners));
      const days = inactiveDays(p);
      return {
        p,
        category: ADMIN_CATEGORY[p.category].one,
        district,
        claim: {
          label: claim.label,
          tone:
            claim.tone === 'warning'
              ? 'text-warning-fg'
              : claim.tone === 'muted'
                ? 'text-text-muted'
                : 'text-text',
        },
        plan: {
          label: plan.label,
          tone:
            plan.state === 'late'
              ? 'font-semibold text-danger-fg'
              : plan.state === 'soon'
                ? 'font-semibold text-warning-fg'
                : plan.state === 'free'
                  ? 'text-text-muted'
                  : 'text-text',
        },
        activity: activityText(p.admin?.lastActiveAt),
        inactive: days > 30,
      };
    });
  });

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.allRows().filter((r) => {
      const planState = planText(
        subscriptionOf(r.p, this.store.subscriptions(), this.store.owners()),
      ).state;
      return (
        (!q ||
          r.p.name.toLowerCase().includes(q) ||
          (r.p.admin?.ownerName ?? '').toLowerCase().includes(q)) &&
        (!this.city() || r.p.cityId === this.city()) &&
        (!this.category() || r.p.category === this.category()) &&
        (!this.status() || r.p.status === this.status()) &&
        (!this.claim() || (r.p.admin?.claim ?? 'none') === this.claim()) &&
        (!this.plan() ||
          (this.plan() === 'paid'
            ? planState === 'active' || planState === 'soon'
            : planState === this.plan())) &&
        (!this.inactiveOnly() || r.inactive)
      );
    });
  });

  /** A new filter starts from the first page. */
  protected readonly pageIndex = linkedSignal({ source: this.rows, computation: () => 0 });
  protected readonly pageRows = computed(() =>
    this.rows().slice(this.pageIndex() * PAGE_SIZE, (this.pageIndex() + 1) * PAGE_SIZE),
  );
  protected readonly from = computed(() => this.pageIndex() * PAGE_SIZE + 1);
  protected readonly to = computed(() => Math.min(this.rows().length, this.from() + PAGE_SIZE - 1));
  protected readonly sub = computed(
    () =>
      `${this.store.providers().length} ukupno · prikazano ${Math.min(this.rows().length, PAGE_SIZE)}`,
  );
}
