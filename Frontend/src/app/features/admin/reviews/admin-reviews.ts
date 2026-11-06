import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi } from '../../../core/api/admin-api';
import { Review } from '../../../core/models';
import { hasPhone, reviewFlags } from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { formatShort } from '../../../shared/util/dates';
import {
  ADMIN_PAGE,
  AdminHeader,
  AdminTabs,
  BTN_PRIMARY,
  BTN_QUIET,
  BTN_SECONDARY,
  CARD,
  ChoiceChip,
  TabOption,
} from '../shared/admin-ui';

type Tab = 'pending' | 'published' | 'hidden';

const REASONS = [
  { label: 'Nije sa proslave', note: 'Ocenjuju samo roditelji koji su slavili preko portala.' },
  { label: 'Uvredljivo', note: 'Recenzija sadrži uvrede ili psovke.' },
  { label: 'Lični podaci', note: 'Recenzija sadrži ime, telefon ili adresu.' },
  { label: 'Reklama', note: 'Recenzija reklamira drugog ponuđača.' },
];

/** /admin/recenzije — reviews show on profiles only after the admin approves them. */
@Component({
  selector: 'app-admin-reviews',
  imports: [RouterLink, Icon, Badge, Sheet, AdminHeader, AdminTabs, ChoiceChip],
  template: `
    <div [class]="page" class="max-w-[1100px]!">
      <app-admin-header heading="Recenzije" [sub]="sub()" />
      <app-admin-tabs [tabs]="tabs()" [(selected)]="tab" label="Recenzije" />

      <ul class="flex flex-col gap-3">
        @for (r of list(); track r.review.id) {
          <li [class]="card" class="flex flex-col gap-2.5 p-4">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <span class="leading-5">
                <strong>{{ r.review.author }}</strong> o
                <a
                  [routerLink]="['/admin/ponudjaci', r.review.providerId]"
                  class="font-bold text-text no-underline hover:text-primary-700"
                  >{{ r.provider }}</a
                ><br />
                <span class="text-[13px] text-text-muted"
                  >proslava {{ r.review.inquiryId ? short(r.review.date) : '—' }}</span
                >
              </span>
              @if (r.review.inquiryId) {
                <app-badge size="sm" tone="success" icon="badge-check"
                  >Proslava preko portala</app-badge
                >
              } @else {
                <app-badge size="sm" tone="muted">Nema rezervacije</app-badge>
              }
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="flex items-center gap-0.5 text-accent-600"
                [attr.aria-label]="r.review.rating + ' od 5'"
              >
                @for (s of stars; track s) {
                  <app-icon
                    name="star"
                    [size]="18"
                    [filled]="s <= r.review.rating"
                    [class.text-border-strong]="s > r.review.rating"
                  />
                }
              </span>
              <span class="text-[14px] font-semibold">{{ r.review.rating }} od 5</span>
              @for (f of r.flags; track f) {
                <app-badge size="sm" tone="warning" icon="flag">{{ f }}</app-badge>
              }
            </div>
            <p class="text-[17px] leading-7">„{{ r.review.text }}“</p>
            @if (r.review.status === 'hidden' && r.review.rejectReason) {
              <span class="text-[14px] text-text-secondary"
                >Odbijeno: {{ r.review.rejectReason }}</span
              >
            }
            @if (r.review.status === 'pending') {
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  [class]="btnPrimary"
                  class="h-10!"
                  (click)="approve(r.review)"
                >
                  <app-icon name="check" [size]="18" />Odobri
                </button>
                <button
                  type="button"
                  [class]="btnQuiet"
                  class="h-10!"
                  (click)="askReject(r.review)"
                >
                  <app-icon name="x" [size]="18" />Odbij
                </button>
                @if (r.phone) {
                  <button
                    type="button"
                    [class]="btnSecondary"
                    class="h-10!"
                    (click)="approve(r.review, true)"
                  >
                    <app-icon name="eye-off" [size]="18" />Sakrij broj i odobri
                  </button>
                }
              </div>
            }
          </li>
        } @empty {
          <li class="py-10 text-center text-text-secondary">
            @switch (tab()) {
              @case ('pending') {
                Sve recenzije su pregledane.
              }
              @case ('hidden') {
                Nema odbijenih recenzija.
              }
              @default {
                Još nema odobrenih recenzija.
              }
            }
          </li>
        }
      </ul>
      @if (tab() === 'published' && moreCount()) {
        <p class="text-center text-[14px] text-text-muted">i još {{ moreCount() }} starijih</p>
      }
    </div>

    <app-sheet [(open)]="rejecting" heading="Odbij recenziju — razlog" variant="bottom">
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Razlog">
          @for (r of reasons; track r.label) {
            <app-choice-chip [selected]="reason() === r.label" (click)="reason.set(r.label)">{{
              r.label
            }}</app-choice-chip>
          }
        </div>
        <p class="text-text-secondary">
          Autor dobija kratko obaveštenje. Ponuđač ne vidi odbijene recenzije.
        </p>
      </div>
      <ng-container sheetFooter>
        <button
          type="button"
          [class]="btnSecondary"
          class="h-12! flex-1"
          (click)="rejecting.set(false)"
        >
          Odustani
        </button>
        <button
          type="button"
          class="h-12 flex-1 rounded-[12px] bg-danger-fg font-bold text-white hover:bg-danger-hover"
          (click)="reject()"
        >
          Odbij
        </button>
      </ng-container>
    </app-sheet>
  `,
})
export class AdminReviews {
  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly btnQuiet = BTN_QUIET;
  protected readonly reasons = REASONS;
  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly short = formatShort;

  protected readonly tab = signal<Tab>('pending');
  protected readonly rejecting = signal(false);
  protected readonly target = signal<Review | undefined>(undefined);
  protected readonly reason = signal(REASONS[0].label);

  private readonly limit = 30;

  protected readonly tabs = computed<TabOption<Tab>[]>(() => {
    const all = this.store.reviews();
    return [
      { id: 'pending', label: 'Čekaju', count: all.filter((r) => r.status === 'pending').length },
      { id: 'published', label: 'Odobrene' },
      { id: 'hidden', label: 'Odbijene' },
    ];
  });
  protected readonly sub = computed(() => {
    const n = this.api.pendingReviews().length;
    return n
      ? `${n} čeka · prikazuju se tek posle odobrenja`
      : 'sve je pregledano · prikazuju se tek posle odobrenja';
  });

  private readonly filtered = computed(() =>
    this.store
      .reviews()
      .filter((r) => r.status === this.tab())
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  protected readonly moreCount = computed(() => Math.max(0, this.filtered().length - this.limit));
  protected readonly list = computed(() => {
    const providers = this.store.providers();
    return this.filtered()
      .slice(0, this.limit)
      .map((review) => ({
        review,
        provider: providers.find((p) => p.id === review.providerId)?.name ?? '',
        flags: review.status === 'pending' ? reviewFlags(review) : [],
        phone: hasPhone(review.text),
      }));
  });

  protected approve(r: Review, maskPhone = false) {
    const text = r.text;
    this.api.approveReview(r.id, maskPhone);
    this.toast.show(
      maskPhone
        ? 'Broj je sakriven, recenzija je objavljena.'
        : 'Recenzija je objavljena na profilu.',
      { undo: () => this.api.reopenReview(r.id, text) },
    );
  }

  protected askReject(r: Review) {
    this.target.set(r);
    this.reason.set(
      r.inquiryId ? (hasPhone(r.text) ? 'Lični podaci' : 'Uvredljivo') : REASONS[0].label,
    );
    this.rejecting.set(true);
  }

  protected reject() {
    const r = this.target();
    if (!r) return;
    this.api.rejectReview(r.id, this.reason());
    this.rejecting.set(false);
    this.toast.show(`Recenzija je odbijena: ${this.reason().toLowerCase()}.`, {
      undo: () => this.api.reopenReview(r.id, r.text),
    });
  }
}
