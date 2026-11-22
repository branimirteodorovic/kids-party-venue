import { Component, computed, inject, input, signal } from '@angular/core';
import { Inquiry, PHOTO_KEEP_DAYS, PartyPhoto } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { Sheet } from '../../../shared/ui/feedback/sheet';
import { Button } from '../../../shared/ui/button/button';
import { ToastService } from '../../../shared/ui/feedback/toast';
import { pluralSr } from '../../../shared/util/format';
import { addDays, dateOf, daysBetween, formatDayLong, todayIso } from '../../../shared/util/dates';
import { saveBlob, zipFiles } from '../../../shared/util/zip';

const ASCII: Record<string, string> = { č: 'c', ć: 'c', š: 's', ž: 'z', đ: 'dj' };

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[čćšžđ]/g, (c) => ASCII[c])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** The photos the venue shared after the party, on the parent's tracking page. */
@Component({
  selector: 'app-party-photos',
  imports: [Icon, Sheet, Button],
  template: `
    @let list = photos();
    <section id="slike" aria-labelledby="tr-photos" class="flex flex-col gap-3">
      <div class="flex flex-col gap-0.5">
        <h2 id="tr-photos" class="text-xl">Slike sa proslave</h2>
        <span class="text-caption text-text-muted"
          >{{ providerName() }} · {{ count() }} · podeljeno {{ sharedOn() }}</span
        >
      </div>

      @if (daysLeft() > 0) {
        <div
          class="flex items-start gap-3 rounded-lg border px-4 py-3"
          [class]="
            daysLeft() <= 2
              ? 'border-warning-border bg-warning-bg text-warning-fg'
              : 'border-info-border bg-info-bg text-info-fg'
          "
          role="status"
        >
          <app-icon name="hourglass" [size]="20" class="mt-0.5 shrink-0" />
          <div class="flex min-w-0 flex-col">
            <strong>Slike su dostupne još {{ daysLeftText() }}</strong>
            <span class="text-caption text-text-secondary"
              >Brišu se {{ deleteOn() }}. Sačuvajte one koje želite na telefon ili računar.</span
            >
          </div>
        </div>

        <ul class="grid grid-cols-3 gap-1.5 tablet:grid-cols-4 tablet:gap-2">
          @for (ph of list; track ph.id; let i = $index) {
            <li>
              <button
                type="button"
                class="block aspect-square w-full overflow-hidden rounded-md bg-surface-sunken"
                [attr.aria-label]="'Otvori sliku ' + (i + 1) + ': ' + ph.label"
                (click)="openAt(i)"
              >
                <img
                  [src]="ph.url"
                  [alt]="ph.label"
                  loading="lazy"
                  class="size-full object-cover transition-transform duration-200 hover:scale-105"
                />
              </button>
            </li>
          }
        </ul>

        <div class="flex flex-col gap-2 tablet:flex-row tablet:items-center tablet:gap-4">
          <button
            appButton
            icon="download"
            [loading]="zipping()"
            [disabled]="zipping()"
            (click)="downloadAll()"
          >
            {{ zipping() ? 'Pripremamo ZIP…' : 'Preuzmi sve slike (ZIP)' }}
          </button>
          <span class="flex items-center gap-1.5 text-caption text-text-muted">
            <app-icon name="lock" [size]="14" />Vidi ih samo ko ima ovaj link.
          </span>
        </div>
      } @else {
        <p
          class="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-text-secondary"
        >
          <app-icon name="timer-off" [size]="20" class="shrink-0" />
          Slike su obrisane {{ deleteOn() }}, {{ keepDays }} dana posle deljenja.
        </p>
      }
    </section>

    @if (list[index()]; as ph) {
      <app-sheet
        [(open)]="viewerOpen"
        variant="bottom"
        wide
        [heading]="'Slika ' + (index() + 1) + ' / ' + list.length"
      >
        <div class="flex flex-col gap-3">
          <img
            [src]="ph.url"
            [alt]="ph.label"
            class="max-h-[60dvh] w-full rounded-lg bg-surface-sunken object-contain"
          />
          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              class="flex size-12 items-center justify-center rounded-full bg-surface-sunken"
              aria-label="Prethodna slika"
              (click)="step(-1)"
            >
              <app-icon name="chevron-left" [size]="20" />
            </button>
            <span class="font-semibold">{{ ph.label }}</span>
            <button
              type="button"
              class="flex size-12 items-center justify-center rounded-full bg-surface-sunken"
              aria-label="Sledeća slika"
              (click)="step(1)"
            >
              <app-icon name="chevron-right" [size]="20" />
            </button>
          </div>
        </div>
        <a
          sheetFooter
          appButton
          icon="download"
          fullWidth
          [href]="ph.url"
          [attr.download]="fileName(ph, index())"
          >Preuzmi ovu sliku</a
        >
      </app-sheet>
    }
  `,
  host: {
    '(document:keydown.arrowleft)': 'viewerOpen() && step(-1)',
    '(document:keydown.arrowright)': 'viewerOpen() && step(1)',
  },
})
export class PartyPhotos {
  readonly inquiry = input.required<Inquiry>();
  readonly providerName = input.required<string>();

  private readonly toast = inject(ToastService);

  protected readonly keepDays = PHOTO_KEEP_DAYS;
  protected readonly viewerOpen = signal(false);
  protected readonly index = signal(0);
  protected readonly zipping = signal(false);

  protected readonly photos = computed(() => this.inquiry().photos ?? []);
  protected readonly count = computed(() =>
    pluralSr(this.photos().length, { one: 'slika', few: 'slike', other: 'slika' }),
  );
  private readonly sharedDay = computed(() =>
    dateOf(this.inquiry().photosSharedAt ?? this.inquiry().date),
  );
  private readonly deleteDay = computed(() => addDays(this.sharedDay(), PHOTO_KEEP_DAYS));
  protected readonly sharedOn = computed(() => formatDayLong(this.sharedDay()));
  protected readonly deleteOn = computed(() => formatDayLong(this.deleteDay()));
  protected readonly daysLeft = computed(() => daysBetween(todayIso(), this.deleteDay()));
  protected readonly daysLeftText = computed(() =>
    pluralSr(this.daysLeft(), { one: 'dan', few: 'dana', other: 'dana' }),
  );

  protected openAt(i: number) {
    this.index.set(i);
    this.viewerOpen.set(true);
  }

  protected step(delta: number) {
    const n = this.photos().length;
    this.index.update((i) => (i + delta + n) % n);
  }

  protected fileName(ph: PartyPhoto, i: number): string {
    const ext = ph.url.split('.').pop() ?? 'jpg';
    return `${slug(this.inquiry().childName)}-rodjendan-${String(i + 1).padStart(2, '0')}.${ext}`;
  }

  protected async downloadAll() {
    this.zipping.set(true);
    try {
      const files = await Promise.all(
        this.photos().map(async (ph, i) => {
          const res = await fetch(ph.url);
          if (!res.ok) throw new Error(ph.url);
          return { name: this.fileName(ph, i), data: new Uint8Array(await res.arrayBuffer()) };
        }),
      );
      saveBlob(zipFiles(files), `${slug(this.inquiry().childName)}-rodjendan-slike.zip`);
    } catch {
      this.toast.show('Preuzimanje nije uspelo. Pokušajte ponovo.');
    } finally {
      this.zipping.set(false);
    }
  }
}
