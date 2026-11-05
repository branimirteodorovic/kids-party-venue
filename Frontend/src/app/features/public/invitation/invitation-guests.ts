import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { InvitationsApi, rsvpCounts } from '../../../core/api/invitations-api';
import { ChangeApi } from '../../../core/api/change-api';
import { changeRow } from '../../../core/domain/guest-change';
import { RsvpAnswer } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ToastService } from '../../../shared/ui/feedback/toast';
import {
  formatAgo,
  formatDayLong,
  formatOn,
  formatShort,
  todayIso,
} from '../../../shared/util/dates';
import { formatDin, pluralSr } from '../../../shared/util/format';

type Filter = 'all' | RsvpAnswer;

const ANSWER_VIEW: Record<RsvpAnswer, { label: string; tone: BadgeTone }> = {
  yes: { label: 'Dolazi', tone: 'success' },
  maybe: { label: 'Možda', tone: 'warning' },
  no: { label: 'Ne dolazi', tone: 'muted' },
};
const FAMILIES = { one: 'porodica', few: 'porodice', other: 'porodica' };

/** /pozivnica/:id/gosti — who's coming, and a nudge to update the order when fewer are. */
@Component({
  selector: 'app-invitation-guests',
  imports: [RouterLink, Icon, Badge, EmptyState],
  template: `
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pt-3 pb-16 desktop:pt-6">
      @if (!invitation() || !party()) {
        <app-empty-state class="mt-8" icon="link" heading="Pozivnica nije pronađena">
          <a routerLink="/moje-proslave" class="font-bold">Moje proslave</a>
        </app-empty-state>
      } @else {
        @let inv = invitation()!;
        @let p = party()!;
        @let c = counts();
        <div class="flex items-center gap-1">
          <a
            [routerLink]="backLink()"
            aria-label="Nazad na proslavu"
            class="-ml-3 flex size-12 items-center justify-center rounded-full text-text hover:bg-surface-muted hover:text-text"
            ><app-icon name="chevron-left" [size]="22"
          /></a>
          <h1 class="flex-1 text-[22px] leading-7 desktop:text-[28px] desktop:leading-9">Gosti</h1>
          <a
            [routerLink]="['/pozivnica', 'nova']"
            [queryParams]="{ upit: p.inquiry.token }"
            class="inline-flex h-10 items-center gap-1 rounded-[10px] px-2 font-bold text-primary-700 no-underline hover:bg-primary-50"
            ><app-icon name="pencil" [size]="16" />Pozivnica</a
          >
        </div>
        <span class="-mt-2 text-text-secondary"
          >{{ inv.childName }} puni {{ inv.age }} · {{ long(p.inquiry.date) }} · odgovor do
          {{ short(inv.rsvpBy) }}</span
        >

        <ul class="grid grid-cols-2 gap-2" aria-label="Odgovori">
          <li class="flex flex-col rounded-[14px] bg-success-bg px-3.5 py-3">
            <span class="text-sm font-bold text-success-fg">Dolaze</span>
            <strong class="font-heading text-[22px] leading-7"
              >{{ c.kids }} dece · {{ c.adults }} odraslih</strong
            >
            <span class="text-sm text-ink-soft">{{ fam(c.yesFamilies) }}</span>
          </li>
          <li class="flex flex-col rounded-[14px] bg-warning-bg px-3.5 py-3">
            <span class="text-sm font-bold text-warning-fg">Možda</span>
            <strong class="font-heading text-[22px] leading-7">{{ fam(c.maybeFamilies) }}</strong>
            <span class="text-sm text-ink-soft">do {{ c.maybeKids }} dece</span>
          </li>
          <li class="flex flex-col rounded-[14px] bg-surface-muted px-3.5 py-3">
            <span class="text-sm font-bold text-text-secondary">Ne dolaze</span>
            <strong class="font-heading text-[22px] leading-7">{{ fam(c.noFamilies) }}</strong>
          </li>
          <li class="flex flex-col rounded-[14px] bg-surface-muted px-3.5 py-3">
            <span class="text-sm font-bold text-text-secondary">Nisu odgovorili</span>
            <strong class="font-heading text-[22px] leading-7">{{
              c.waiting !== undefined ? c.waiting + ' od ' + inv.families : '—'
            }}</strong>
            <span class="text-sm text-ink-soft">{{
              c.waiting !== undefined ? 'pozvanih porodica' : 'broj pozvanih nije upisan'
            }}</span>
          </li>
        </ul>

        @if (suggestion(); as s) {
          <section
            class="flex flex-col gap-2 rounded-lg border-[1.5px] border-primary-200 bg-primary-50 p-4"
          >
            <strong class="text-lg"
              >Potvrđeno je {{ c.kids }} dece umesto {{ p.inquiry.kids }}. Ažuriraj porudžbine za
              ketering i tortu?</strong
            >
            <p class="text-ink-soft">
              @if (c.adults !== p.inquiry.adults) {
                I odraslih je {{ c.adults }} umesto {{ p.inquiry.adults }}.
              }
              @if (s.delta < 0) {
                Ako ažurirate sada, ukupno je oko {{ din(-s.delta) }} jeftinije.
              }
              @if (s.deadline) {
                Rok za izmenu keteringa: {{ s.deadline }}
              }
            </p>
            @if (c.maybeFamilies) {
              <span class="text-sm text-text-secondary"
                >{{ fam(c.maybeFamilies) }}
                {{ c.maybeFamilies === 1 ? 'je odgovorila' : 'su odgovorile' }} „Možda“ — možete
                sačekati do {{ short(inv.rsvpBy) }}</span
              >
            }
            <div class="flex flex-col gap-2 tablet:flex-row">
              <a
                [routerLink]="['/pracenje', p.inquiry.token, 'izmena']"
                [queryParams]="{ deca: c.kids, odrasli: c.adults }"
                class="flex h-12 items-center justify-center rounded-[12px] bg-primary-600 px-4 font-bold text-white no-underline hover:bg-primary-700 hover:text-white"
                >Ažuriraj broj gostiju</a
              >
              <button
                type="button"
                class="h-12 rounded-[12px] border-[1.5px] border-primary-200 bg-surface px-4 font-bold text-primary-800 hover:bg-primary-50"
                (click)="remind()"
              >
                Podseti me {{ remindDay() }}
              </button>
            </div>
          </section>
        }

        <div
          role="tablist"
          aria-label="Filter"
          class="flex [scrollbar-width:none] gap-2 overflow-x-auto"
        >
          @for (f of filters(); track f.id) {
            <button
              type="button"
              role="tab"
              class="h-10 shrink-0 rounded-full px-4 font-semibold"
              [class]="
                filter() === f.id
                  ? 'border-2 border-primary-600 bg-primary-50 text-primary-800'
                  : 'border-[1.5px] border-border-input'
              "
              [attr.aria-selected]="filter() === f.id"
              (click)="setFilter(f.id)"
            >
              {{ f.label }} ({{ f.count }})
            </button>
          }
        </div>

        <ul class="flex flex-col">
          @for (r of visible(); track r.id) {
            <li class="flex flex-col gap-1 border-t border-border py-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="leading-5"
                  ><strong>{{ r.name }}</strong
                  ><br /><span class="text-sm text-text-secondary">{{
                    people(r.kids, r.adults, r.answer)
                  }}</span></span
                >
                <span class="flex items-center gap-2"
                  ><span class="text-sm text-text-muted">{{ ago(r.at) }}</span
                  ><app-badge [tone]="view[r.answer].tone" size="sm">{{
                    view[r.answer].label
                  }}</app-badge></span
                >
              </div>
              @if (r.note) {
                <span class="text-[15px] text-ink-soft">„{{ r.note }}“</span>
              }
            </li>
          }
        </ul>
        @if (list().length > visible().length) {
          <button
            type="button"
            class="flex h-12 items-center justify-center rounded-[12px] border-2 border-primary-200 font-bold text-primary-800 hover:bg-primary-50"
            (click)="all.set(true)"
          >
            Prikaži još {{ list().length - visible().length }} odgovora
          </button>
        }

        @if (c.waiting) {
          <section class="flex flex-col gap-2 rounded-lg bg-surface-muted p-4">
            <strong>{{ fam(c.waiting) }} još nije odgovorilo</strong>
            <span class="text-ink-soft">Ne znamo ko su — pošaljite podsetnik u istu grupu.</span>
            <div class="flex gap-2">
              <button
                type="button"
                class="h-11 rounded-[12px] bg-primary-600 px-4 font-bold text-white hover:bg-primary-700"
                (click)="copyReminder()"
              >
                Podsetnik
              </button>
              <button
                type="button"
                class="h-11 rounded-[12px] border-[1.5px] border-primary-200 bg-surface px-4 font-bold text-primary-800 hover:bg-primary-50"
                (click)="copyLink()"
              >
                Kopiraj link
              </button>
            </div>
          </section>
        }
      }
    </div>
  `,
})
export class InvitationGuests {
  readonly id = input.required<string>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(InvitationsApi);
  private readonly change = inject(ChangeApi);
  private readonly toast = inject(ToastService);

  protected readonly view = ANSWER_VIEW;
  protected readonly filter = signal<Filter>('all');
  protected readonly all = signal(false);

  protected readonly invitation = computed(() => this.api.byId(this.id()));
  protected readonly party = computed(() => {
    const inv = this.invitation();
    return inv ? this.api.party(inv) : undefined;
  });
  protected readonly counts = computed(() => rsvpCounts(this.invitation()!));
  protected readonly backLink = computed(() => {
    const q = this.party()?.inquiry;
    const plan = this.store.plans().find((p) => p.id === q?.planId);
    return plan ? ['/plan', plan.token] : ['/pracenje', q?.token ?? ''];
  });

  protected readonly filters = computed(() => {
    const r = this.invitation()?.rsvps ?? [];
    const n = (a: RsvpAnswer) => r.filter((x) => x.answer === a).length;
    return [
      { id: 'all' as Filter, label: 'Svi', count: r.length },
      { id: 'yes' as Filter, label: 'Dolaze', count: n('yes') },
      { id: 'maybe' as Filter, label: 'Možda', count: n('maybe') },
      { id: 'no' as Filter, label: 'Ne', count: n('no') },
    ];
  });
  protected readonly list = computed(() => {
    const f = this.filter();
    return (this.invitation()?.rsvps ?? [])
      .filter((r) => f === 'all' || r.answer === f)
      .sort((a, b) => b.at.localeCompare(a.at));
  });
  protected readonly visible = computed(() => (this.all() ? this.list() : this.list().slice(0, 6)));

  /** Fewer confirmed guests than booked: what the order would cost with the real numbers. */
  protected readonly suggestion = computed(() => {
    const p = this.party();
    const c = this.counts();
    if (!p || c.kids >= p.inquiry.kids || p.inquiry.date < todayIso()) return undefined;
    const today = todayIso();
    const rows = this.change.bookingsFor(p.inquiry).map((b) => {
      const provider = this.store.providers().find((x) => x.id === b.providerId)!;
      return changeRow(b, provider, c.kids, c.adults, today);
    });
    const delta = rows.reduce(
      (s, r) => s + (r.mode === 'request' ? r.totalTo - r.totalFrom : 0),
      0,
    );
    const catering = rows.find((r) => r.provider.category === 'catering');
    return {
      delta,
      deadline:
        catering && catering.deadline >= today
          ? catering.deadline === today
            ? 'danas'
            : `${formatShort(catering.deadline)}`
          : undefined,
    };
  });
  protected readonly remindDay = computed(() => {
    const inv = this.invitation();
    return inv ? formatOn(inv.rsvpBy) : '';
  });

  protected long = formatDayLong;
  protected short = formatShort;
  protected ago = formatAgo;
  protected din = formatDin;

  protected fam(n: number): string {
    return pluralSr(n, FAMILIES);
  }

  protected people(kids: number, adults: number, answer: RsvpAnswer): string {
    if (answer === 'no') return '—';
    return `${kids} ${kids === 1 ? 'dete' : 'dece'} · ${adults} ${adults === 1 ? 'odrasla' : 'odraslih'}`;
  }

  protected setFilter(f: Filter) {
    this.filter.set(f);
    this.all.set(false);
  }

  protected remind() {
    this.toast.show(`Podsetićemo vas ${this.remindDay()} SMS-om.`);
  }

  protected copyLink() {
    const inv = this.invitation();
    if (!inv) return;
    navigator.clipboard?.writeText(`${location.origin}/p/${inv.code}`).catch(() => undefined);
    this.toast.show('Link je kopiran — nalepite ga u grupu.');
  }

  protected copyReminder() {
    const inv = this.invitation();
    if (!inv) return;
    const text = `Podsetnik: ${inv.childName} puni ${inv.age}! Javite do ${formatShort(inv.rsvpBy)} da li dolazite: ${location.origin}/p/${inv.code}`;
    navigator.clipboard?.writeText(text).catch(() => undefined);
    this.toast.show('Podsetnik je kopiran — nalepite ga u grupu.');
  }
}
