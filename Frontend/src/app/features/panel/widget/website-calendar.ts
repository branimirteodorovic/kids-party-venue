import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../../core/session';
import { SubscriptionApi } from '../../../core/api/subscription-api';
import { AvailabilityWidget, WidgetMode } from '../../widget/availability-widget';
import { Icon } from '../../../shared/ui/icon/icon';
import { Badge } from '../../../shared/ui/badge/badge';
import { Chip } from '../../../shared/ui/chip/chip';
import { Banner } from '../../../shared/ui/feedback/banner';
import { ToastService } from '../../../shared/ui/feedback/toast';

/** /panel/kalendar-za-sajt — the embed code and link for the owner's website or Instagram. */
@Component({
  selector: 'app-website-calendar',
  imports: [RouterLink, AvailabilityWidget, Icon, Badge, Chip, Banner],
  template: `
    @let p = provider();
    <div
      class="mx-auto flex w-full max-w-[1120px] flex-col gap-5 px-4 pt-5 pb-32 tablet:px-6 desktop:pt-8 desktop:pb-12"
    >
      <a
        routerLink="/panel/vise"
        class="inline-flex items-center gap-1 self-start font-semibold desktop:hidden"
        ><app-icon name="chevron-left" [size]="18" />Više</a
      >
      <div class="flex flex-col gap-1">
        <h1 class="flex items-center gap-2 text-[28px] leading-9">
          Kalendar za vaš sajt <app-badge tone="primary">Pro</app-badge>
        </h1>
        <p class="text-text-secondary">
          Roditelji vide vaše slobodne termine i šalju upit — i sa vašeg sajta ili Instagrama.
        </p>
      </div>
      @if (!isPro()) {
        <app-banner tone="warning" icon="lock" heading="Deo Pro plana">
          Na besplatnom planu kalendar se ne prikazuje na vašem sajtu.
          <a routerLink="/panel/pretplata" class="font-bold">Pogledajte Pro</a>
        </app-banner>
      }
      <div class="grid gap-6 desktop:grid-cols-[minmax(0,420px)_minmax(0,1fr)] desktop:items-start">
        <div class="flex flex-col gap-5">
          <div
            role="tablist"
            class="grid grid-cols-2 rounded-[14px] bg-surface-sunken p-1 desktop:hidden"
          >
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="tab() === 'code'"
              class="flex h-11 items-center justify-center gap-1.5 rounded-[10px]"
              [class]="
                tab() === 'code'
                  ? 'bg-surface font-bold shadow-sm'
                  : 'font-semibold text-text-secondary'
              "
              (click)="tab.set('code')"
            >
              <app-icon name="code" [size]="18" />Kod za sajt
            </button>
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="tab() === 'link'"
              class="flex h-11 items-center justify-center gap-1.5 rounded-[10px]"
              [class]="
                tab() === 'link'
                  ? 'bg-surface font-bold shadow-sm'
                  : 'font-semibold text-text-secondary'
              "
              (click)="tab.set('link')"
            >
              <app-icon name="link" [size]="18" />Link
            </button>
          </div>
          <div class="flex flex-col gap-1.5">
            <span class="font-bold">Šta da prikaže?</span>
            <div class="flex flex-wrap gap-2">
              <button appChip [selected]="mode() === 'month'" (click)="mode.set('month')">
                Mesec
              </button>
              <button appChip [selected]="mode() === 'week'" (click)="mode.set('week')">
                Nedelja
              </button>
            </div>
          </div>
          <section class="flex flex-col gap-2 desktop:hidden">
            <h2 class="text-[17px]">Ovako izgleda</h2>
            <div class="flex justify-center rounded-lg bg-[#EDE7E0] p-3">
              <app-availability-widget
                [provider]="p"
                [(mode)]="mode"
                class="w-full max-w-[340px]"
              />
            </div>
          </section>
          <section
            class="flex-col gap-2"
            [class]="tab() === 'code' ? 'flex' : 'hidden desktop:flex'"
          >
            <h2 class="text-[17px]">Nalepi ovaj kod na svoj sajt</h2>
            <code
              class="block rounded-[12px] border border-border bg-surface-muted px-3.5 py-3 font-mono text-[13px] leading-5 break-all text-ink-soft"
              >{{ code() }}</code
            >
            <button
              type="button"
              class="inline-flex h-12 items-center justify-center gap-1.5 self-start rounded-[12px] px-4 font-bold text-white"
              [class]="
                copied() === 'code' ? 'bg-success-fg' : 'bg-primary-600 hover:bg-primary-700'
              "
              (click)="copy('code')"
            >
              <app-icon [name]="copied() === 'code' ? 'check' : 'copy'" [size]="18" />{{
                copied() === 'code' ? 'Kopirano' : 'Kopiraj kod'
              }}
            </button>
            <span class="text-sm text-text-secondary"
              >Ako vam sajt pravi neko drugi, pošaljite mu ovaj kod.</span
            >
          </section>
          <section
            class="flex-col gap-2 rounded-lg border border-border bg-surface p-3.5"
            [class]="tab() === 'link' ? 'flex' : 'hidden desktop:flex'"
          >
            <h2 class="text-[17px]">Nemate sajt? Stavite link na Instagram</h2>
            <code
              class="block rounded-[12px] border border-border bg-surface-muted px-3.5 py-3 font-mono text-[13px] leading-5 break-all text-ink-soft"
              >{{ link() }}</code
            >
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="inline-flex h-12 items-center justify-center gap-1.5 rounded-[12px] px-4 font-bold text-white"
                [class]="
                  copied() === 'link' ? 'bg-success-fg' : 'bg-primary-600 hover:bg-primary-700'
                "
                (click)="copy('link')"
              >
                <app-icon [name]="copied() === 'link' ? 'check' : 'copy'" [size]="18" />{{
                  copied() === 'link' ? 'Kopirano' : 'Kopiraj link'
                }}
              </button>
              <a
                [routerLink]="['/k', p.slug]"
                [queryParams]="mode() === 'week' ? { prikaz: 'nedelja' } : {}"
                target="_blank"
                class="inline-flex h-12 items-center gap-1.5 rounded-[12px] border-2 border-primary-200 px-4 font-bold text-primary-700 no-underline"
                >Otvori <app-icon name="external-link" [size]="16"
              /></a>
            </div>
            <span class="text-sm text-text-secondary">Nalepite ga u opis profila ili u priču.</span>
          </section>
          <span class="flex gap-2 text-caption text-text-secondary"
            ><app-icon name="refresh-cw" [size]="18" class="mt-0.5 shrink-0" />Kalendar se sam
            osvežava — kad zauzmete termin ovde, nestaje i sa vašeg sajta.</span
          >
        </div>
        <section class="hidden flex-col gap-3 desktop:flex">
          <div class="flex items-center justify-between">
            <h2 class="text-[17px]">Uživo pregled</h2>
            <div class="flex gap-2">
              <button
                appChip
                size="sm"
                [selected]="device() === 'phone'"
                (click)="device.set('phone')"
              >
                Telefon
              </button>
              <button
                appChip
                size="sm"
                [selected]="device() === 'desktop'"
                (click)="device.set('desktop')"
              >
                Računar
              </button>
            </div>
          </div>
          <div class="flex justify-center rounded-lg bg-[#EDE7E0] p-6">
            <app-availability-widget
              [provider]="p"
              [(mode)]="mode"
              class="w-full"
              [class]="device() === 'phone' ? 'max-w-[340px]' : 'max-w-[780px]'"
            />
          </div>
        </section>
      </div>
    </div>
  `,
})
export class WebsiteCalendar {
  private readonly session = inject(SessionService);
  private readonly subscription = inject(SubscriptionApi);
  private readonly toast = inject(ToastService);

  protected readonly provider = this.session.activeProvider;
  protected readonly isPro = computed(() => this.subscription.current().plan !== 'free');
  protected readonly tab = signal<'code' | 'link'>('code');
  protected readonly mode = signal<WidgetMode>('month');
  protected readonly device = signal<'phone' | 'desktop'>('desktop');
  protected readonly copied = signal<'code' | 'link' | undefined>(undefined);

  protected readonly link = computed(
    () =>
      `https://slavljenik.rs/k/${this.provider().slug}${this.mode() === 'week' ? '?prikaz=nedelja' : ''}`,
  );
  protected readonly code = computed(
    () =>
      `<iframe src="${this.link()}" width="100%" height="620" style="border:0" title="Slobodni termini — ${this.provider().name}"></iframe>`,
  );

  protected copy(what: 'code' | 'link') {
    navigator.clipboard
      ?.writeText(what === 'code' ? this.code() : this.link())
      .catch(() => undefined);
    this.copied.set(what);
    this.toast.show(
      what === 'code' ? 'Kod je kopiran — nalepite ga na svoj sajt.' : 'Link je kopiran.',
    );
    setTimeout(() => this.copied.set(undefined), 2500);
  }
}
