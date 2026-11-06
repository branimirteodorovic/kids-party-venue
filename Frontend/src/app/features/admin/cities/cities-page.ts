import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi } from '../../../core/api/admin-api';
import { City } from '../../../core/models';
import { cityCounts, CityCounts, readyToOpen } from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { ConfirmDialog, Sheet } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatDayMonth } from '../../../shared/util/dates';
import {
  ADMIN_PAGE,
  AdminHeader,
  BTN_PRIMARY,
  BTN_QUIET,
  BTN_SECONDARY,
  CARD,
  FilterSelect,
  INPUT,
  TD,
  TH,
} from '../shared/admin-ui';

const PAGE_SIZE = 12;

interface Row {
  c: City;
  n: CityCounts;
  ready: boolean;
  any: boolean;
}

/** "jedna rođendaonica", "2 rođendaonice", "5 rođendaonica" */
function venues(n: number, nominative = true): string {
  if (n === 1) return nominative ? 'jedna rođendaonica' : 'jednu rođendaonicu';
  return `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n < 10 || n > 20) ? 'rođendaonice' : 'rođendaonica'}`;
}

/** /admin/gradovi(/:id) — a city shows to parents only once it's opened. */
@Component({
  selector: 'app-cities-page',
  imports: [RouterLink, Icon, Badge, Sheet, ConfirmDialog, AdminHeader, FilterSelect],
  templateUrl: './cities-page.html',
})
export class CitiesPage {
  readonly id = input<string>();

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
  protected readonly btnQuiet = BTN_QUIET;
  protected readonly venues = venues;
  protected readonly heads = [
    'Grad',
    'Rođendaonice',
    'Za roditelje',
    'Ketering · kasnije',
    'Torte · kasnije',
  ];
  protected readonly sortOptions = [
    { value: 'published', label: 'Najviše objavljenih' },
    { value: 'name', label: 'Po nazivu' },
  ];

  protected readonly query = signal('');
  protected readonly openOnly = signal(false);
  protected readonly withProviders = signal(true);
  protected readonly sort = signal('published');

  private readonly all = computed<Row[]>(() => {
    const providers = this.store.providers();
    return this.store.cities().map((c) => {
      const n = cityCounts(c, providers);
      return {
        c,
        n,
        ready: readyToOpen(c, providers),
        any: providers.some((p) => p.cityId === c.id),
      };
    });
  });

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.all().filter(
      (r) =>
        (!q || r.c.name.toLowerCase().includes(q)) &&
        (!this.openOnly() || r.c.open) &&
        (!this.withProviders() || r.any || r.c.open),
    );
    return this.sort() === 'name'
      ? list.sort((a, b) => a.c.name.localeCompare(b.c.name, 'sr'))
      : list.sort(
          (a, b) =>
            Number(b.c.open) - Number(a.c.open) ||
            b.n.published - a.n.published ||
            b.n.review + b.n.draft - (a.n.review + a.n.draft) ||
            a.c.name.localeCompare(b.c.name, 'sr'),
        );
  });
  protected readonly pageIndex = linkedSignal({ source: this.rows, computation: () => 0 });
  protected readonly pageRows = computed(() =>
    this.rows().slice(this.pageIndex() * PAGE_SIZE, (this.pageIndex() + 1) * PAGE_SIZE),
  );
  protected readonly footer = computed(() => {
    const from = this.pageIndex() * PAGE_SIZE + 1;
    const to = Math.min(this.rows().length, from + PAGE_SIZE - 1);
    return `${from}–${to} od ${this.rows().length} ${this.rows().length === 1 ? 'grada' : 'gradova'}${this.withProviders() ? ' · prikazani gradovi sa bar jednim ponuđačem' : ''}`;
  });
  protected readonly hasMore = computed(
    () => (this.pageIndex() + 1) * PAGE_SIZE < this.rows().length,
  );

  // ── One city ─────────────────────────────────────────────────────────────

  protected readonly row = computed(() => this.all().find((r) => r.c.id === this.id()));
  protected readonly panelOpen = linkedSignal(() => !!this.row());
  protected readonly locative = linkedSignal(() => this.row()?.c.locative ?? '');
  protected readonly locativeError = signal<string | undefined>(undefined);
  protected readonly newDistrict = signal('');
  protected readonly newDistrictLoc = signal('');
  protected readonly confirmOpen = signal(false);
  protected readonly confirmClose = signal(false);

  protected readonly openCount = computed(() => this.store.cities().filter((c) => c.open).length);
  protected readonly owners = computed(() => {
    const r = this.row();
    return r ? r.n.published : 0;
  });

  /** "Jedna rođendaonica je na proveri, a jedna u nacrtu." */
  protected waitingText(n: CityCounts): string {
    const one = (k: number) => (k === 1 ? 'jedna' : String(k));
    if (n.review && n.draft) {
      return `${n.review === 1 ? 'Jedna rođendaonica je' : `${n.review} su`} na proveri, a ${one(n.draft)} u nacrtu.`;
    }
    if (n.review)
      return `${n.review === 1 ? 'Jedna rođendaonica je' : `${n.review} su`} na proveri.`;
    if (n.draft) return `${n.draft === 1 ? 'Jedna rođendaonica je' : `${n.draft} su`} u nacrtu.`;
    return 'Nema ni prijavljenih rođendaonica.';
  }

  protected openedText(c: City): string {
    return c.openedAt
      ? `Otvoreno za roditelje · ${formatDayMonth(c.openedAt)}${c.openedAt.slice(0, 4)}.`
      : 'Otvoreno za roditelje';
  }

  protected onPanel(open: boolean) {
    this.panelOpen.set(open);
    if (!open) this.router.navigate(['/admin/gradovi']);
  }

  protected saveLocative() {
    const r = this.row();
    const v = this.locative().trim();
    if (!r) return;
    if (!/^(u|na) \S/.test(v)) {
      this.locativeError.set('Počnite sa „u“ ili „na“, npr. „u Beogradu“.');
      return;
    }
    this.locativeError.set(undefined);
    if (v !== r.c.locative) {
      this.api.setLocative(r.c.id, v);
      this.toast.show('Sačuvano.');
    }
  }

  protected addDistrict() {
    const r = this.row();
    const name = this.newDistrict().trim();
    if (!r || name.length < 2) return;
    const loc = this.newDistrictLoc().trim() || `u ${name}`;
    this.api.addDistrict(r.c.id, name, loc);
    this.newDistrict.set('');
    this.newDistrictLoc.set('');
    this.toast.show(`Kvart ${name} je dodat.`);
  }

  protected askOpen() {
    const r = this.row();
    if (!r) return;
    if (!/^(u|na) \S/.test(r.c.locative)) {
      this.locativeError.set('Pre otvaranja upišite naziv u rečenici, npr. „u Beogradu“.');
      return;
    }
    this.confirmOpen.set(true);
  }

  protected open() {
    const r = this.row()!;
    this.api.setCityOpen(r.c.id, true);
    this.toast.show(
      `Rođendaonice ${r.c.locative} su otvorene.${r.n.published ? ` ${r.n.published} vlasnika dobija e-poruku.` : ''}`,
    );
  }

  protected close() {
    const r = this.row()!;
    const openedAt = r.c.openedAt;
    this.api.setCityOpen(r.c.id, false);
    this.toast.show(`Rođendaonice ${r.c.locative} su zatvorene za roditelje.`, {
      undo: () => this.api.setCityOpen(r.c.id, true, openedAt),
    });
  }
}
