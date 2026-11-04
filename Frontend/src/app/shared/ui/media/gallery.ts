import { Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { Photo, PhotoData } from './photo';
import { Icon } from '../icon/icon';
import { Sheet } from '../feedback/sheet';

/** Phone: full-width swipe with a counter. Desktop: one big + four small. Tap opens the full view. */
@Component({
  selector: 'app-gallery',
  imports: [Photo, Icon, Sheet],
  template: `
    <!-- Phone / tablet -->
    <div class="relative tablet:hidden">
      <div
        #strip
        class="flex snap-x snap-mandatory [scrollbar-width:none] gap-2 overflow-x-auto"
        [class]="rounded() ? 'rounded-lg' : ''"
        (scroll)="onScroll()"
      >
        @for (photo of photos(); track $index) {
          <button
            type="button"
            class="aspect-4/3 w-full shrink-0 snap-center"
            (click)="openAt($index)"
          >
            <app-photo [photo]="photo" class="size-full" />
          </button>
        }
      </div>
      <span
        class="absolute right-3 bottom-3 inline-flex h-8 items-center rounded-full bg-ink/72 px-3 text-caption font-semibold text-white"
      >
        {{ index() + 1 }} / {{ photos().length }}
      </span>
    </div>

    <!-- Desktop mosaic -->
    <div
      class="hidden h-[340px] grid-cols-3 grid-rows-2 gap-2 overflow-hidden rounded-lg tablet:grid desktop:h-[420px] desktop:grid-cols-4"
    >
      @for (photo of mosaic(); track $index) {
        <button
          type="button"
          class="relative overflow-hidden"
          [class]="
            $index === 0 ? 'col-span-2 row-span-2' : $index > 2 ? 'hidden desktop:block' : ''
          "
          (click)="openAt($index)"
        >
          <app-photo [photo]="photo" class="size-full" [iconSize]="$index === 0 ? 32 : 24" />
          @if (($index === 4 || $index === 2) && photos().length > 5) {
            <span
              class="absolute inset-0 flex items-end justify-end p-3"
              [class]="$index === 2 ? 'desktop:hidden' : ''"
            >
              <span
                class="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-white px-3 text-caption font-semibold text-text"
              >
                <app-icon name="images" [size]="16" />Sve ({{ photos().length }})
              </span>
            </span>
          }
        </button>
      }
    </div>

    <app-sheet
      [(open)]="viewerOpen"
      variant="bottom"
      [heading]="'Fotografije · ' + (viewerIndex() + 1) + ' / ' + photos().length"
    >
      <div class="flex flex-col gap-3">
        <app-photo
          [photo]="photos()[viewerIndex()]"
          class="aspect-4/3 w-full rounded-lg"
          [iconSize]="48"
        />
        <div class="flex items-center justify-between">
          <button
            type="button"
            class="flex size-12 items-center justify-center rounded-full bg-surface-sunken"
            aria-label="Prethodna"
            (click)="step(-1)"
          >
            <app-icon name="chevron-left" [size]="20" />
          </button>
          <span class="font-semibold">{{ photos()[viewerIndex()].label }}</span>
          <button
            type="button"
            class="flex size-12 items-center justify-center rounded-full bg-surface-sunken"
            aria-label="Sledeća"
            (click)="step(1)"
          >
            <app-icon name="chevron-right" [size]="20" />
          </button>
        </div>
      </div>
    </app-sheet>
  `,
})
export class Gallery {
  readonly photos = input.required<PhotoData[]>();
  readonly rounded = input(true);

  protected readonly index = signal(0);
  protected readonly viewerOpen = signal(false);
  protected readonly viewerIndex = signal(0);
  protected readonly mosaic = computed(() => this.photos().slice(0, 5));

  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');

  protected onScroll() {
    const el = this.strip()?.nativeElement;
    if (el) {
      this.index.set(Math.round(el.scrollLeft / el.clientWidth));
    }
  }

  protected openAt(i: number) {
    this.viewerIndex.set(i);
    this.viewerOpen.set(true);
  }

  protected step(delta: number) {
    const n = this.photos().length;
    this.viewerIndex.update((i) => (i + delta + n) % n);
  }
}
