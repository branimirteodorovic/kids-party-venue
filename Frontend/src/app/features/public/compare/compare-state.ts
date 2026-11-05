import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'slavljenik-compare';

function load(): string[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/** Venues picked for side-by-side comparison (up to 3). Survives a reload in this tab. */
@Injectable({ providedIn: 'root' })
export class CompareState {
  readonly ids = signal<string[]>(load());

  has(id: string): boolean {
    return this.ids().includes(id);
  }

  toggle(id: string) {
    this.set(
      this.ids().includes(id)
        ? this.ids().filter((x) => x !== id)
        : this.ids().length >= 3
          ? this.ids()
          : [...this.ids(), id],
    );
  }

  set(ids: string[]) {
    this.ids.set(ids.slice(0, 3));
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.ids()));
    } catch {
      // Storage blocked: the comparison still works until reload.
    }
  }

  clear() {
    this.set([]);
  }
}
