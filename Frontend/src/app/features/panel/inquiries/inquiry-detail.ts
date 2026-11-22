import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { Inquiry } from '../../../core/models';
import { DemoStore } from '../../../demo/demo-store';
import { depositDueDate, OwnerApi } from '../../../core/api/owner-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Chip } from '../../../shared/ui/chip/chip';
import { ConfirmDialog } from '../../../shared/ui/feedback/sheet';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { packageOf, packagePrice } from '../../../core/domain/pricing';
import { slotsFor } from '../../../core/domain/availability';
import { formatDin, formatTimeRange } from '../../../shared/util/format';
import {
  addDays,
  dateOf,
  daysBetween,
  formatClock,
  formatFull,
  formatShort,
  formatUntil,
  formatUntilOpen,
  todayIso,
} from '../../../shared/util/dates';
import { dueText, firstName, genitive, slotLine, dative } from '../shared/panel-format';
import { bankAccount } from '../../public/tracking/party-text';
import { ChangeRequestBox } from './change-request-box';
import { OfferBadge } from '../../../shared/ui/badge/badge';

interface QuickReply {
  label: string;
  text: string;
}

/** One inquiry, everything the owner needs to decide and act. Money is only recorded, never moved. */
@Component({
  selector: 'app-inquiry-detail',
  imports: [RouterLink, NgTemplateOutlet, Icon, Chip, ConfirmDialog, ChangeRequestBox, OfferBadge],
  template: `
    @let q = inquiry();
    <header
      class="sticky top-16 z-10 flex h-[60px] items-center gap-1 border-b border-surface-sunken bg-surface pr-2 pl-1 tablet:hidden"
    >
      <a
        routerLink="/panel/upiti"
        class="flex h-12 items-center gap-0.5 pr-2.5 pl-1.5 font-semibold"
        ><app-icon name="chevron-left" [size]="24" />Upiti</a
      >
    </header>
    <div
      class="flex flex-col gap-6 px-4 pt-4 pb-32 tablet:px-6 tablet:pt-6 desktop:px-8 desktop:pb-12"
    >
      <div>
        <h1 class="text-[26px] leading-8 desktop:text-[30px] desktop:leading-9">
          {{ q.parentName }}
        </h1>
        <span class="text-text-muted">
          <span class="hidden desktop:inline"
            >{{ full(q.date) }} · {{ range(q.start, q.end) }} · {{ q.childName }} puni
            {{ q.childAge }} · </span
          >Upit stigao {{ due(q.createdAt) }}
        </span>
      </div>

      <!-- Status -->
      <section
        aria-labelledby="iq-status"
        class="flex flex-col gap-3 rounded-[20px] border-[1.5px] p-[18px]"
        [class]="statusBox()"
      >
        <span
          class="inline-flex h-[30px] items-center gap-1.5 self-start rounded-full border bg-surface pr-3 pl-2.5 text-[15px] font-bold"
          [class]="statusBadge()"
        >
          <app-icon [name]="statusIcon()" [size]="17" />{{ statusLabel() }}
        </span>
        @switch (q.status) {
          @case ('New') {
            <ng-container *ngTemplateOutlet="waiting" />
          }
          @case ('Seen') {
            <ng-container *ngTemplateOutlet="waiting" />
          }
          @case ('AwaitingDeposit') {
            <h2 id="iq-status" class="text-[21px] leading-7">
              {{ first(q.parentName) }} treba da uplati kaparu od {{ din(q.deposit) }} do
              {{ due(q.depositDueAt!) }}.
            </h2>
            <span class="text-ink-soft"
              >Ako ne stigne, termin se sam oslobađa i {{ first(q.parentName) }} dobija
              obaveštenje.</span
            >
            <div class="grid grid-cols-[1fr_auto] gap-2">
              <button
                type="button"
                class="h-14 rounded-[14px] bg-primary-600 text-button font-bold text-white hover:bg-primary-700"
                (click)="deposit.emit(q)"
              >
                Kapara primljena
              </button>
              <button
                type="button"
                class="h-14 rounded-[14px] border-2 border-primary-200 bg-surface px-4 font-bold text-primary-700 hover:bg-primary-50"
                (click)="extend(q)"
              >
                Produži rok
              </button>
            </div>
          }
          @case ('DepositPaid') {
            <h2 id="iq-status" class="text-[21px] leading-7">
              Termin je potvrđen. Proslava je {{ inDays(q.date) }}.
            </h2>
            <span class="text-ink-soft"
              >Ostatak od {{ din(q.total - q.deposit) }} {{ first(q.parentName) }} plaća na dan
              proslave. Zabeležite ga ako želite — nije obavezno.</span
            >
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="h-14 flex-1 rounded-[14px] bg-primary-600 px-4 font-bold text-white hover:bg-primary-700"
                (click)="paid(q)"
              >
                Evidentiraj ostatak uplate
              </button>
              <button
                type="button"
                class="h-14 rounded-[14px] border-2 border-danger-border bg-surface px-4 font-bold text-danger-fg hover:bg-danger-bg"
                (click)="cancelOpen.set(true)"
              >
                Otkaži proslavu
              </button>
            </div>
          }
          @case ('PaidInFull') {
            <h2 id="iq-status" class="text-[21px] leading-7">
              Sve je plaćeno. Proslava je {{ inDays(q.date) }}.
            </h2>
            <span class="text-ink-soft"
              >{{ q.kids }} dece · {{ packageName() }} · {{ q.start }}</span
            >
          }
          @case ('Completed') {
            <h2 id="iq-status" class="text-[21px] leading-7">
              Proslava je održana {{ short(q.date) }}.
            </h2>
            <span class="text-ink-soft"
              >{{ first(q.parentName) }} je dobila poziv da oceni proslavu.</span
            >
          }
          @case ('CancelledRefunded') {
            <h2 id="iq-status" class="text-[21px] leading-7">
              Roditelj je otkazao na vreme — vratite kaparu od {{ din(q.deposit) }}.
            </h2>
            <span class="text-ink-soft"
              >Otkazano: {{ due(q.cancelledAt!) }}. Kapara se vraća istim putem kojim je
              stigla.</span
            >
            @if (!refunded()) {
              <button
                type="button"
                class="h-14 rounded-[14px] bg-primary-600 font-bold text-white hover:bg-primary-700"
                (click)="refund(q)"
              >
                Kapara vraćena
              </button>
              <span class="text-caption text-text-muted"
                >Kad pritisnete, {{ first(q.parentName) }} dobija poruku da je novac vraćen.</span
              >
            } @else {
              <span class="flex items-center gap-1.5 font-bold text-success-fg"
                ><app-icon name="check" [size]="20" />Povraćaj je zabeležen.</span
              >
            }
          }
          @case ('CancelledForfeited') {
            <h2 id="iq-status" class="text-[21px] leading-7">
              Roditelj je otkazao posle roka — kapara od {{ din(q.deposit) }} ostaje vama.
            </h2>
            <span class="text-ink-soft"
              >Ništa ne treba da vraćate. {{ first(q.parentName) }} je pre otkazivanja videla da se
              kapara ne vraća.</span
            >
          }
          @case ('Declined') {
            <h2 id="iq-status" class="text-[21px] leading-7">Odbili ste ovaj upit.</h2>
            @if (q.declineReason) {
              <span class="text-ink-soft">Razlog: {{ q.declineReason }}</span>
            }
          }
          @case ('Expired') {
            <h2 id="iq-status" class="text-[21px] leading-7">Upit je istekao bez odgovora.</h2>
            <span class="text-ink-soft"
              >{{ first(q.parentName) }} je dobila predlog drugih prostora.</span
            >
          }
          @default {
            <h2 id="iq-status" class="text-[21px] leading-7">Upit je otkazan.</h2>
          }
        }
      </section>

      <ng-template #waiting>
        <h2 id="iq-status" class="text-[21px] leading-7">
          {{ first(q.parentName) }} čeka vaš odgovor do {{ due(q.respondBy) }}.
        </h2>
        <span class="text-ink-soft">
          @if (slotFree()) {
            Termin {{ short(q.date) }} u {{ q.start }} je slobodan u vašem kalendaru. Kad
            prihvatite, termin se zadržava {{ until(depositUntil()) }} u 20:00.
          } @else {
            <strong class="text-danger-fg"
              >Pažnja: termin {{ short(q.date) }} u {{ q.start }} je u međuvremenu zauzet u
              kalendaru.</strong
            >
          }
        </span>
        <div class="grid grid-cols-2 gap-2">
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
      </ng-template>

      @if (q.changeRequest?.status === 'pending') {
        <app-change-request-box [inquiry]="q" />
      }

      <!-- Contact -->
      <div class="grid grid-cols-3 gap-2">
        <a
          [href]="tel()"
          class="flex h-14 items-center justify-center gap-1.5 rounded-[14px] border-2 border-primary-200 font-bold text-primary-700 no-underline hover:bg-primary-50"
          ><app-icon name="phone" [size]="20" />Pozovi</a
        >
        <a
          href="#iq-messages"
          class="flex h-14 items-center justify-center gap-1.5 rounded-[14px] border-2 border-primary-200 font-bold text-primary-700 no-underline hover:bg-primary-50"
          ><app-icon name="message-circle" [size]="20" />Viber</a
        >
        <a
          [href]="'sms:' + tel().slice(4)"
          class="flex h-14 items-center justify-center gap-1.5 rounded-[14px] border-2 border-primary-200 font-bold text-primary-700 no-underline hover:bg-primary-50"
          ><app-icon name="smartphone" [size]="20" />SMS</a
        >
      </div>

      <div class="grid gap-6 desktop:grid-cols-2">
        <!-- Party -->
        <section aria-labelledby="iq-party" class="flex flex-col gap-2.5">
          <h2 id="iq-party" class="text-xl">Proslava</h2>
          <dl
            class="grid grid-cols-[auto_1fr] overflow-hidden rounded-lg border border-border bg-surface"
          >
            <dt class="px-3.5 py-[11px] text-text-muted">Termin</dt>
            <dd class="px-3.5 py-[11px] text-right font-bold tabular-nums">{{ slot(q) }}</dd>
            <dt class="border-t border-surface-sunken px-3.5 py-[11px] text-text-muted">
              Slavljenik
            </dt>
            <dd class="border-t border-surface-sunken px-3.5 py-[11px] text-right">
              {{ q.childName }}, puni {{ q.childAge }}
            </dd>
            <dt class="border-t border-surface-sunken px-3.5 py-[11px] text-text-muted">Gosti</dt>
            <dd class="border-t border-surface-sunken px-3.5 py-[11px] text-right">
              {{ q.kids }} dece · {{ q.adults }} odraslih
            </dd>
            <dt class="border-t border-surface-sunken px-3.5 py-[11px] text-text-muted">Paket</dt>
            <dd class="border-t border-surface-sunken px-3.5 py-[11px] text-right">
              {{ packageName() }}
            </dd>
            <dt class="border-t border-surface-sunken px-3.5 py-[11px] text-text-muted">Ukupno</dt>
            <dd class="border-t border-surface-sunken px-3.5 py-[11px] text-right">
              @if (q.offer) {
                <span class="text-text-muted line-through">{{ din(q.offer.regularTotal) }}</span>
              }
              <strong class="font-heading text-xl"> {{ din(q.total) }}</strong>
              @if (q.offer; as o) {
                <span class="mt-1 flex flex-wrap items-center justify-end gap-1.5">
                  <app-offer-badge [kind]="o.kind" [label]="o.label" />
                  @if (o.freeExtra) {
                    <span class="text-caption font-semibold text-accent-800"
                      >+ {{ o.freeExtra }} gratis</span
                    >
                  }
                </span>
                <span class="text-caption text-text-muted"
                  >Cena iz upita važi i ako ponudu izmenite ili završite.</span
                >
              }
              @if (priceNote()) {
                <br /><span class="text-caption text-text-muted">{{ priceNote() }}</span>
              }
            </dd>
            <dt class="border-t border-surface-sunken px-3.5 py-[11px] text-text-muted">Telefon</dt>
            <dd class="border-t border-surface-sunken px-3.5 py-[11px] text-right">
              +381 {{ q.parentPhone }} <span class="text-caption text-success-fg">· potvrđen</span>
            </dd>
          </dl>
          @if (q.message) {
            <div class="rounded-[14px] bg-surface-muted px-3.5 py-3">
              <span class="text-caption font-semibold text-text-muted"
                >Poruka od {{ gen(q.parentName) }}</span
              ><br />„{{ q.message }}“
            </div>
          }
        </section>

        <!-- Deadlines / money -->
        <section aria-labelledby="iq-money" class="flex flex-col gap-2.5">
          @if (q.status === 'New' || q.status === 'Seen') {
            <h2 id="iq-money" class="text-xl">Rokovi ako prihvatite</h2>
            <ul class="overflow-hidden rounded-lg border border-border bg-surface">
              <li class="flex gap-3 px-3.5 py-3">
                <app-icon name="banknote" [size]="20" class="mt-0.5 text-warning-fg" /><span
                  class="leading-[22px]"
                  ><strong>Kapara {{ din(q.deposit) }} {{ until(depositUntil()) }}</strong
                  ><br /><span class="text-caption text-text-muted"
                    >ako ne stigne, termin se sam oslobađa</span
                  ></span
                >
              </li>
              <li class="flex gap-3 border-t border-surface-sunken px-3.5 py-3">
                <app-icon name="undo-2" [size]="20" class="mt-0.5 text-success-fg" /><span
                  class="leading-[22px]"
                  ><strong>{{
                    untilOpen(freeCancel())
                      ? 'Besplatno otkazivanje ' + untilOpen(freeCancel())
                      : 'Rok za besplatno otkazivanje je prošao'
                  }}</strong
                  ><br /><span class="text-caption text-text-muted">{{
                    untilOpen(freeCancel())
                      ? 'posle toga kapara ostaje vama'
                      : 'ako roditelj otkaže, kapara ostaje vama'
                  }}</span></span
                >
              </li>
              <li class="flex gap-3 border-t border-surface-sunken px-3.5 py-3">
                <app-icon name="users" [size]="20" class="mt-0.5 text-info-fg" /><span
                  class="leading-[22px]"
                  ><strong>{{
                    untilOpen(changeKids())
                      ? 'Izmena broja dece ' + untilOpen(changeKids())
                      : 'Broj dece se više ne menja'
                  }}</strong></span
                >
              </li>
            </ul>
          } @else {
            <h2 id="iq-money" class="text-xl">Novac</h2>
            <dl
              class="grid grid-cols-[auto_1fr] overflow-hidden rounded-lg border border-border bg-surface"
            >
              <dt class="px-3.5 py-[11px] text-text-muted">Ukupno</dt>
              <dd class="px-3.5 py-[11px] text-right font-bold">{{ din(q.total) }}</dd>
              <dt class="border-t border-surface-sunken px-3.5 py-[11px] text-text-muted">
                Kapara
              </dt>
              <dd class="border-t border-surface-sunken px-3.5 py-[11px] text-right">
                {{ din(q.deposit) }}
                @if (q.depositPaidAt) {
                  <span class="text-caption text-success-fg"
                    >· zabeleženo {{ short(dateOf(q.depositPaidAt)) }}</span
                  >
                } @else {
                  <span class="text-caption font-bold text-warning-fg">· nije zabeležena</span>
                }
              </dd>
              <dt class="border-t border-surface-sunken px-3.5 py-[11px] text-text-muted">
                Ostatak
              </dt>
              <dd class="border-t border-surface-sunken px-3.5 py-[11px] text-right">
                {{
                  q.paidInFullAt
                    ? 'plaćen ' + short(dateOf(q.paidInFullAt))
                    : din(q.total - q.deposit)
                }}
              </dd>
            </dl>
            <span class="flex gap-2 text-caption text-text-secondary"
              ><app-icon name="lock" [size]="18" class="mt-0.5" />{{ first(q.parentName) }} plaća
              vama direktno. Slavljenik.rs samo beleži.</span
            >
          }
          @if (q.status === 'New' || q.status === 'Seen') {
            <span class="flex gap-2 text-caption text-text-secondary"
              ><app-icon name="lock" [size]="18" class="mt-0.5" />Novac ide direktno od roditelja
              vama (račun {{ account() }}). Slavljenik.rs samo beleži šta je uplaćeno.</span
            >
          }
        </section>
      </div>

      <!-- Messages -->
      <section
        id="iq-messages"
        aria-labelledby="iq-messages-h"
        class="flex scroll-mt-28 flex-col gap-2.5"
      >
        <h2 id="iq-messages-h" class="text-xl">Poruke</h2>
        <div class="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-3.5">
          @for (m of q.messages; track $index) {
            @if (m.from === 'parent') {
              <div class="flex max-w-[85%] flex-col self-start">
                <span class="text-[13px] font-semibold text-text-muted">{{
                  first(q.parentName)
                }}</span>
                <span class="rounded-[4px_16px_16px_16px] bg-surface-sunken px-3.5 py-2.5">{{
                  m.text
                }}</span>
                <span class="text-xs text-disabled-fg">{{ clock(m.at) }}</span>
              </div>
            } @else {
              <div class="flex max-w-[85%] flex-col items-end self-end">
                <span
                  class="rounded-[16px_4px_16px_16px] bg-primary-600 px-3.5 py-2.5 text-white"
                  >{{ m.text }}</span
                >
                <span class="text-xs text-disabled-fg">{{ clock(m.at) }}</span>
              </div>
            }
          } @empty {
            <span class="text-caption text-text-muted">Još nema poruka.</span>
          }
          <span class="pt-1 text-caption font-semibold text-text-secondary"
            >Brzi odgovori — jedan dodir ubacuje tekst, pre slanja ga možete izmeniti</span
          >
          <div class="flex flex-wrap gap-2">
            @for (r of quickReplies(); track r.label) {
              <button appChip size="sm" [selected]="picked() === r.label" (click)="useReply(r)">
                {{ r.label }}
              </button>
            }
          </div>
          <label for="iq-reply" class="sr-only">Poruka {{ dat(q.parentName) }}</label>
          <textarea
            id="iq-reply"
            rows="3"
            class="rounded-[14px] border-[1.5px] border-border-input px-3.5 py-3 leading-[23px] focus:border-2 focus:border-primary-600 focus:outline-none"
            [placeholder]="'Poruka ' + dat(q.parentName) + '…'"
            [value]="draft()"
            (input)="draft.set($any($event.target).value)"
          ></textarea>
          @if (picked()) {
            <span class="-mt-1 text-[13px] text-text-muted"
              >Šablon je ubačen — izmenite ga po želji pre slanja.</span
            >
          }
          <span class="flex items-center justify-between gap-3">
            <span class="text-caption text-text-muted"
              >{{ first(q.parentName) }} dobija poruku SMS-om i na stranici svoje proslave.</span
            >
            <button
              type="button"
              class="flex h-12 shrink-0 items-center gap-2 rounded-md bg-primary-600 px-5 font-bold text-white hover:bg-primary-700 disabled:bg-border disabled:text-disabled-fg"
              [disabled]="!draft().trim()"
              (click)="send(q)"
            >
              <app-icon name="send" [size]="20" />Pošalji
            </button>
          </span>
        </div>
      </section>

      <!-- History -->
      <section aria-labelledby="iq-history" class="flex flex-col gap-2.5">
        <h2 id="iq-history" class="text-xl">Istorija</h2>
        <ol class="flex flex-col gap-2.5 text-[15px] text-ink-soft">
          @for (h of history(); track $index; let first = $first) {
            <li class="flex gap-2.5">
              <span
                class="mt-[7px] size-2.5 shrink-0 rounded-full"
                [class]="first ? 'bg-info-fg' : 'bg-border-strong'"
              ></span>
              <span
                ><strong>{{ h.text }}</strong> · {{ due(h.at) }}</span
              >
            </li>
          }
        </ol>
      </section>
    </div>

    <app-confirm-dialog
      [(open)]="cancelOpen"
      [heading]="'Otkazati proslavu ' + short(q.date) + '?'"
      confirmLabel="Da, otkaži i vrati kaparu"
      cancelLabel="Ne, zadrži"
      (confirmed)="cancel(q)"
    >
      {{ first(q.parentName) }} dobija poruku. Kaparu od {{ din(q.deposit) }} vraćate vi, istim
      putem kojim je stigla. Ovo se ne može poništiti.
    </app-confirm-dialog>
  `,
})
export class InquiryDetail {
  readonly inquiry = input.required<Inquiry>();
  readonly accept = output<Inquiry>();
  readonly decline = output<Inquiry>();
  readonly deposit = output<Inquiry>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(OwnerApi);
  private readonly toast = inject(ToastService);

  protected readonly draft = signal('');
  protected readonly picked = signal<string | undefined>(undefined);
  protected readonly cancelOpen = signal(false);
  private readonly today = todayIso();

  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.id === this.inquiry().providerId)!,
  );
  /** "Srednji · Sa pićem za odrasle · Diskoteka" */
  protected readonly packageName = computed(() => {
    const q = this.inquiry();
    const pkg = packageOf(this.provider(), q.packageId);
    const variant = pkg.variants?.find((v) => v.id === q.variantId);
    return [pkg.name, variant?.name, q.activity].filter(Boolean).join(' · ');
  });
  protected readonly priceNote = computed(() => {
    const pkg = packageOf(this.provider(), this.inquiry().packageId);
    return pkg.pricing === 'perChild'
      ? `${Math.max(this.inquiry().kids, pkg.minKids)} × ${formatDin(packagePrice(pkg, this.inquiry().date))}`
      : '';
  });
  protected readonly depositUntil = computed(() =>
    depositDueDate(this.inquiry().date, this.provider().deposit.dueDays),
  );
  protected readonly freeCancel = computed(() =>
    addDays(this.inquiry().date, -this.provider().deposit.freeCancelDays),
  );
  protected readonly changeKids = computed(() =>
    addDays(this.inquiry().date, -this.provider().deposit.changeKidsDays),
  );
  protected readonly account = computed(() => bankAccount(this.provider().id));
  protected readonly tel = computed(
    () => 'tel:+381' + this.inquiry().parentPhone.replace(/\s/g, ''),
  );
  protected readonly refunded = computed(() =>
    this.inquiry().history.some((h) => h.text.startsWith('Kapara je vraćena')),
  );
  protected readonly history = computed(() => [...this.inquiry().history].reverse());

  /** Is the slot still free if we ignore this very inquiry? */
  protected readonly slotFree = computed(() => {
    const q = this.inquiry();
    const others = {
      inquiries: this.store.inquiries().filter((i) => i.id !== q.id),
      blocks: this.store.blocks(),
    };
    return (
      slotsFor(this.provider(), q.date, others).find((s) => s.start === q.start)?.status === 'free'
    );
  });

  protected readonly statusView = computed(() => {
    switch (this.inquiry().status) {
      case 'New':
        return {
          box: 'bg-info-bg border-info-border',
          badge: 'border-info-border text-info-fg',
          icon: 'mail',
          label: 'Novi upit',
        };
      case 'Seen':
        return {
          box: 'bg-info-bg border-info-border',
          badge: 'border-info-border text-info-fg',
          icon: 'eye',
          label: 'Pročitan',
        };
      case 'AwaitingDeposit':
        return {
          box: 'bg-warning-bg border-warning-border',
          badge: 'border-warning-border text-warning-fg',
          icon: 'hourglass',
          label: 'Čeka se kapara',
        };
      case 'DepositPaid':
        return {
          box: 'bg-success-bg border-success-border',
          badge: 'border-success-border text-success-fg',
          icon: 'circle-check',
          label: 'Kapara uplaćena',
        };
      case 'PaidInFull':
        return {
          box: 'bg-paid-bg border-paid-border',
          badge: 'border-paid-border text-paid-fg',
          icon: 'banknote',
          label: 'Plaćeno u celosti',
        };
      case 'Completed':
        return {
          box: 'bg-completed-bg border-completed-border',
          badge: 'border-completed-border text-completed-fg',
          icon: 'flag',
          label: 'Održano',
        };
      case 'CancelledRefunded':
        return {
          box: 'bg-refunded-bg border-refunded-border',
          badge: 'border-refunded-border text-refunded-fg',
          icon: 'undo-2',
          label: 'Otkazano na vreme',
        };
      case 'CancelledForfeited':
        return {
          box: 'bg-danger-bg border-danger-border',
          badge: 'border-danger-border text-danger-fg',
          icon: 'circle-x',
          label: 'Otkazano posle roka',
        };
      case 'Declined':
        return {
          box: 'bg-surface-muted border-border',
          badge: 'border-dashed border-border-input text-text-muted',
          icon: 'circle-minus',
          label: 'Odbijeno',
        };
      case 'Expired':
        return {
          box: 'bg-surface-muted border-border',
          badge: 'border-dashed border-border-input text-text-muted',
          icon: 'clock',
          label: 'Isteklo',
        };
      default:
        return {
          box: 'bg-surface-muted border-border',
          badge: 'border-dashed border-border-input text-text-muted',
          icon: 'archive',
          label: 'Otkazano',
        };
    }
  });
  protected readonly statusBox = computed(() => this.statusView().box);
  protected readonly statusBadge = computed(() => this.statusView().badge);
  protected readonly statusIcon = computed(() => this.statusView().icon);
  protected readonly statusLabel = computed(() => this.statusView().label);

  protected readonly quickReplies = computed<QuickReply[]>(() => {
    const p = this.provider();
    const q = this.inquiry();
    return [
      {
        label: 'Spoljna torta',
        text: 'Može, naravno! Spoljna torta je dozvoljena, naplaćujemo 500 din za serviranje (tanjiri, nož, svećice).',
      },
      {
        label: 'Podaci za uplatu',
        text: `Kaparu od ${formatDin(q.deposit)} možete uplatiti na račun ${bankAccount(p.id)} (primalac: ${p.name}), ili gotovinom kod nas.`,
      },
      {
        label: 'Parking',
        text: p.parking ? `${p.parking}.` : 'Parking je ispred prostora, besplatan.',
      },
      { label: 'Ulaz ranije', text: 'Možete doći 30 minuta ranije da postavite dekoraciju.' },
    ];
  });

  protected din = formatDin;
  protected range = formatTimeRange;
  protected short = formatShort;
  protected full = formatFull;
  protected until = formatUntil;
  protected untilOpen = formatUntilOpen;
  protected due = dueText;
  protected slot = slotLine;
  protected first = firstName;
  protected gen = genitive;
  protected dat = dative;
  protected dateOf = dateOf;
  protected clock = formatClock;

  protected inDays(date: string) {
    const d = daysBetween(this.today, date);
    return d === 0 ? 'danas' : d === 1 ? 'sutra' : d < 0 ? 'prošla' : `za ${d} dana`;
  }

  protected useReply(r: QuickReply) {
    this.picked.set(r.label);
    this.draft.set(r.text);
  }

  protected send(q: Inquiry) {
    this.api.sendMessage(q.id, this.draft().trim());
    this.draft.set('');
    this.picked.set(undefined);
    this.toast.show('Poruka je poslata.');
  }

  protected extend(q: Inquiry) {
    const before = structuredClone(q);
    this.api.extendDeposit(q.id, 2);
    this.toast.show('Rok za kaparu je produžen za 2 dana.', {
      undo: () => this.api.restore(before),
    });
  }

  protected paid(q: Inquiry) {
    const before = structuredClone(q);
    this.api.paidInFull(q.id);
    this.toast.show('Ostatak je zabeležen. Plaćeno u celosti.', {
      undo: () => this.api.restore(before),
    });
  }

  protected refund(q: Inquiry) {
    this.api.refundRecorded(q.id);
    this.toast.show(`${firstName(q.parentName)} je obaveštena da je kapara vraćena.`);
  }

  protected cancel(q: Inquiry) {
    this.api.cancelByOwner(q.id, 'otkazao vlasnik');
    this.toast.show('Proslava je otkazana. Roditelj je obavešten.');
  }
}
