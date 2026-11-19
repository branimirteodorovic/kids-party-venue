import { booleanAttribute, Component, computed, input, linkedSignal, output } from '@angular/core';
import { REVIEW_SECTIONS, ReviewSection } from '../../../core/models';
import { ReturnNote } from '../../../core/api/admin-api';
import { Icon } from '../../../shared/ui/icon/icon';
import { dative } from '../../panel/shared/panel-format';
import { BTN_QUIET, BTN_SECONDARY } from '../shared/admin-ui';

/** "Vrati sa komentarom": which part, what to fix; more than one part if needed. */
@Component({
  selector: 'app-return-form',
  imports: [Icon],
  template: `
    @for (n of notes(); track $index; let i = $index) {
      <div class="flex flex-col gap-2.5" [class.border-t]="i > 0" [class.pt-3]="i > 0">
        <span id="part-{{ i }}" class="text-[14px] font-bold">Na koji deo se odnosi?</span>
        <div class="flex flex-wrap gap-1.5" role="group" [attr.aria-labelledby]="'part-' + i">
          @for (s of sections; track s) {
            <button
              type="button"
              class="inline-flex h-10 items-center gap-1.5 rounded-full"
              [class]="
                n.section === s
                  ? 'border-2 border-primary-600 bg-primary-50 pr-3.5 pl-2.5 font-bold text-primary-800'
                  : 'border-[1.5px] border-border-input bg-surface px-3.5 font-semibold'
              "
              [attr.aria-pressed]="n.section === s"
              (click)="setSection(i, s)"
            >
              @if (n.section === s) {
                <app-icon name="check" [size]="16" />
              }
              {{ s }}
            </button>
          }
        </div>
        <textarea
          rows="3"
          class="rounded-[10px] border-[1.5px] px-3 py-2.5 focus:border-primary-600 focus:outline-none"
          [class]="error() && !n.text.trim() ? 'border-danger-fg' : 'border-border-input'"
          [attr.aria-label]="'Komentar za vlasnika: ' + n.section"
          [placeholder]="placeholder(n.section)"
          [value]="n.text"
          (input)="setText(i, $any($event.target).value)"
        ></textarea>
        @if (notes().length > 1) {
          <button
            type="button"
            class="h-9 self-start rounded-[10px] px-1 text-[14px] font-semibold text-text-secondary hover:text-danger-fg"
            (click)="remove(i)"
          >
            Ukloni ovaj komentar
          </button>
        }
      </div>
    }
    @if (error()) {
      <p class="font-semibold text-danger-fg" role="alert">{{ error() }}</p>
    }
    <button type="button" [class]="btnSecondary" class="h-10! self-start" (click)="add()">
      <app-icon name="plus" [size]="18" />Komentar za još jedan deo
    </button>
    @if (!hideSubmit()) {
      <button type="button" [class]="btnQuiet" (click)="submit()">
        <app-icon name="undo-2" [size]="18" />{{ submitLabel() }}
      </button>
    }
    <span class="text-[13px] text-text-muted"
      >{{ owner() }} dobija SMS i vidi komentar na vrhu profila, uz označena polja.</span
    >
  `,
  host: { class: 'flex flex-col gap-2.5' },
})
export class ReturnForm {
  readonly owner = input('Vlasnik');
  readonly start = input<ReviewSection>('Osnovno');
  /** The profile being reviewed: a new one starts with an empty form. */
  readonly key = input<string>();
  /** Phone: the sheet shows its own buttons. */
  readonly hideSubmit = input(false, { transform: booleanAttribute });
  readonly sent = output<ReturnNote[]>();

  protected readonly sections = REVIEW_SECTIONS;
  protected readonly btnSecondary = BTN_SECONDARY;
  protected readonly btnQuiet = BTN_QUIET;
  protected readonly error = linkedSignal<string | undefined>(() => {
    this.key();
    return undefined;
  });
  protected readonly notes = linkedSignal<ReturnNote[]>(() => {
    this.key();
    return [{ section: this.start(), text: '' }];
  });
  protected readonly submitLabel = computed(() =>
    this.owner() === 'Vlasnik' || this.owner().includes(' ')
      ? 'Vrati vlasniku'
      : `Vrati ${dative(this.owner())}`,
  );

  protected placeholder(s: ReviewSection): string {
    return s === 'Slike'
      ? 'npr. Naslovna slika je mutna — izaberite drugu.'
      : 'npr. Uklonite broj telefona iz opisa.';
  }

  protected setSection(i: number, s: ReviewSection) {
    this.notes.update((list) => list.map((n, j) => (j === i ? { ...n, section: s } : n)));
  }

  protected setText(i: number, text: string) {
    this.notes.update((list) => list.map((n, j) => (j === i ? { ...n, text } : n)));
    if (text.trim()) this.error.set(undefined);
  }

  protected add() {
    const used = new Set(this.notes().map((n) => n.section));
    const next = this.sections.find((s) => !used.has(s)) ?? 'Osnovno';
    this.notes.update((list) => [...list, { section: next, text: '' }]);
  }

  protected remove(i: number) {
    this.notes.update((list) => list.filter((_, j) => j !== i));
  }

  /** Called by the button here or by the sheet's footer. */
  submit() {
    if (this.notes().some((n) => !n.text.trim())) {
      this.error.set('Napišite šta treba popraviti, da vlasnik zna šta da promeni.');
      return;
    }
    this.sent.emit(this.notes());
  }
}
