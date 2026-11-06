import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi } from '../../../core/api/admin-api';
import {
  ADMIN_CATEGORY,
  CATEGORY_ORDER,
  cityCounts,
  readyToOpen,
  STATUS_META,
  STATUS_ORDER,
  subscriptionStatus,
  waitingFor,
} from '../../../core/domain/admin';
import { BOOKED_STATUSES } from '../../../shared/domain/inquiry-status';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { dateOf, daysBetween, formatClock, todayIso } from '../../../shared/util/dates';
import { formatDin } from '../../../shared/util/format';
import {
  ADMIN_PAGE,
  AdminHeader,
  BTN_SECONDARY,
  CARD,
  MONTHS_LOCATIVE,
  TD,
  TH,
} from '../shared/admin-ui';
import { reviewFlags } from '../../../core/domain/admin';

const MONTHS = [
  'januar',
  'februar',
  'mart',
  'april',
  'maj',
  'jun',
  'jul',
  'avgust',
  'septembar',
  'oktobar',
  'novembar',
  'decembar',
];

/** /admin — the month at a glance and what needs doing today. */
@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, Icon, Badge, AdminHeader],
  template: `
    <div [class]="page">
      <app-admin-header heading="Pregled" [sub]="updated()">
        <button type="button" [class]="btnSecondary" (click)="exportCsv()">
          <app-icon name="download" [size]="18" />Izvezi CSV
        </button>
      </app-admin-header>

      <div class="grid grid-cols-2 gap-3 desktop:grid-cols-4">
        @for (s of stats(); track s.label) {
          <div [class]="card" class="flex flex-col gap-1 px-4 py-3.5">
            <span class="flex items-center gap-2 font-semibold text-text-secondary"
              ><app-icon [name]="s.icon" [size]="18" class="text-primary-600" />{{ s.label }}</span
            >
            <strong class="font-heading text-[26px] leading-9 font-extrabold tablet:text-[30px]">{{
              s.value
            }}</strong>
            <span class="text-[13px] text-text-muted">{{ s.note }}</span>
          </div>
        }
      </div>

      <div class="flex flex-wrap items-start gap-5">
        <section class="flex min-w-0 flex-[2_1_560px] flex-col gap-2.5" aria-labelledby="by-cat">
          <h2 id="by-cat" class="text-lg">Ponuđači po kategoriji i statusu</h2>
          <div [class]="card" class="overflow-x-auto">
            <table class="w-full border-collapse">
              <thead>
                <tr>
                  <th scope="col" [class]="th">Kategorija</th>
                  @for (st of statuses; track st) {
                    <th scope="col" [class]="th">
                      <app-badge size="sm" [tone]="meta[st].tone" [icon]="meta[st].icon">{{
                        meta[st].label
                      }}</app-badge>
                    </th>
                  }
                  <th scope="col" [class]="th">Ukupno</th>
                </tr>
              </thead>
              <tbody>
                @for (row of table(); track row.label; let last = $last) {
                  <tr [class.bg-surface-muted]="last">
                    <th scope="row" [class]="td" class="text-left">
                      <a
                        routerLink="/admin/ponudjaci"
                        [queryParams]="row.id ? { kategorija: row.id } : null"
                        class="font-bold text-text no-underline hover:text-primary-700"
                        >{{ row.label }}</a
                      >
                    </th>
                    @for (n of row.counts; track $index) {
                      <td [class]="td" class="tabular-nums">
                        @if (last) {
                          <strong>{{ n }}</strong>
                        } @else {
                          {{ n }}
                        }
                      </td>
                    }
                    <td [class]="td" class="tabular-nums">
                      <strong>{{ row.total }}</strong>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <section
          class="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5 max-desktop:order-first desktop:max-w-[360px]"
          aria-labelledby="today"
        >
          <h2 id="today" class="text-lg">Za danas</h2>
          <ul [class]="card" class="flex flex-col">
            @for (t of todo(); track t.link; let first = $first) {
              <li
                class="flex items-center gap-3 px-4 py-3"
                [class.border-t]="!first"
                [class.border-surface-sunken]="!first"
              >
                <span
                  class="flex size-10 shrink-0 items-center justify-center rounded-full"
                  [class]="t.tone"
                  ><app-icon [name]="t.icon" [size]="20"
                /></span>
                <span class="flex flex-1 flex-col leading-5">
                  <strong>{{ t.title }}</strong>
                  <span class="text-[13px] text-text-muted">{{ t.note }}</span>
                </span>
                <a [routerLink]="t.link" [class]="btnSecondary" class="h-10!">{{ t.action }}</a>
              </li>
            } @empty {
              <li class="flex items-center gap-3 px-4 py-4 text-success-fg">
                <app-icon name="circle-check" [size]="20" />Sve je pregledano.
              </li>
            }
          </ul>
        </section>
      </div>

      <div class="grid gap-5 desktop:grid-cols-2">
        <section [class]="card" class="flex flex-col gap-2 p-4" aria-labelledby="ready">
          <h2 id="ready" class="text-lg">Spremni za otvaranje</h2>
          @if (ready().length) {
            <p>
              @for (c of ready(); track c.name; let last = $last) {
                <strong>{{ c.name }}</strong> ({{ c.text }}){{ last ? '' : ', ' }}
              }
            </p>
            <p class="text-[13px] text-text-muted">
              Objavljene rođendaonice u gradovima koji još nisu otvoreni za roditelje.
            </p>
            <a routerLink="/admin/gradovi" [class]="btnSecondary" class="self-start"
              ><app-icon name="map-pin" [size]="18" />Otvori Gradove</a
            >
          } @else {
            <p class="text-text-secondary">
              Nijedan zatvoren grad još nema bar dve objavljene rođendaonice.
            </p>
          }
        </section>

        <section [class]="card" class="flex flex-col gap-2 p-4" aria-labelledby="misses">
          <h2 id="misses" class="text-lg">Pretrage bez rezultata</h2>
          <p class="text-[13px] text-text-muted">
            Šta su roditelji tražili za 30 dana i nisu našli ništa — ideje gde da tražite nove
            ponuđače.
          </p>
          <ul class="flex flex-col">
            @for (m of misses(); track m.text; let first = $first) {
              <li
                class="flex min-h-10 items-center justify-between gap-3"
                [class.border-t]="!first"
                [class.border-surface-sunken]="!first"
              >
                <span>{{ m.text }}</span>
                <strong class="tabular-nums">{{ m.count }}×</strong>
              </li>
            }
          </ul>
          <a routerLink="/admin/potencijalni" class="self-start font-semibold"
            >Potencijalni ponuđači</a
          >
        </section>
      </div>
    </div>
  `,
})
export class AdminOverview {
  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly th = TH;
  protected readonly td = TD;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly statuses = STATUS_ORDER;
  protected readonly meta = STATUS_META;

  private readonly today = todayIso();
  private readonly month = this.today.slice(0, 7);

  protected readonly updated = computed(() => {
    const m = Number(this.month.slice(5)) - 1;
    return `${MONTHS[m]} ${this.month.slice(0, 4)}. · ažurirano danas u ${formatClock(new Date().toISOString())}`;
  });

  protected readonly stats = computed(() => {
    const qs = this.store.inquiries();
    // Rolling 30 days, so the first days of a month don't read as a quiet month.
    const age = (ts: string) => daysBetween(dateOf(ts), this.today);
    const recent = qs.filter((q) => age(q.createdAt) <= 30);
    const before = qs.filter((q) => age(q.createdAt) > 30 && age(q.createdAt) <= 60).length;
    const booked = qs.filter(
      (q) => BOOKED_STATUSES.includes(q.status) && !!q.depositPaidAt && age(q.depositPaidAt) <= 30,
    ).length;
    const parents = new Set(
      qs
        .filter((q) => daysBetween(dateOf(q.createdAt), this.today) <= 30)
        .map((q) => q.parentPhone.replace(/\D/g, '')),
    ).size;
    const invoices = this.store.subscriptions().flatMap((s) => s.invoices);
    const paid = invoices
      .filter((i) => i.status === 'paid' && i.paidOn?.startsWith(this.month))
      .reduce((n, i) => n + i.amount, 0);
    const waiting = invoices.filter((i) => i.status !== 'paid').reduce((n, i) => n + i.amount, 0);
    const m = Number(this.month.slice(5)) - 1;
    return [
      {
        label: 'Upiti za 30 dana',
        icon: 'inbox',
        value: String(recent.length),
        note: `prethodnih 30 dana: ${before}`,
      },
      {
        label: 'Rezervacije',
        icon: 'calendar-check',
        value: String(booked),
        note: 'potvrđeno kaparom za 30 dana',
      },
      {
        label: 'Aktivni roditelji',
        icon: 'users',
        value: String(parents),
        note: 'bar jedan upit ili prijava za 30 dana',
      },
      {
        label: `Prihod u ${MONTHS_LOCATIVE[m]}`,
        icon: 'credit-card',
        value: formatDin(paid + waiting),
        note: `plaćeno ${formatDin(paid).replace(' din', '')} · čeka ${formatDin(waiting).replace(' din', '')}`,
      },
    ];
  });

  protected readonly table = computed(() => {
    const ps = this.store.providers();
    const rows = CATEGORY_ORDER.map((c) => {
      const counts = STATUS_ORDER.map(
        (st) => ps.filter((p) => p.category === c && p.status === st).length,
      );
      return {
        id: c as string,
        label: ADMIN_CATEGORY[c].many,
        counts,
        total: counts.reduce((a, b) => a + b, 0),
      };
    });
    const totals = STATUS_ORDER.map((_, i) => rows.reduce((n, r) => n + r.counts[i], 0));
    return [
      ...rows,
      { id: '', label: 'Ukupno', counts: totals, total: totals.reduce((a, b) => a + b, 0) },
    ];
  });

  protected readonly todo = computed(() => {
    const list: {
      icon: string;
      tone: string;
      title: string;
      note: string;
      link: string;
      action: string;
    }[] = [];
    const queue = this.api.queue();
    if (queue.length) {
      const oldest = queue.reduce((a, b) => (a.at < b.at ? a : b));
      list.push({
        icon: 'clock',
        tone: 'bg-warning-bg text-warning-fg',
        title: `${queue.length} ${queue.length === 1 ? 'profil čeka' : 'profila čeka'} proveru`,
        note: `najstariji čeka ${waitingFor(oldest.at)}`,
        link: '/admin/na-proveri',
        action: 'Proveri',
      });
    }
    const reviews = this.api.pendingReviews();
    if (reviews.length) {
      const flagged = reviews.filter((r) => reviewFlags(r).length).length;
      list.push({
        icon: 'star',
        tone: 'bg-info-bg text-info-fg',
        title: `${reviews.length} ${reviews.length === 1 ? 'recenzija' : reviews.length < 5 ? 'recenzije' : 'recenzija'} za odobrenje`,
        note: flagged
          ? `${flagged} ${flagged === 1 ? 'označena' : 'označene'}: proverite pre objave`
          : 'bez oznaka',
        link: '/admin/recenzije',
        action: 'Pregledaj',
      });
    }
    const late = this.store.subscriptions().filter((s) => subscriptionStatus(s).state === 'late');
    if (late.length) {
      const sum = late
        .flatMap((s) => s.invoices.filter((i) => i.status !== 'paid'))
        .reduce((n, i) => n + i.amount, 0);
      list.push({
        icon: 'credit-card',
        tone: 'bg-danger-bg text-danger-fg',
        title: `${late.length} ${late.length === 1 ? 'pretplata kasni' : 'pretplate kasne'}`,
        note: `ukupno ${formatDin(sum)}`,
        link: '/admin/uplate',
        action: 'Otvori',
      });
    }
    return list;
  });

  protected readonly ready = computed(() =>
    this.store
      .cities()
      .filter((c) => readyToOpen(c, this.store.providers()))
      .map((c) => {
        const n = cityCounts(c, this.store.providers()).published;
        return { name: c.name, text: `${n} ${n < 5 ? 'rođendaonice' : 'rođendaonica'}` };
      }),
  );

  protected readonly misses = this.store.searchMisses;

  protected exportCsv() {
    const rows = this.table().map((r) => [r.label, ...r.counts, r.total].join(';'));
    const head = ['Kategorija', ...STATUS_ORDER.map((s) => STATUS_META[s].label), 'Ukupno'];
    const csv = '﻿' + [head.join(';'), ...rows].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `slavljenik-pregled-${this.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.show('Pregled je sačuvan kao CSV.');
  }
}
