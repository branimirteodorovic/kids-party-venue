import { booleanAttribute, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Inquiry } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { InquiryStatusBadge } from '../../../shared/domain/inquiry-status-badge/inquiry-status-badge';
import { DemoStore } from '../../../demo/demo-store';
import { packageOf } from '../../../core/domain/pricing';
import { formatDin } from '../../../shared/util/format';
import { formatAgo } from '../../../shared/util/dates';
import { childLine, dueText, slotLine, firstName } from './panel-format';
import { OfferBadge } from '../../../shared/ui/badge/badge';

/** The owner's working card: status on top, who and when in the middle, one big action at the bottom. */
@Component({
  selector: 'app-owner-inquiry-card',
  imports: [RouterLink, Icon, InquiryStatusBadge, OfferBadge],
  template: `
    @let q = inquiry();
    <article class="overflow-hidden rounded-[18px] border-[1.5px] bg-surface" [class]="frame()">
      <a
        [routerLink]="['/panel/upiti', q.id]"
        class="flex flex-col gap-2.5 px-4 pt-4 pb-3 text-text no-underline hover:text-text"
      >
        <span class="flex items-center justify-between gap-2">
          <app-inquiry-status-badge [status]="q.status" size="sm" />
          <span class="text-caption text-text-muted">{{ ago() }}</span>
        </span>
        <span class="flex items-baseline justify-between gap-2">
          <strong class="text-xl leading-[26px]">{{ q.parentName }}</strong>
          <app-icon name="chevron-right" [size]="20" class="text-text-muted" />
        </span>
        <span class="text-[19px] leading-[26px] font-bold tabular-nums">{{ slot() }}</span>
        @if (!compact()) {
          <span class="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[15px] text-ink-soft">
            <span class="flex items-center gap-1.5"
              ><app-icon name="users" [size]="18" class="text-text-muted" />{{ q.kids }} dece ·
              {{ q.adults }} odr.</span
            >
            <span class="flex items-center gap-1.5"
              ><app-icon name="cake" [size]="18" class="text-text-muted" />{{ child() }}</span
            >
            <span class="flex items-center gap-1.5"
              ><app-icon name="gift" [size]="18" class="text-text-muted" />{{ packageName() }}</span
            >
            <span class="flex items-center gap-1.5 font-bold"
              ><app-icon name="banknote" [size]="18" class="text-text-muted" />{{
                din(q.total)
              }}</span
            >
          </span>
          @if (q.offer; as o) {
            <span class="flex flex-wrap items-center gap-2 text-caption text-text-muted">
              <app-offer-badge [kind]="o.kind" [label]="o.label" />
              umesto <span class="line-through">{{ din(o.regularTotal) }}</span>
            </span>
          }
          @if (q.message) {
            <span class="rounded-md bg-surface-muted px-3 py-2.5 text-[15px] text-ink-soft"
              >„{{ q.message }}“</span
            >
          }
        } @else {
          <span class="text-[15px] text-ink-soft"
            >{{ q.kids }} dece · {{ child() }} · {{ din(q.total) }}
            @if (q.offer; as o) {
              <span class="font-semibold text-accent-800">· {{ o.label }}</span>
            }
          </span>
        }
        @switch (q.status) {
          @case ('AwaitingDeposit') {
            <span
              class="flex items-center gap-2 rounded-md bg-warning-bg px-3 py-2.5 font-bold text-warning-fg"
            >
              <app-icon name="hourglass" [size]="20" />{{ din(q.deposit) }} · ističe
              {{ due(q.depositDueAt!) }}
            </span>
          }
          @case ('New') {
            <span class="text-caption font-bold text-info-fg"
              >Odgovorite do {{ due(q.respondBy) }}</span
            >
          }
          @case ('Seen') {
            <span class="text-caption font-bold text-info-fg"
              >Odgovorite do {{ due(q.respondBy) }}</span
            >
          }
        }
      </a>
      @if (q.status === 'New' || q.status === 'Seen') {
        <div class="grid grid-cols-2 gap-2 px-4 pb-4">
          <button
            type="button"
            class="h-14 rounded-[14px] border-2 border-border-strong bg-surface text-button font-bold text-text-secondary hover:bg-surface-muted"
            (click)="decline.emit(q)"
          >
            Odbij
          </button>
          <button
            type="button"
            class="flex h-14 items-center justify-center gap-1.5 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="accept.emit(q)"
          >
            <app-icon name="check" [size]="22" />Prihvati
          </button>
        </div>
      } @else if (q.status === 'AwaitingDeposit') {
        <div class="flex gap-2 px-4 pb-4">
          <a
            [href]="'tel:+381' + q.parentPhone.replace(' ', '')"
            [attr.aria-label]="'Pozovi ' + first()"
            class="flex size-14 shrink-0 items-center justify-center rounded-[14px] border-2 border-primary-200 text-primary-700 hover:bg-primary-50"
          >
            <app-icon name="phone" [size]="22" />
          </a>
          <button
            type="button"
            class="h-14 flex-1 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
            (click)="deposit.emit(q)"
          >
            Kapara primljena
          </button>
        </div>
      }
    </article>
  `,
})
export class OwnerInquiryCard {
  readonly inquiry = input.required<Inquiry>();
  readonly compact = input(false, { transform: booleanAttribute });
  readonly accept = output<Inquiry>();
  readonly decline = output<Inquiry>();
  readonly deposit = output<Inquiry>();

  private readonly store = inject(DemoStore);

  protected readonly frame = computed(() => {
    switch (this.inquiry().status) {
      case 'New':
      case 'Seen':
        return 'border-info-border shadow-[0_2px_10px_rgb(31_95_173/0.08)]';
      case 'AwaitingDeposit':
        return 'border-warning-border';
      default:
        return 'border-border';
    }
  });
  protected readonly ago = computed(() => formatAgo(this.inquiry().createdAt));
  protected readonly slot = computed(() => slotLine(this.inquiry()));
  protected readonly child = computed(() => childLine(this.inquiry()));
  protected readonly first = computed(() => firstName(this.inquiry().parentName));
  protected readonly packageName = computed(() => {
    const p = this.store.providers().find((x) => x.id === this.inquiry().providerId);
    return p ? packageOf(p, this.inquiry().packageId).name : '';
  });
  protected din = formatDin;
  protected due = dueText;
}
