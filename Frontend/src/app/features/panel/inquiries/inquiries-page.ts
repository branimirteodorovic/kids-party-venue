import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { SessionService } from '../../../core/session';
import { OwnerApi } from '../../../core/api/owner-api';
import { Inquiry } from '../../../core/models';
import { InquiryStatus } from '../../../shared/domain/inquiry-status';
import { InquiryStatusBadge } from '../../../shared/domain/inquiry-status-badge/inquiry-status-badge';
import { Icon } from '../../../shared/ui/icon/icon';
import { OfferBadge } from '../../../shared/ui/badge/badge';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { InquiryActions } from './inquiry-actions';
import { InquiryDetail } from './inquiry-detail';
import { formatDin } from '../../../shared/util/format';
import { formatAgo, todayIso } from '../../../shared/util/dates';
import { dueText, slotLine } from '../shared/panel-format';

type Tab = 'new' | 'deposit' | 'confirmed' | 'past' | 'closed';

const TABS: { id: Tab; label: string; statuses: InquiryStatus[] }[] = [
  { id: 'new', label: 'Novi', statuses: ['New', 'Seen'] },
  { id: 'deposit', label: 'Čeka se kapara', statuses: ['AwaitingDeposit'] },
  { id: 'confirmed', label: 'Potvrđeni', statuses: ['DepositPaid', 'PaidInFull'] },
  { id: 'past', label: 'Prošli', statuses: ['Completed'] },
  {
    id: 'closed',
    label: 'Otkazani i odbijeni',
    statuses: ['CancelledRefunded', 'CancelledForfeited', 'Declined', 'Expired', 'Archived'],
  },
];

/** /panel/upiti[/:id] — list on the left, detail on the right (tablet and desktop); one at a time on a phone. */
@Component({
  selector: 'app-inquiries-page',
  imports: [
    RouterLink,
    InquiryStatusBadge,
    Icon,
    EmptyState,
    InquiryActions,
    InquiryDetail,
    OfferBadge,
  ],
  template: `
    <div class="mx-auto flex w-full max-w-[1280px] desktop:h-dvh">
      <!-- List -->
      <section
        aria-label="Upiti"
        class="w-full shrink-0 flex-col border-border tablet:w-[340px] tablet:border-r desktop:w-[400px] desktop:overflow-y-auto"
        [class]="id() ? 'hidden tablet:flex' : 'flex'"
      >
        <div class="flex flex-col gap-3 px-4 pt-5 pb-3">
          <h1 class="text-[26px]">Upiti</h1>
          <div role="tablist" class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4">
            @for (t of tabs; track t.id) {
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="tab() === t.id"
                class="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-semibold whitespace-nowrap"
                [class]="
                  tab() === t.id
                    ? 'border-2 border-primary-600 bg-primary-50 text-primary-800'
                    : 'border-[1.5px] border-border-input bg-surface hover:border-primary-600'
                "
                (click)="tab.set(t.id)"
              >
                {{ t.label }}
                @if (count(t.id); as n) {
                  <span
                    class="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[13px]"
                    [class]="t.id === 'new' ? 'bg-info-fg text-white' : 'bg-surface-sunken'"
                    >{{ n }}</span
                  >
                }
              </button>
            }
          </div>
          <span class="text-caption text-text-muted">{{
            tab() === 'new'
              ? 'Najhitniji prvi — po roku za odgovor'
              : tab() === 'past' || tab() === 'closed'
                ? 'Najnoviji prvi'
                : 'Po datumu proslave'
          }}</span>
        </div>
        <ul class="flex flex-col gap-2 px-4 pb-32 tablet:pb-6">
          @for (q of list(); track q.id) {
            <li>
              <a
                [routerLink]="['/panel/upiti', q.id]"
                class="flex flex-col gap-1.5 rounded-lg border bg-surface px-4 py-3.5 text-text no-underline hover:text-text"
                [class]="
                  q.id === id()
                    ? 'border-2 border-primary-600 bg-primary-50'
                    : 'border-border hover:border-border-strong'
                "
              >
                <span class="flex items-baseline justify-between gap-2">
                  <strong class="text-body-lg">{{ q.parentName }}</strong>
                  <span class="text-caption text-text-muted">{{ ago(q.createdAt) }}</span>
                </span>
                <span class="font-semibold tabular-nums">{{ slot(q) }}</span>
                <span
                  class="flex flex-wrap items-center justify-between gap-2 text-[15px] text-ink-soft"
                >
                  <span>{{ q.kids }} dece · {{ q.adults }} odraslih</span
                  ><strong>{{ din(q.total) }}</strong>
                </span>
                <span class="flex flex-wrap items-center gap-2">
                  <app-inquiry-status-badge [status]="q.status" size="sm" />
                  @if (q.offer) {
                    <app-offer-badge [kind]="q.offer.kind" [label]="q.offer.label" />
                  }
                  @if (q.status === 'New' || q.status === 'Seen') {
                    <span
                      class="text-caption font-bold"
                      [class]="urgent(q) ? 'text-danger-fg' : 'text-info-fg'"
                      >{{ urgent(q) ? 'ističe ' : 'do ' }}{{ due(q.respondBy) }}</span
                    >
                  } @else if (q.status === 'AwaitingDeposit' && q.depositDueAt) {
                    <span class="text-caption font-bold text-warning-fg"
                      >kapara do {{ due(q.depositDueAt) }}</span
                    >
                  }
                  @if (q.changeRequest?.status === 'pending') {
                    <span class="text-caption font-bold text-primary-700">· zahtev za izmenu</span>
                  }
                </span>
              </a>
            </li>
          } @empty {
            <li>
              <app-empty-state
                heading="Ovde nema upita"
                message="Kad roditelji pošalju upit, stiže ovde i SMS-om."
                icon="inbox"
              />
            </li>
          }
          @if (tab() === 'new' && list().length) {
            <li
              class="flex gap-2.5 rounded-md bg-surface-muted px-3.5 py-3 text-caption text-text-secondary"
            >
              <app-icon name="info" [size]="18" class="mt-0.5" />Upit na koji ne odgovorite za 48
              sati ističe, a roditelj dobija predlog drugih prostora.
            </li>
          }
        </ul>
      </section>

      <!-- Detail -->
      <section
        class="min-w-0 flex-1 desktop:overflow-y-auto"
        [class]="id() ? 'block' : 'hidden tablet:block'"
      >
        @if (selected(); as q) {
          <app-inquiry-detail
            [inquiry]="q"
            (accept)="actions().openAccept($event)"
            (decline)="actions().openDecline($event)"
            (deposit)="actions().openDeposit($event)"
          />
        } @else {
          <div class="flex h-full items-center justify-center p-10">
            <app-empty-state
              heading="Izaberite upit"
              message="Detalji, poruke i istorija upita pojaviće se ovde."
              icon="inbox"
              plain
            />
          </div>
        }
      </section>
    </div>
    <app-inquiry-actions />
  `,
})
export class InquiriesPage {
  readonly id = input<string>();

  private readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(OwnerApi);
  protected readonly actions = viewChild.required(InquiryActions);

  protected readonly tabs = TABS;
  protected readonly tab = signal<Tab>('new');

  private readonly mine = computed(() =>
    this.store.inquiries().filter((q) => q.providerId === this.session.activeProvider().id),
  );
  protected readonly selected = computed(() => this.mine().find((q) => q.id === this.id()));

  protected readonly list = computed(() => {
    const statuses = TABS.find((t) => t.id === this.tab())!.statuses;
    const list = this.mine().filter((q) => statuses.includes(q.status));
    switch (this.tab()) {
      case 'new':
        return list.sort((a, b) => a.respondBy.localeCompare(b.respondBy));
      case 'past':
      case 'closed':
        return list.sort((a, b) => b.date.localeCompare(a.date));
      default:
        return list.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    }
  });

  constructor() {
    // Opening a new inquiry marks it read; and its tab becomes the active one.
    effect(() => {
      const q = this.selected();
      if (!q) return;
      untracked(() => {
        const t = TABS.find((x) => x.statuses.includes(q.status));
        if (t && t.id !== this.tab() && !this.list().some((x) => x.id === q.id)) this.tab.set(t.id);
        if (q.status === 'New') this.api.markSeen(q.id);
      });
    });
  }

  protected count(tab: Tab): number {
    if (tab !== 'new' && tab !== 'deposit') return 0;
    const statuses = TABS.find((t) => t.id === tab)!.statuses;
    return this.mine().filter((q) => statuses.includes(q.status)).length;
  }

  protected urgent(q: Inquiry) {
    return q.respondBy.slice(0, 10) <= todayIso();
  }

  protected din = formatDin;
  protected slot = slotLine;
  protected due = dueText;
  protected ago(ts: string) {
    return formatAgo(ts);
  }
}
