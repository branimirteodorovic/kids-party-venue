import { Component, computed, inject, signal } from '@angular/core';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi } from '../../../core/api/admin-api';
import { CATEGORY_META } from '../../../core/models';
import { ADMIN_CATEGORY, CATEGORY_ORDER } from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { pluralSr } from '../../../shared/util/format';
import {
  ADMIN_PAGE,
  AdminHeader,
  AdminTabs,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  FilterSelect,
  INPUT,
  TabOption,
} from '../shared/admin-ui';

type Tab = 'districts' | 'categories' | 'amenities';

const ICONS = [
  'square-parking',
  'snowflake',
  'wifi',
  'trees',
  'accessibility',
  'shirt',
  'armchair',
  'ban',
  'circle-dot',
  'toy-brick',
  'puzzle',
  'drama',
  'pizza',
  'cake',
  'baby',
  'car',
  'music-2',
  'gamepad-2',
  'sun',
  'popcorn',
  'ice-cream-cone',
  'tent',
  'bike',
  'camera',
];

const PROVIDERS = { one: 'ponuđač', few: 'ponuđača', other: 'ponuđača' };

/** /admin/sifarnici — districts, categories and amenities. Order here is the order parents see. */
@Component({
  selector: 'app-catalogs-page',
  imports: [Icon, AdminHeader, AdminTabs, FilterSelect],
  templateUrl: './catalogs-page.html',
  host: { '(document:keydown.escape)': 'iconFor.set(undefined)' },
})
export class CatalogsPage {
  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly input = INPUT;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly icons = ICONS;

  protected readonly tab = signal<Tab>('amenities');
  protected readonly cityId = signal('novi-sad');
  protected readonly iconFor = signal<string | undefined>(undefined);
  protected readonly dragFrom = signal<number | undefined>(undefined);
  protected readonly dragOver = signal<number | undefined>(undefined);
  protected readonly newName = signal('');
  protected readonly newLocative = signal('');
  protected readonly addError = signal<string | undefined>(undefined);

  protected readonly city = computed(() => this.store.cities().find((c) => c.id === this.cityId()));
  protected readonly cityOptions = computed(() =>
    this.store
      .cities()
      .filter((c) => c.districts.length)
      .map((c) => ({ value: c.id, label: c.name })),
  );

  protected readonly tabs = computed<TabOption<Tab>[]>(() => [
    { id: 'districts', label: 'Kvartovi', count: this.city()?.districts.length ?? 0 },
    { id: 'categories', label: 'Kategorije', count: CATEGORY_ORDER.length },
    { id: 'amenities', label: 'Pogodnosti', count: this.store.amenities().length },
  ]);

  protected readonly amenities = computed(() => {
    const providers = this.store.providers();
    return this.store.amenities().map((a) => ({
      a,
      used: providers.filter((p) => p.amenityIds.includes(a.id)).length,
    }));
  });
  protected readonly preview = computed(() => this.store.amenities().filter((a) => !a.off));

  protected readonly districts = computed(() => {
    const c = this.city();
    if (!c) return [];
    const providers = this.store.providers().filter((p) => p.cityId === c.id);
    return c.districts.map((d) => ({
      d,
      used: providers.filter((p) => p.districtId === d.id).length,
    }));
  });

  protected readonly categories = computed(() =>
    CATEGORY_ORDER.map((c) => ({
      id: c,
      label: ADMIN_CATEGORY[c].many,
      icon: CATEGORY_META[c].icon,
      used: this.store.providers().filter((p) => p.category === c).length,
    })),
  );

  protected count(n: number) {
    return pluralSr(n, PROVIDERS);
  }

  // ── Reorder: drag, or the arrow keys on the handle ──────────────────────

  protected onDragStart(i: number, e: DragEvent) {
    this.dragFrom.set(i);
    e.dataTransfer?.setData('text/plain', String(i));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  protected onDragOver(i: number, e: DragEvent) {
    e.preventDefault();
    this.dragOver.set(i);
  }

  protected onDrop(i: number, e: DragEvent) {
    e.preventDefault();
    const from = this.dragFrom();
    this.dragFrom.set(undefined);
    this.dragOver.set(undefined);
    if (from === undefined || from === i) return;
    this.move(from, i);
  }

  protected onDragEnd() {
    this.dragFrom.set(undefined);
    this.dragOver.set(undefined);
  }

  protected keyMove(i: number, delta: number, e: Event) {
    e.preventDefault();
    const length = this.tab() === 'amenities' ? this.amenities().length : this.districts().length;
    const to = i + delta;
    if (to < 0 || to >= length) return;
    this.move(i, to);
    setTimeout(() => document.getElementById(`handle-${to}`)?.focus());
  }

  private move(from: number, to: number) {
    if (this.tab() === 'amenities') this.api.moveAmenity(from, to);
    else this.api.moveDistrict(this.cityId(), from, to);
  }

  // ── Amenities ────────────────────────────────────────────────────────────

  protected rename(id: string, label: string) {
    const clean = label.trim();
    if (clean) this.api.updateAmenity(id, { label: clean });
  }

  protected setIcon(id: string, icon: string) {
    this.api.updateAmenity(id, { icon });
    this.iconFor.set(undefined);
  }

  protected toggle(id: string, off: boolean) {
    this.api.updateAmenity(id, { off });
    const a = this.store.amenities().find((x) => x.id === id);
    this.toast.show(
      off
        ? `„${a?.label}“ je isključeno — nestaje iz liste za nove profile.`
        : `„${a?.label}“ je ponovo u listi.`,
    );
  }

  protected removeAmenity(id: string) {
    this.api.removeAmenity(id);
    this.toast.show('Pogodnost je obrisana.');
  }

  protected addAmenity() {
    const name = this.newName().trim();
    if (name.length < 2) {
      this.addError.set('Upišite naziv pogodnosti.');
      return;
    }
    this.addError.set(undefined);
    const id = this.api.addAmenity(name);
    this.newName.set('');
    this.iconFor.set(id);
    this.toast.show(`„${name}“ je dodato. Izaberite ikonicu.`);
  }

  // ── Districts ────────────────────────────────────────────────────────────

  protected renameDistrict(id: string, name: string) {
    const clean = name.trim();
    if (clean) this.api.renameDistrict(this.cityId(), id, clean);
  }

  protected removeDistrict(id: string) {
    this.api.removeDistrict(this.cityId(), id);
    this.toast.show('Kvart je obrisan.');
  }

  protected addDistrict() {
    const name = this.newName().trim();
    if (name.length < 2) {
      this.addError.set('Upišite naziv kvarta.');
      return;
    }
    if (!this.newLocative().trim()) {
      this.addError.set('Upišite i oblik za rečenicu, npr. „na Limanu“.');
      return;
    }
    this.addError.set(undefined);
    this.api.addDistrict(this.cityId(), name, this.newLocative());
    this.newName.set('');
    this.newLocative.set('');
    this.toast.show(`Kvart ${name} je dodat.`);
  }

  protected switchTab(t: Tab) {
    this.tab.set(t);
    this.newName.set('');
    this.newLocative.set('');
    this.addError.set(undefined);
    this.iconFor.set(undefined);
  }
}
