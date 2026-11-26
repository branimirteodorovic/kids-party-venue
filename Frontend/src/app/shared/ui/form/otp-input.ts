import { Component, ElementRef, input, model, output, viewChildren } from '@angular/core';

export type OtpState = 'idle' | 'error' | 'success';

/** Six 48 × 56 boxes. Pasting a whole code works; it submits itself on the sixth digit. */
@Component({
  selector: 'app-otp-input',
  template: `
    <div class="flex gap-2" role="group" [attr.aria-label]="label()">
      @for (i of slots; track i) {
        <input
          #box
          type="text"
          inputmode="numeric"
          maxlength="1"
          [attr.autocomplete]="i === 0 ? 'one-time-code' : 'off'"
          [attr.aria-label]="'Cifra ' + (i + 1)"
          class="h-14 w-12 rounded-md bg-surface text-center text-2xl font-bold caret-primary-600 focus:outline-none"
          [class]="boxClass()"
          [value]="value()[i] ?? ''"
          [disabled]="disabled()"
          (input)="onInput(i, $event)"
          (keydown)="onKeydown(i, $event)"
          (paste)="onPaste($event)"
          (focus)="select($event)"
        />
      }
    </div>
  `,
})
export class OtpInput {
  readonly value = model('');
  readonly state = input<OtpState>('idle');
  readonly disabled = input(false);
  readonly label = input('Kod iz SMS-a');
  readonly completed = output<string>();

  protected readonly slots = [0, 1, 2, 3, 4, 5];
  private readonly boxes = viewChildren<ElementRef<HTMLInputElement>>('box');

  protected boxClass(): string {
    switch (this.state()) {
      case 'error':
        return 'border-2 border-danger-fg';
      case 'success':
        return 'border-2 border-success-fg bg-success-bg!';
      default:
        return 'border-[1.5px] border-border-input focus:border-primary-600 focus:shadow-[0_0_0_0.5px_var(--color-primary-600),0_0_0_4px_var(--color-primary-100)]';
    }
  }

  focus() {
    const firstEmpty = Math.min(this.value().trimEnd().length, 5);
    this.boxes()[firstEmpty]?.nativeElement.focus();
  }

  clear() {
    this.value.set('');
    setTimeout(() => this.focus());
  }

  protected select(event: FocusEvent) {
    (event.target as HTMLInputElement).select();
  }

  protected onInput(index: number, event: Event) {
    const el = event.target as HTMLInputElement;
    const digit = el.value.replace(/\D/g, '').slice(-1);
    const chars = this.value().padEnd(6, ' ').split('');
    chars[index] = digit || ' ';
    this.setValue(chars.join(''));
    el.value = digit;
    if (digit && index < 5) {
      this.boxes()[index + 1].nativeElement.focus();
    }
  }

  protected onKeydown(index: number, event: KeyboardEvent) {
    const empty = !(event.target as HTMLInputElement).value;
    if (event.key === 'Backspace' && empty && index > 0) {
      this.boxes()[index - 1].nativeElement.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      this.boxes()[index - 1].nativeElement.focus();
    }
    if (event.key === 'ArrowRight' && index < 5) {
      this.boxes()[index + 1].nativeElement.focus();
    }
  }

  protected onPaste(event: ClipboardEvent) {
    const digits = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 6);
    if (!digits) {
      return;
    }
    event.preventDefault();
    this.setValue(digits);
    this.boxes()[Math.min(digits.length, 5)].nativeElement.focus();
  }

  private setValue(raw: string) {
    const trimmed = raw.replace(/\s+$/, '');
    this.value.set(trimmed);
    if (/^\d{6}$/.test(trimmed)) {
      this.completed.emit(trimmed);
    }
  }
}
