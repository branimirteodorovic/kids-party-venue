import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoStore } from '../../../demo/demo-store';
import { InquiriesApi } from '../../../core/api/inquiries-api';
import { publicName, RATING_WORDS, REVIEW_TAGS, ReviewsApi } from '../../../core/api/reviews-api';
import { Review } from '../../../core/models';
import { Icon } from '../../../shared/ui/icon/icon';
import { Photo } from '../../../shared/ui/media/photo';
import { Rating } from '../../../shared/ui/feedback/display';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { formatShort } from '../../../shared/util/dates';
import { partyTitle } from '../tracking/party-text';

/** /ocena/:token — the link parents get the day after the party. One review per party. */
@Component({
  selector: 'app-review-page',
  imports: [RouterLink, Icon, Photo, Rating, EmptyState],
  template: `
    <div
      class="mx-auto flex w-full max-w-[600px] flex-col gap-[18px] px-4 pt-5 pb-36 desktop:pt-10"
    >
      @if (sent(); as r) {
        <div class="flex flex-col gap-[18px] pt-10" role="status">
          <span
            class="flex size-[88px] items-center justify-center self-center rounded-full bg-warning-bg text-warning-icon"
            ><app-icon name="star" [size]="44" filled
          /></span>
          <div class="text-center">
            <h1 class="text-[28px] leading-9">Hvala, {{ first() }}!</h1>
            <p class="mt-2 text-body-lg text-ink-soft">
              Vaša ocena pomaže drugim roditeljima da izaberu. Objavljujemo je posle kratke provere,
              obično istog dana.
            </p>
          </div>
          <div class="flex flex-col gap-1.5 rounded-lg border border-border bg-surface px-4 py-3.5">
            <span class="flex items-center justify-between gap-2"
              ><strong>{{ provider()!.name }}</strong
              ><app-rating [value]="r.rating" full [size]="16" class="[&>span>strong]:hidden"
            /></span>
            @if (r.tags?.length) {
              <span class="text-[15px] text-text-secondary">{{ r.tags!.join(' · ') }}</span>
            }
          </div>
          <span class="text-center text-[15px] text-text-secondary"
            >{{ provider()!.name }} može javno da odgovori — javićemo vam ako odgovori.</span
          >
          <a
            [routerLink]="['/prostor', provider()!.slug]"
            class="mt-6 flex h-14 items-center justify-center rounded-[14px] bg-primary-600 text-lg font-bold text-white no-underline hover:bg-primary-700 hover:text-white"
            >Nazad na Slavljenik.rs</a
          >
        </div>
      } @else if (!inquiry() || !provider()) {
        <app-empty-state
          class="mt-8"
          icon="link"
          heading="Link nije važeći"
          message="Proverite da li ste otvorili ceo link iz SMS-a."
        >
          <a routerLink="/moje-proslave" class="font-bold">Moje proslave</a>
        </app-empty-state>
      } @else if (inquiry()!.reviewed) {
        <app-empty-state
          class="mt-8"
          icon="circle-check"
          heading="Već ste ocenili ovu proslavu"
          message="Hvala! Ocena se objavljuje posle kratke provere."
        >
          <a [routerLink]="['/prostor', provider()!.slug]" class="font-bold"
            >Pogledaj profil {{ provider()!.name }}</a
          >
        </app-empty-state>
      } @else if (inquiry()!.status !== 'Completed') {
        <app-empty-state
          class="mt-8"
          icon="calendar-clock"
          heading="Ocena se ostavlja posle proslave"
          message="Link za ocenu stiže SMS-om dan posle proslave."
        >
          <a [routerLink]="['/pracenje', inquiry()!.token]" class="font-bold">Praćenje upita</a>
        </app-empty-state>
      } @else {
        @let q = inquiry()!;
        @let p = provider()!;
        <div class="flex items-center gap-3">
          <app-photo
            [photo]="p.photos[0]"
            class="size-16 shrink-0 rounded-[12px]"
            [iconSize]="22"
          />
          <span class="leading-[22px]"
            ><span class="text-sm text-text-muted"
              >Proslava {{ short(q.date) }} · {{ title() }}</span
            ><br /><strong class="text-lg">{{ p.name }}</strong></span
          >
        </div>
        <h1 class="text-center text-[26px] leading-8">Kako je bilo?</h1>
        <div class="flex flex-col items-center gap-1">
          <div role="radiogroup" aria-label="Ocena" class="flex justify-center gap-1">
            @for (i of [1, 2, 3, 4, 5]; track i) {
              <button
                type="button"
                role="radio"
                class="flex size-14 items-center justify-center rounded-[12px] text-warning-icon hover:bg-warning-bg"
                [attr.aria-checked]="rating() === i"
                [attr.aria-label]="i + ' od 5'"
                (click)="rating.set(i)"
              >
                <app-icon
                  name="star"
                  [size]="40"
                  [filled]="rating() >= i"
                  [class]="rating() >= i ? '' : 'text-border-input'"
                />
              </button>
            }
          </div>
          <strong class="h-7 text-xl text-warning-fg">{{ words[rating()] }}</strong>
        </div>

        <fieldset class="flex flex-col gap-2.5">
          <legend class="mb-2.5 font-bold">
            Šta vam se dopalo? <span class="font-normal text-text-muted">(nije obavezno)</span>
          </legend>
          <div class="flex flex-wrap gap-2">
            @for (t of tagList; track t) {
              @let on = tags().includes(t);
              <button
                type="button"
                class="inline-flex h-12 items-center gap-1.5 rounded-full font-semibold"
                [class]="
                  on
                    ? 'border-2 border-primary-600 bg-primary-50 pr-3.5 pl-2.5 font-bold text-primary-800'
                    : 'border-[1.5px] border-border-input bg-surface px-3.5'
                "
                [attr.aria-pressed]="on"
                (click)="toggleTag(t)"
              >
                @if (on) {
                  <app-icon name="check" [size]="18" />
                }
                {{ t }}
              </button>
            }
          </div>
        </fieldset>

        <label class="flex flex-col gap-1.5 font-bold" for="review-text">
          <span
            >Nekoliko reči za druge roditelje
            <span class="block text-sm font-normal text-text-muted">(nije obavezno)</span></span
          >
          <textarea
            id="review-text"
            rows="4"
            maxlength="800"
            placeholder="npr. Animator je bio sjajan, deca nisu htela kući."
            class="resize-y rounded-[12px] border-[1.5px] border-border-input px-3.5 py-3 font-normal focus:border-primary-600 focus:outline-none"
            [value]="text()"
            (input)="text.set($any($event.target).value)"
          ></textarea>
        </label>

        <div
          class="flex items-center justify-between gap-3 rounded-[14px] bg-surface-muted px-3.5 py-3"
        >
          <span class="leading-[21px]"
            >Objavljuje se kao<br /><strong>{{ anonymous() ? 'Roditelj' : author() }}</strong></span
          >
          <button
            type="button"
            class="inline-flex h-10 items-center rounded-[12px] border-[1.5px] border-primary-200 bg-surface px-3 font-bold text-primary-800 hover:bg-primary-50"
            [attr.aria-pressed]="anonymous()"
            (click)="anonymous.set(!anonymous())"
          >
            {{ anonymous() ? 'Sa imenom' : 'Bez imena' }}
          </button>
        </div>
        <span class="flex gap-2 text-sm text-text-secondary"
          ><app-icon name="shield-check" [size]="18" class="mt-0.5 shrink-0" />Link važi samo za ovu
          proslavu. Ocenu kratko proveravamo pre objave.</span
        >

        <div
          class="fixed inset-x-0 bottom-0 z-30 bg-surface px-4 pt-3 pb-[max(24px,env(safe-area-inset-bottom))] shadow-[0_-2px_16px_rgb(31_27_24/0.10)] desktop:static desktop:bg-transparent desktop:p-0 desktop:shadow-none"
        >
          @if (error()) {
            <p class="mb-2 text-center font-semibold text-danger-fg" role="alert">{{ error() }}</p>
          }
          <button
            type="button"
            class="flex h-14 w-full items-center justify-center gap-2 rounded-[14px] bg-primary-600 text-lg font-bold text-white hover:bg-primary-700 disabled:opacity-70"
            [disabled]="saving()"
            (click)="submit()"
          >
            @if (saving()) {
              <app-icon name="loader-circle" [size]="20" class="animate-spin" />Šaljemo…
            } @else {
              <app-icon name="send" [size]="20" />Pošalji ocenu
            }
          </button>
        </div>
      }
    </div>
  `,
})
export class ReviewPage {
  readonly token = input.required<string>();

  private readonly store = inject(DemoStore);
  private readonly inquiries = inject(InquiriesApi);
  private readonly reviews = inject(ReviewsApi);

  protected readonly tagList = REVIEW_TAGS;
  protected readonly words = RATING_WORDS;

  protected readonly inquiry = computed(() => this.inquiries.byToken(this.token()));
  protected readonly provider = computed(() =>
    this.store.providers().find((p) => p.id === this.inquiry()?.providerId),
  );
  protected readonly title = computed(() => {
    const q = this.inquiry();
    return q ? partyTitle(q.childName, q.childAge) : '';
  });
  protected readonly author = computed(() => publicName(this.inquiry()?.parentName ?? ''));
  protected readonly first = computed(() => this.inquiry()?.parentName.split(' ')[0] ?? '');

  protected readonly rating = signal(0);
  protected readonly tags = signal<string[]>([]);
  protected readonly text = signal('');
  protected readonly anonymous = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | undefined>(undefined);
  protected readonly sent = signal<Review | undefined>(undefined);

  protected short = formatShort;

  protected toggleTag(t: string) {
    this.tags.update((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]));
  }

  protected async submit() {
    const q = this.inquiry();
    if (!q) return;
    if (!this.rating()) {
      this.error.set('Izaberite ocenu od 1 do 5 zvezdica.');
      return;
    }
    this.error.set(undefined);
    this.saving.set(true);
    const review = await this.reviews.submit({
      inquiryId: q.id,
      rating: this.rating(),
      tags: this.tags(),
      text: this.text(),
      anonymous: this.anonymous(),
    });
    this.saving.set(false);
    this.sent.set(review);
    window.scrollTo({ top: 0 });
  }
}
