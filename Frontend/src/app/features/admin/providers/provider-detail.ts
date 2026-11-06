import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { AdminApi } from '../../../core/api/admin-api';
import { InviteChannel, InviteEvent, ProfileVersion } from '../../../core/models';
import {
  activityText,
  ADMIN_CATEGORY,
  CLAIM_META,
  inactiveDays,
  inQueue,
  planText,
  subscriptionOf,
} from '../../../core/domain/admin';
import { PLAN_LABEL } from '../../../core/api/subscription-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { Banner } from '../../../shared/ui/feedback/banner';
import { ConfirmDialog } from '../../../shared/ui/feedback/sheet';
import { Progress } from '../../../shared/ui/feedback/progress';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ToastService } from '../../../shared/ui/feedback/toast';
import {
  addDays,
  dateOf,
  daysBetween,
  formatClock,
  formatDayMonth,
  formatShort,
  todayIso,
} from '../../../shared/util/dates';
import { formatDin } from '../../../shared/util/format';
import {
  ADMIN_PAGE,
  BTN_PRIMARY,
  BTN_QUIET,
  BTN_SECONDARY,
  CARD,
  ChoiceChip,
  INPUT,
  ProviderStatusBadge,
  TD,
  TH,
} from '../shared/admin-ui';

export type DetailTab = 'profil' | 'pozivnice' | 'pretplata' | 'istorija' | 'akcije';

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'profil', label: 'Profil' },
  { id: 'pozivnice', label: 'Pozivnice' },
  { id: 'pretplata', label: 'Pretplata' },
  { id: 'istorija', label: 'Istorija izmena' },
  { id: 'akcije', label: 'Akcije' },
];

const CHANNELS: { id: InviteChannel; label: string; icon: string; by: string }[] = [
  { id: 'viber', label: 'Viber', icon: 'message-circle', by: 'Viberom' },
  { id: 'sms', label: 'SMS', icon: 'smartphone', by: 'SMS-om' },
  { id: 'email', label: 'Email', icon: 'mail', by: 'e-poštom' },
];

const HIDE_REASONS = ['Neaktivan duže od 60 dana', 'Netačni podaci', 'Na zahtev vlasnika'];

/** "danas, 10:12" or "15.10. u 9:05" */
export function stamp(at: string, today = todayIso()): string {
  const d = dateOf(at);
  return d === today ? `danas, ${formatClock(at)}` : `${formatDayMonth(d)} u ${formatClock(at)}`;
}

/** /admin/ponudjaci/:id(/:tab) — one profile: invitations, subscription, history, actions. */
@Component({
  selector: 'app-provider-detail',
  imports: [
    RouterLink,
    Icon,
    Badge,
    Banner,
    ConfirmDialog,
    Progress,
    EmptyState,
    ChoiceChip,
    ProviderStatusBadge,
  ],
  templateUrl: './provider-detail.html',
})
export class ProviderDetail {
  readonly id = input.required<string>();
  readonly tab = input<DetailTab>();

  private readonly store = inject(DemoStore);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly page = ADMIN_PAGE;
  protected readonly card = CARD;
  protected readonly th = TH;
  protected readonly td = TD;
  protected readonly input = INPUT;
  protected readonly btnPrimary = BTN_PRIMARY;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly btnQuiet = BTN_QUIET;
  protected readonly tabs = TABS;
  protected readonly channels = CHANNELS;
  protected readonly hideReasons = HIDE_REASONS;
  protected readonly din = formatDin;
  protected readonly stamp = stamp;
  protected readonly short = formatShort;

  protected readonly current = computed<DetailTab>(() => this.tab() ?? 'profil');
  protected readonly p = computed(() => this.store.providers().find((x) => x.id === this.id()));
  protected readonly claim = computed(() => CLAIM_META[this.p()?.admin?.claim ?? 'none']);
  protected readonly owner = computed(() => this.p()?.admin?.ownerName);

  protected readonly subtitle = computed(() => {
    const p = this.p();
    if (!p) return '';
    const city = this.store.cities().find((c) => c.id === p.cityId);
    const district = city?.districts.find((d) => d.id === p.districtId)?.name ?? city?.name;
    const parts = [ADMIN_CATEGORY[p.category].one, district];
    const days = inactiveDays(p);
    if (days > 30) parts.push(`neaktivan ${days} dana`);
    else if (p.admin?.createdByAdmin && p.admin.claim !== 'claimed') {
      parts.push(`profil napravio admin ${formatDayMonth(p.admin.createdByAdmin)}`);
    } else if (this.owner()) parts.push(`vlasnik ${this.owner()}`);
    return parts.filter(Boolean).join(' · ');
  });
  protected readonly claimText = computed(() => {
    const a = this.p()?.admin;
    if (a?.claim === 'opened') return 'Pozvan · otvorio, nije preuzeo';
    return this.claim().label;
  });
  protected readonly waiting = computed(() => {
    const p = this.p();
    return p ? inQueue(p) : false;
  });
  protected readonly cityName = computed(
    () => this.store.cities().find((c) => c.id === this.p()?.cityId)?.name ?? '',
  );
  protected readonly activity = computed(() => activityText(this.p()?.admin?.lastActiveAt));

  // ── Invitations ──────────────────────────────────────────────────────────

  protected readonly via = signal<InviteChannel>('viber');
  protected readonly to = linkedSignal(() => {
    const a = this.p()?.admin;
    return this.via() === 'email' ? (a?.ownerEmail ?? '') : (a?.ownerPhone ?? '');
  });
  protected readonly message = linkedSignal(() => {
    const p = this.p();
    const hello = this.owner() ? `Zdravo ${this.owner()}` : 'Zdravo';
    return `${hello}, napravili smo profil za ${p?.name} na Slavljenik.rs. Pogledajte ga i preuzmite besplatno — link važi 7 dana: [LINK]`;
  });
  protected readonly inviteError = signal<string | undefined>(undefined);
  protected readonly invites = computed(() => this.p()?.admin?.invites ?? []);
  protected readonly expiredAfterOpen = computed(() => {
    const list = this.invites();
    const expired = list[0]?.kind === 'expired' ? list[0] : undefined;
    const opened = list.find((e) => e.kind === 'opened');
    if (!expired || !opened) return undefined;
    const ago = daysBetween(dateOf(expired.at), todayIso());
    return {
      when: ago === 1 ? 'juče' : ago === 0 ? 'danas' : `pre ${ago} dana`,
      opened: formatDayMonth(dateOf(opened.at)),
    };
  });

  protected inviteTitle(e: InviteEvent): string {
    switch (e.kind) {
      case 'expired':
        return 'Link je istekao';
      case 'opened':
        return 'Link otvoren, lozinka nije postavljena';
      case 'claimed':
        return 'Profil preuzet, lozinka postavljena';
      default: {
        const by = CHANNELS.find((c) => c.id === e.via)?.by ?? '';
        return `Poslato ${by}${e.unopened ? ' — nije otvoreno' : ''}`;
      }
    }
  }

  protected inviteNote(e: InviteEvent): string {
    const when = `${this.short(dateOf(e.at))} u ${formatClock(e.at)}`;
    if (e.kind === 'expired') return `${when} · važi 7 dana`;
    if (e.kind === 'sent' && e.to) return `${when} · ${e.to}`;
    return when;
  }

  protected sendInvite() {
    const to = this.to().trim();
    if (this.via() === 'email' ? !/^\S+@\S+\.\S+$/.test(to) : to.replace(/\D/g, '').length < 9) {
      this.inviteError.set(
        this.via() === 'email' ? 'Upišite e-poštu vlasnika.' : 'Upišite broj telefona vlasnika.',
      );
      return;
    }
    this.inviteError.set(undefined);
    this.api.sendInvite(this.id(), this.via(), to);
    const by = CHANNELS.find((c) => c.id === this.via())!.by;
    this.toast.show(`Pozivnica je poslata ${by}. Link važi 7 dana.`);
  }

  // ── Subscription ─────────────────────────────────────────────────────────

  protected readonly sub = computed(() => {
    const p = this.p();
    return p ? subscriptionOf(p, this.store.subscriptions(), this.store.owners()) : undefined;
  });
  protected readonly subState = computed(() => planText(this.sub()));
  protected readonly planLabel = computed(() => PLAN_LABEL[this.sub()?.plan ?? 'free']);
  protected readonly sharedWith = computed(() => {
    const owner = this.store.owners().find((o) => o.providerIds.includes(this.id()));
    if (!owner || owner.providerIds.length < 2) return '';
    return this.store
      .providers()
      .filter((p) => owner.providerIds.includes(p.id) && p.id !== this.id())
      .map((p) => p.name)
      .join(', ');
  });

  // ── History ──────────────────────────────────────────────────────────────

  protected readonly history = computed(() => this.p()?.admin?.history ?? []);
  protected readonly versionId = linkedSignal(
    () => (this.history().find((v) => v.rows?.length) ?? this.history()[0])?.id,
  );
  protected readonly version = computed(() =>
    this.history().find((v) => v.id === this.versionId()),
  );

  protected outcomeText(v: ProfileVersion): string {
    return v.outcome === 'waiting'
      ? 'čeka proveru'
      : v.outcome === 'returned'
        ? 'vraćeno'
        : 'objavljeno';
  }

  protected versionTitle(v: ProfileVersion): string {
    const n = v.rows?.length ?? 0;
    const section = v.summary.split(':')[0];
    const what = n
      ? ` · ${n} ${n === 1 ? 'izmena' : n < 5 ? 'izmene' : 'izmena'} u: ${section}`
      : '';
    return `${stamp(v.at)} · ${v.by}${what}`;
  }

  protected restore() {
    const v = this.version();
    if (!v) return;
    this.api.restoreVersion(this.id(), v.id);
    this.versionId.set(this.history()[0]?.id);
    this.toast.show(
      `Vraćena je verzija od ${formatDayMonth(dateOf(v.at))}. ${this.owner() ?? 'Vlasnik'} dobija obaveštenje.`,
    );
  }

  // ── Actions ──────────────────────────────────────────────────────────────

  protected readonly hideReason = linkedSignal(() =>
    inactiveDays(this.p()!) > 60 ? HIDE_REASONS[0] : HIDE_REASONS[1],
  );
  protected readonly blockReason = signal('');
  protected readonly blockError = signal<string | undefined>(undefined);
  protected readonly confirmBlock = signal(false);
  protected readonly openInquiries = computed(
    () =>
      this.store
        .inquiries()
        .filter((q) => q.providerId === this.id() && ['New', 'Seen'].includes(q.status)).length,
  );

  protected hide() {
    const name = this.p()!.name;
    this.api.hide(this.id(), this.hideReason());
    this.toast.show(`Profil ${name} je sakriven.`, { undo: () => this.api.unhide(this.id()) });
  }

  protected unhide() {
    this.api.unhide(this.id());
    this.toast.show(`Profil ${this.p()!.name} se ponovo vidi u pretrazi.`);
  }

  protected askBlock() {
    if (!this.blockReason().trim()) {
      this.blockError.set('Upišite razlog — ostaje u internoj belešci.');
      return;
    }
    this.blockError.set(undefined);
    this.confirmBlock.set(true);
  }

  protected block() {
    this.api.block(this.id(), this.blockReason().trim());
    this.blockReason.set('');
    this.toast.show(`Nalog za ${this.p()!.name} je blokiran.`, { tone: 'warning' });
  }

  protected unblock() {
    this.api.unblock(this.id());
    this.toast.show('Nalog je odblokiran.');
  }

  protected readonly today = todayIso();
  protected readonly expires = (at: string) => formatDayMonth(addDays(dateOf(at), 7));
}
