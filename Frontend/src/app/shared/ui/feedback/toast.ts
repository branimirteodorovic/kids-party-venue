import { Component, inject, Injectable, signal } from '@angular/core';
import { Icon } from '../icon/icon';

export type ToastTone = 'success' | 'warning';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  /** "Poništi". The toast stays (with a countdown bar) while it can be undone. */
  undo?: () => void;
  durationMs: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 0;

  show(
    message: string,
    options: { tone?: ToastTone; undo?: () => void; durationMs?: number } = {},
  ) {
    const toast: Toast = {
      id: ++this.nextId,
      message,
      tone: options.tone ?? 'success',
      undo: options.undo,
      durationMs: options.durationMs ?? (options.undo ? 8000 : 4000),
    };
    this.toasts.update((list) => [...list.slice(-2), toast]);
    setTimeout(() => this.dismiss(toast.id), toast.durationMs);
  }

  dismiss(id: number) {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  runUndo(toast: Toast) {
    toast.undo?.();
    this.dismiss(toast.id);
  }
}

/** Dark bars at the bottom, above the tab bar. Read by screen readers (aria-live). */
@Component({
  selector: 'app-toaster',
  imports: [Icon],
  template: `
    <div class="flex flex-col items-center gap-2" aria-live="polite">
      @for (toast of service.toasts(); track toast.id) {
        <div
          role="status"
          class="pointer-events-auto flex w-full max-w-[480px] flex-col overflow-hidden rounded-[14px] bg-ink text-white shadow-window"
        >
          <div class="flex min-h-14 items-center gap-3 py-1 pr-1 pl-4">
            <app-icon
              [name]="toast.tone === 'success' ? 'check' : 'triangle-alert'"
              [size]="20"
              [class]="toast.tone === 'success' ? 'text-toast-success' : 'text-toast-warning'"
            />
            <span class="flex-1 py-2">{{ toast.message }}</span>
            @if (toast.undo) {
              <button
                type="button"
                class="flex h-12 items-center gap-1.5 rounded-[10px] px-4 font-bold text-primary-200 hover:bg-white/10"
                (click)="service.runUndo(toast)"
              >
                <app-icon name="undo-2" [size]="20" />Poništi
              </button>
            }
          </div>
          @if (toast.undo) {
            <div class="h-[3px] bg-text-secondary">
              <div
                class="toast-countdown h-full bg-primary-300"
                [style.animation-duration.ms]="toast.durationMs"
              ></div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .toast-countdown {
      animation-name: countdown;
      animation-timing-function: linear;
      animation-fill-mode: forwards;
    }
    @keyframes countdown {
      from {
        width: 100%;
      }
      to {
        width: 0%;
      }
    }
  `,
  host: {
    class:
      'pointer-events-none fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[60] desktop:bottom-8',
  },
})
export class Toaster {
  protected readonly service = inject(ToastService);
}
