import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi, PaymentInput } from '../../../core/api/admin-api';
import { PromoCode, Subscription } from '../../../core/models';
import { nextUntil, SubState, subscriptionStatus } from '../../../core/domain/admin';
import { PLAN_LABEL, PLAN_PRICE } from '../../../core/api/subscription-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Checkbox } from '../../../shared/ui/form/checkbox';
import { ToastService } from '../../../shared/ui/feedback/toast';
import {
  daysBetween,
  formatDayMonth,
  formatFull,
  formatRelativeDay,
  formatShort,
  todayIso,
} from '../../../shared/util/dates';
import { formatDin } from '../../../shared/util/format';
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

type Tab = 'active' | 'soon' | 'late' | 'trial';

const METHODS: { id: PaymentInput['method']; label: string }[] = [
  { id: 'transfer', label: 'Uplata na račun' },
  { id: 'cash', label: 'Gotovina' },
  { id: 'other', label: 'Drugo' },
];

interface Row {
  s: Subscription;
  name: string;
  state: SubState;
  status: { label: string; tone: BadgeTone };
  until: string;
  invoice: string;
  invoiceNumber: string;
  invoiceAmount: string;
  lastPaid: string;
}

/** /admin/uplate — subscriptions, bank transfers recorded by hand, promo codes. */
@Component({
  selector: 'app-payments-page',
  imports: [Icon, Badge, Sheet, Checkbox, AdminHeader, AdminTabs, ChoiceChip],
  templateUrl: './payments-page.html',
})
export class PaymentsPage {
  /** ?uplata=<ownerId> opens "Evidentiraj uplatu" for that subscription. */
  readonly uplata = input<string>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly th = TH;
  protected readonly td = TD;
  protected readonly input = INPUT;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly methods = METHODS;
  protected readonly din = formatDin;
  protected readonly short = formatShort;
  protected readonly heads = ['Ponuđač', 'Važi do', 'Faktura', 'Poslednja uplata', 'Status'];
  protected readonly plans = [
    { name: 'Besplatni', price: '0 din', note: 'profil, slike, paketi, upiti' },
    {
      name: 'Pro mesečni',
      price: `${formatDin(PLAN_PRICE['pro-monthly'])} / mesec`,
      note: '+ kalendar u pretrazi, statistika, kalendar za sajt',
    },
    {
      name: 'Pro godišnji',
      price: `${formatDin(PLAN_PRICE['pro-yearly'])} / godina`,
      note: 'isto kao Pro, dva meseca gratis',
    },
    { name: 'Probni period', price: '0 din · 3 meseca', note: 'posle prelazi na Besplatni' },
  ];

  private readonly today = todayIso();
  protected readonly maxDate = this.today;

  private readonly all = computed<Row[]>(() => {
    const providers = this.store.providers();
    return this.store
      .subscriptions()
      .filter((s) => s.plan !== 'free')
      .map((s) => {
        const owner = this.store.owners().find((o) => o.id === s.ownerId);
        const pid = s.providerId ?? owner?.providerIds[0];
        const name = providers.find((p) => p.id === pid)?.name ?? owner?.fullName ?? '—';
        const st = subscriptionStatus(s, this.today);
        const open = s.invoices.find((i) => i.status !== 'paid');
        const last = s.invoices.find((i) => i.status === 'paid');
        const invoice = open ?? last;
        return {
          s,
          name,
          state: st.state,
          status: {
            label: st.label,
            tone: st.tone,
          },
          until:
            daysBetween(this.today, s.until) < 0
              ? `istekla ${formatDayMonth(s.until)}`
              : formatDayMonth(s.until),
          invoice: invoice ? `${invoice.number} · ${formatDin(invoice.amount)}` : '—',
          invoiceNumber: invoice?.number ?? '—',
          invoiceAmount: invoice ? formatDin(invoice.amount) : '',
          lastPaid: last?.paidOn ? formatDayMonth(last.paidOn) : '—',
        };
      })
      .sort((a, b) => a.s.until.localeCompare(b.s.until));
  });

  private count(tab: Tab) {
    return this.all().filter((r) => this.inTab(r, tab)).length;
  }

  private inTab(r: Row, tab: Tab): boolean {
    if (tab === 'active') return r.state === 'active' || r.state === 'soon';
    return r.state === tab;
  }

  protected readonly tabs = computed<TabOption<Tab>[]>(() => [
    { id: 'active', label: 'Aktivne', count: this.count('active') },
    { id: 'soon', label: 'Ističu uskoro', count: this.count('soon') },
    { id: 'late', label: 'Kasne', count: this.count('late') },
    { id: 'trial', label: 'Probni period', count: this.count('trial') },
  ]);
  protected readonly tab = linkedSignal<Tab>(() => (this.count('late') ? 'late' : 'active'));
  protected readonly query = signal('');
  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.all().filter(
      (r) => this.inTab(r, this.tab()) && (!q || r.name.toLowerCase().includes(q)),
    );
  });

  protected planLabel(s: Subscription) {
    return PLAN_LABEL[s.plan].replace('Pro — probni period', 'Probni');
  }

  // ── Record a payment ─────────────────────────────────────────────────────

  protected readonly payingId = linkedSignal(() => this.uplata());
  protected readonly paying = computed(() =>
    this.all().find((r) => r.s.ownerId === this.payingId()),
  );
  protected readonly sheetOpen = linkedSignal(() => !!this.paying());
  protected readonly openInvoice = computed(() =>
    this.paying()?.s.invoices.find((i) => i.status !== 'paid'),
  );
  protected readonly amount = linkedSignal(() =>
    String(this.openInvoice()?.amount ?? PLAN_PRICE[this.paying()?.s.plan ?? 'pro-monthly']),
  );
  /** Resets to today for each payment. */
  protected readonly date = linkedSignal({ source: this.paying, computation: () => this.today });
  protected readonly method = signal<PaymentInput['method']>('transfer');
  protected readonly sms = signal(true);
  protected readonly amountError = signal<string | undefined>(undefined);
  protected readonly dateLabel = computed(() => {
    const d = this.date();
    const rel = formatRelativeDay(d);
    return rel === 'danas' || rel === 'juče' ? `${rel}, ${formatShort(d)}` : formatShort(d);
  });
  protected readonly newUntil = computed(() => {
    const s = this.paying()?.s;
    return s ? formatFull(nextUntil(s)) : '';
  });

  protected pay(row: Row) {
    this.payingId.set(row.s.ownerId);
    this.sheetOpen.set(true);
  }

  protected onSheet(open: boolean) {
    this.sheetOpen.set(open);
    if (!open) {
      this.payingId.set(undefined);
      if (this.uplata()) this.router.navigate([], { queryParams: { uplata: null } });
    }
  }

  protected save() {
    const row = this.paying();
    const amount = Number(this.amount().replace(/\D/g, ''));
    if (!row) return;
    if (!amount) {
      this.amountError.set('Upišite iznos koji je stigao na račun.');
      return;
    }
    this.amountError.set(undefined);
    const invoice = this.openInvoice();
    this.api.recordPayment(row.s.ownerId, { amount, date: this.date(), method: this.method() });
    this.toast.show(
      `Uplata je evidentirana${invoice ? `, faktura ${invoice.number} je plaćena` : ''}.${this.sms() ? ' Vlasnik dobija SMS.' : ''}`,
    );
    this.onSheet(false);
  }

  // ── Promo codes ──────────────────────────────────────────────────────────

  protected readonly promos = this.store.promoCodes;
  protected readonly promoOpen = signal(false);
  protected readonly promo = signal<PromoCode>({ code: '', text: '', used: 0 });
  protected readonly promoError = signal<string | undefined>(undefined);

  protected promoLine(p: PromoCode): string {
    const expired = p.until && daysBetween(this.today, p.until) < 0;
    const until = p.until ? `${expired ? 'isteklo' : 'do'} ${formatDayMonth(p.until)}` : 'bez roka';
    return `${p.text} · ${until} · iskorišćen ${p.used} / ${p.limit ?? '∞'}`;
  }

  protected promoExpired(p: PromoCode): boolean {
    return !!p.until && daysBetween(this.today, p.until) < 0;
  }

  protected newPromo() {
    this.promo.set({ code: '', text: '−10% na 1 fakturu', used: 0, limit: 50 });
    this.promoError.set(undefined);
    this.promoOpen.set(true);
  }

  protected setPromo<K extends keyof PromoCode>(key: K, value: PromoCode[K]) {
    this.promo.update((p) => ({ ...p, [key]: value }));
  }

  protected savePromo() {
    const code = this.promo().code.trim().toUpperCase().replace(/\s+/g, '');
    if (code.length < 4) {
      this.promoError.set('Kod ima bar 4 znaka, npr. NOVISAD20.');
      return;
    }
    if (this.promos().some((p) => p.code === code)) {
      this.promoError.set('Taj kod već postoji.');
      return;
    }
    this.api.addPromo({ ...this.promo(), code });
    this.promoOpen.set(false);
    this.toast.show(`Kod ${code} je napravljen.`);
  }
}
