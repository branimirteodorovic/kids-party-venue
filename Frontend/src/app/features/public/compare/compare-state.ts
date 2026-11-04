import { Injectable, signal } from '@angular/core';

/** Venues picked for side-by-side comparison (up to 3). */
@Injectable({ providedIn: 'root' })
export class CompareState {
  readonly ids = signal<string[]>([]);

  has(id: string): boolean {
    return this.ids().includes(id);
  }

  toggle(id: string) {
    this.ids.update((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : list.length >= 3 ? list : [...list, id],
    );
  }

  clear() {
    this.ids.set([]);
  }
}
