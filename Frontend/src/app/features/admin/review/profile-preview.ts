import { booleanAttribute, Component, computed, inject, input, signal } from '@angular/core';
import { DemoStore } from '../../../demo/demo-store';
import { ProfileChange } from '../../../core/models';
import { ADMIN_CATEGORY, QueueItem, wordDiff } from '../../../core/domain/admin';
import { Icon } from '../../../shared/ui/icon/icon';
import { Photo } from '../../../shared/ui/media/photo';
import { formatDin } from '../../../shared/util/format';
import { dueText } from '../../panel/shared/panel-format';

const BOX =
  'flex flex-col gap-2 rounded-[14px] bg-[#FFFBF0] px-3.5 py-3 shadow-[inset_4px_0_0_var(--color-warning-icon)]';

/** "Kako će izgledati javno": the profile with changed parts marked and the rest dimmed. */
@Component({
  selector: 'app-profile-preview',
  imports: [Icon, Photo],
  template: `
    @let p = item().provider;
    @let isNew = item().kind === 'new';
    @if (isNew) {
      <p class="flex gap-2 rounded-[12px] bg-info-bg px-3.5 py-2.5 text-[15px] text-info-fg">
        <app-icon name="info" [size]="20" class="mt-px" />Novi profil — proverite sve delove pre
        objave.
      </p>
    }

    @if (change('cover'); as c) {
      <div [class]="box">
        <span class="flex flex-wrap items-center gap-2">
          <span [class]="tag"><app-icon name="pencil" [size]="14" />Izmenjeno</span
          ><strong>{{ c.label }}</strong>
        </span>
        <div class="flex flex-wrap items-center gap-3">
          <span class="flex flex-col gap-1 text-[13px] font-bold text-danger-fg">
            <app-photo
              [photo]="p.photos[0]"
              [showLabel]="false"
              class="h-[100px] w-[150px] rounded-[10px] opacity-60 blur-[1px]"
            />Staro{{ c.beforeNote ? ' (' + c.beforeNote + ')' : '' }}
          </span>
          <app-icon name="arrow-right" [size]="20" class="text-text-muted" />
          <span class="flex flex-col gap-1 text-[13px] font-bold text-success-fg">
            <app-photo
              [photo]="c.photos![0]"
              [showLabel]="false"
              class="h-[100px] w-[150px] rounded-[10px]"
            />Novo
          </span>
        </div>
      </div>
    } @else if (showPart(isNew)) {
      <app-photo
        [photo]="p.photos[0]"
        class="h-40 w-full rounded-[14px]"
        [class.opacity-75]="dim()"
      />
    }

    @if (change('name'); as c) {
      <div [class]="box">
        <span class="flex flex-wrap items-center gap-2">
          <span [class]="tag"><app-icon name="pencil" [size]="14" />Izmenjeno</span
          ><strong>{{ c.label }}</strong>
        </span>
        <h2 class="font-heading text-[24px] leading-8 font-extrabold">
          <del class="bg-danger-bg text-danger-fg">{{ c.before }}</del>
          <ins class="ml-1 bg-success-bg text-success-fg">{{ c.after }}</ins>
        </h2>
        <span class="text-text-secondary">{{ subtitle() }}</span>
      </div>
    } @else {
      <div [class.opacity-75]="dim() && !isNew">
        <h2 class="font-heading text-[24px] leading-8 font-extrabold">{{ p.name }}</h2>
        <span class="text-text-secondary">{{ subtitle() }}</span>
      </div>
    }

    @if (change('tagline'); as c) {
      <div [class]="box">
        <span class="flex flex-wrap items-center gap-2">
          <span [class]="tag"><app-icon name="pencil" [size]="14" />Izmenjeno</span
          ><strong>{{ c.label }}</strong>
          @if (lastReturn(); as r) {
            <span class="text-[13px] text-text-muted">vraćeno {{ r.when }}: „{{ r.comment }}“</span>
          }
        </span>
        <p class="leading-6">
          @for (part of diff(); track $index) {
            @switch (part.kind) {
              @case ('del') {
                <del class="bg-danger-bg text-danger-fg">{{ part.text }}</del>
              }
              @case ('ins') {
                <ins class="bg-success-bg text-success-fg">{{ part.text }}</ins>
              }
              @default {
                {{ part.text }}
              }
            }
          }
        </p>
      </div>
    } @else if (showPart(isNew)) {
      <p class="leading-6" [class.opacity-75]="dim() && !isNew">{{ p.tagline }}</p>
    }

    @if (change('photos'); as c) {
      <div [class]="box">
        <span class="flex flex-wrap items-center gap-2">
          <span [class]="tag"><app-icon name="image-plus" [size]="14" />Novo</span
          ><strong>{{ c.label }}</strong>
          <span class="text-[13px] text-text-muted">{{ c.photos?.length }} nove</span>
        </span>
        <div class="flex flex-wrap gap-1.5">
          @for (ph of c.photos; track ph.label) {
            <app-photo
              [photo]="ph"
              class="h-[68px] w-24 rounded-[10px] outline-2 outline-success-fg"
              [iconSize]="20"
              [showLabel]="false"
            />
          }
          @for (ph of p.photos.slice(0, 4); track ph.label) {
            <app-photo
              [photo]="ph"
              class="h-[68px] w-24 rounded-[10px] opacity-75"
              [iconSize]="20"
              [showLabel]="false"
            />
          }
        </div>
      </div>
    } @else if (showPart(isNew)) {
      <div class="flex flex-wrap gap-1.5" [class.opacity-75]="dim() && !isNew">
        @for (ph of p.photos.slice(1, 5); track ph.label) {
          <app-photo
            [photo]="ph"
            class="h-[68px] w-24 rounded-[10px]"
            [iconSize]="20"
            [showLabel]="false"
          />
        }
      </div>
    }

    @if (showPart(isNew)) {
      <div class="grid gap-2.5 tablet:grid-cols-2" [class.opacity-75]="dim() && !isNew">
        @for (pk of p.packages.slice(0, isNew ? 3 : 2); track pk.id) {
          <div class="rounded-[12px] bg-surface-muted p-3">
            <strong>{{ pk.name }}</strong
            ><br /><span class="tabular-nums"
              >{{ din(pk.price) }}{{ pk.weekendPrice ? ' / vikend ' + din(pk.weekendPrice) : '' }}
              {{ pk.pricing === 'perChild' ? 'po detetu' : 'ukupno' }} ·
              {{ pk.durationHours }} h</span
            >
          </div>
        }
      </div>
    }

    @if (isNew) {
      <dl class="grid gap-x-4 gap-y-2 rounded-[12px] border border-border p-3 tablet:grid-cols-2">
        <div>
          <dt class="text-[13px] text-text-muted">Kapacitet</dt>
          <dd>do {{ p.kidsCapacity }} dece · {{ p.adultsCapacity }} odraslih</dd>
        </div>
        <div>
          <dt class="text-[13px] text-text-muted">Uzrast</dt>
          <dd>{{ p.minAge }}–{{ p.maxAge }} godina</dd>
        </div>
        <div>
          <dt class="text-[13px] text-text-muted">Pogodnosti</dt>
          <dd>{{ amenities() || '—' }}</dd>
        </div>
        <div>
          <dt class="text-[13px] text-text-muted">Virtuelna tura</dt>
          <dd class="truncate">
            @if (p.tourUrl) {
              <a [href]="p.tourUrl" target="_blank" rel="noopener" class="font-semibold">{{
                p.tourUrl
              }}</a>
            } @else {
              —
            }
          </dd>
        </div>
        <div>
          <dt class="text-[13px] text-text-muted">Kapara</dt>
          <dd>
            {{ p.deposit.amount ? din(p.deposit.amount) : 'bez kapare' }} · otkazivanje
            {{ p.deposit.freeCancelDays }} dana ranije
          </dd>
        </div>
      </dl>
    }

    @if (compact() && !isNew && !showAll()) {
      <div class="flex flex-col gap-1 rounded-[12px] bg-surface-muted px-3.5 py-3">
        <span class="text-[13px] text-text-muted">Ostalo bez izmena</span>
        <span>{{ unchanged() }}</span>
        <button
          type="button"
          class="mt-1 h-10 self-start rounded-[10px] font-bold text-primary-700"
          (click)="showAll.set(true)"
        >
          Prikaži ceo profil
        </button>
      </div>
    } @else if (dim() && !isNew) {
      <span class="text-[13px] text-text-muted">Neizmenjeni delovi su prigušeni.</span>
    }
  `,
  host: { class: 'flex flex-col gap-3.5' },
})
export class ProfilePreview {
  readonly item = input.required<QueueItem>();
  /** Dim the parts that didn't change. */
  readonly dim = input(true);
  /** Phone: hide unchanged parts behind "Prikaži ceo profil". */
  readonly compact = input(false, { transform: booleanAttribute });

  private readonly store = inject(DemoStore);

  protected readonly box = BOX;
  protected readonly tag =
    'inline-flex h-[26px] items-center gap-1 rounded-full border-[1.5px] border-warning-border bg-warning-bg px-2.5 text-[13px] font-bold whitespace-nowrap text-warning-fg';
  protected readonly showAll = signal(false);
  protected readonly din = formatDin;

  protected change(field: ProfileChange['field']): ProfileChange | undefined {
    return this.item().provider.changes?.find((c) => c.field === field);
  }

  protected showPart(isNew: boolean): boolean {
    return isNew || !this.compact() || this.showAll();
  }

  protected readonly subtitle = computed(() => {
    const p = this.item().provider;
    const district = this.store
      .cities()
      .find((c) => c.id === p.cityId)
      ?.districts.find((d) => d.id === p.districtId)?.name;
    return [ADMIN_CATEGORY[p.category].one, district ?? p.area, p.address]
      .filter(Boolean)
      .join(' · ');
  });

  protected readonly diff = computed(() => {
    const c = this.change('tagline');
    return c ? wordDiff(c.before ?? '', c.after ?? '') : [];
  });

  /** The admin's last comment, when this is the owner's second try. */
  protected readonly lastReturn = computed(() => {
    const p = this.item().provider;
    if (!p.resubmitted) return undefined;
    const r = p.admin?.history.find((v) => v.outcome === 'returned' && v.comment);
    return r ? { when: dueText(r.at), comment: r.comment! } : undefined;
  });

  protected readonly amenities = computed(() =>
    this.store
      .amenities()
      .filter((a) => this.item().provider.amenityIds.includes(a.id))
      .map((a) => a.label)
      .join(', '),
  );

  protected readonly unchanged = computed(() => {
    const touched = new Set(this.item().provider.changes?.map((c) => c.section));
    const parts = ['Kapacitet', 'Paketi', 'Pravila', 'Kapara'] as const;
    const left = [
      ...(touched.has('Slike') ? [] : ['slike']),
      ...parts.filter((s) => !touched.has(s)).map((s) => s.toLowerCase()),
    ];
    const text = left.join(', ');
    return text[0].toUpperCase() + text.slice(1);
  });
}
