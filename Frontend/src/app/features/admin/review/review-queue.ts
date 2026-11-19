import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi, ReturnNote } from '../../../core/api/admin-api';
import { QueueItem, subscriptionStatus } from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import { Checkbox } from '../../../shared/ui/form/checkbox';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatAgo } from '../../../shared/util/dates';
import { ProfilePreview } from './profile-preview';
import { ReturnForm } from './return-form';
import {
  ADMIN_PAGE,
  AdminHeader,
  AdminTabs,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  TabOption,
} from '../shared/admin-ui';
import { waitingFor } from '../../../core/domain/admin';
import { dative } from '../../panel/shared/panel-format';

type QueueTab = 'all' | 'new' | 'changes';

const CHECKS = [
  'Na slikama se ne vide jasno lica dece',
  'Kontakt nije u opisu ni na slikama',
  'Cene i paketi deluju realno',
  'Adresa i kvart se slažu',
];

/** /admin/na-proveri(/:id) — new profiles and changes, with what changed marked. */
@Component({
  selector: 'app-review-queue',
  imports: [
    RouterLink,
    Icon,
    Checkbox,
    Sheet,
    EmptyState,
    ProfilePreview,
    ReturnForm,
    AdminHeader,
    AdminTabs,
  ],
  templateUrl: './review-queue.html',
})
export class ReviewQueue {
  readonly id = input<string>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly checks = CHECKS;

  protected readonly tab = signal<QueueTab>('all');
  protected readonly onlyChanges = signal(true);
  protected readonly checked = signal<boolean[]>([true, true, true, false]);
  protected readonly returning = signal(false);
  private readonly sheetForm = viewChild<ReturnForm>('sheetForm');

  protected readonly all = this.api.queue;
  protected readonly items = computed(() =>
    this.all().filter((q) =>
      this.tab() === 'all' ? true : this.tab() === 'new' ? q.kind === 'new' : q.kind !== 'new',
    ),
  );
  protected readonly tabs = computed<TabOption<QueueTab>[]>(() => [
    { id: 'all', label: 'Sve', count: this.all().length },
    { id: 'new', label: 'Novi profili', count: this.all().filter((q) => q.kind === 'new').length },
    {
      id: 'changes',
      label: 'Izmene',
      count: this.all().filter((q) => q.kind !== 'new').length,
    },
  ]);
  protected readonly sub = computed(() => {
    const list = this.all();
    if (!list.length) return 'ništa ne čeka';
    const oldest = list.reduce((a, b) => (a.at < b.at ? a : b));
    return `${list.length} čeka · najstariji ${waitingFor(oldest.at)}`;
  });

  /** On a phone the list and the detail are separate screens; on desktop the first opens. */
  protected readonly selected = computed<QueueItem | undefined>(
    () => this.all().find((q) => q.provider.id === this.id()) ?? this.items()[0],
  );
  protected readonly owner = computed(
    () => this.selected()?.provider.admin?.ownerName ?? 'Vlasnik',
  );
  protected readonly returnLabel = computed(() =>
    this.owner() === 'Vlasnik' || this.owner().includes(' ')
      ? 'Vrati vlasniku'
      : `Vrati ${dative(this.owner())}`,
  );
  protected readonly contact = computed(() => {
    const a = this.selected()?.provider.admin;
    return [a?.ownerName, a?.ownerPhone].filter(Boolean).join(' · ');
  });
  protected readonly heading = computed(() => {
    const q = this.selected();
    if (!q) return '';
    const n = q.provider.changes?.length ?? 0;
    if (q.kind === 'new') return `${q.title} · novi profil`;
    return n ? `${q.title} · ${n} ${n === 1 ? 'izmena' : n < 5 ? 'izmene' : 'izmena'}` : q.title;
  });
  protected readonly phoneSub = computed(() => {
    const q = this.selected();
    if (!q) return '';
    return q.kind === 'resubmitted'
      ? `${this.heading().split(' · ')[1]} · ponovo poslato`
      : q.label;
  });
  protected readonly startSection = computed(
    () => this.selected()?.provider.changes?.[0]?.section ?? 'Osnovno',
  );
  protected readonly lastComment = computed(() => {
    const p = this.selected()?.provider;
    if (!p?.resubmitted) return undefined;
    return p.admin?.history.find((v) => v.outcome === 'returned' && v.comment);
  });

  protected readonly pendingReviews = computed(() => this.api.pendingReviews().length);
  protected readonly late = computed(
    () => this.store.subscriptions().filter((s) => subscriptionStatus(s).state === 'late').length,
  );

  protected ago = formatAgo;

  protected toggleCheck(i: number, on: boolean) {
    this.checked.update((list) => list.map((v, j) => (j === i ? on : v)));
  }

  protected approve() {
    const q = this.selected();
    if (!q) return;
    this.api.approve(q.provider.id);
    const owner = q.provider.admin?.ownerName;
    this.toast.show(
      `Profil „${q.title}“ je ${q.kind === 'new' ? 'objavljen' : 'ažuriran'}.${owner ? ` ${owner} dobija SMS.` : ''}`,
    );
    this.checked.set([true, true, true, false]);
    this.router.navigate(['/admin/na-proveri']);
  }

  protected sendBack(notes: ReturnNote[]) {
    const q = this.selected();
    if (!q) return;
    this.api.returnToOwner(q.provider.id, notes);
    this.returning.set(false);
    this.toast.show(`${q.title}: vraćeno na doradu sa komentarom.`);
    this.router.navigate(['/admin/na-proveri']);
  }

  protected submitSheet() {
    this.sheetForm()?.submit();
  }
}
