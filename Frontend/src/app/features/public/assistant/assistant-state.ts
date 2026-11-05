import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'slavljenik-opis';

function load(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/** The parent's description of the party, carried from the home page to the assistant. */
@Injectable({ providedIn: 'root' })
export class AssistantState {
  readonly description = signal(load());

  set(text: string) {
    this.description.set(text);
    try {
      sessionStorage.setItem(STORAGE_KEY, text);
    } catch {
      // Storage blocked: the description still works in this tab.
    }
  }
}
