import { computed, Injectable, signal } from '@angular/core';
import { buildSeed, DemoState, SEED_VERSION } from './seed';
import { todayIso } from '../shared/util/dates';

const STORAGE_KEY = 'slavljenik-demo';

function load(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as DemoState;
      // A seed from another day would show stale "today" and "pre 20 min", so start fresh.
      if (saved.version === SEED_VERSION && saved.seedDate === todayIso()) {
        return saved;
      }
    }
  } catch {
    // Storage blocked or corrupt: fall back to a fresh seed.
  }
  return buildSeed();
}

/** Simulated network latency, so loading states are visible. */
export function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));
}

/**
 * All mocked data, in memory and saved in this browser. Parent, owner and admin share it,
 * so an inquiry sent on the public site shows up in the owner's panel.
 */
@Injectable({ providedIn: 'root' })
export class DemoStore {
  private readonly state = signal<DemoState>(load());

  readonly snapshot = this.state.asReadonly();
  readonly providers = computed(() => this.state().providers);
  readonly cities = computed(() => this.state().cities);
  readonly amenities = computed(() => this.state().amenities);
  readonly inquiries = computed(() => this.state().inquiries);
  readonly blocks = computed(() => this.state().blocks);
  readonly owners = computed(() => this.state().owners);
  readonly reviews = computed(() => this.state().reviews);
  readonly subscriptions = computed(() => this.state().subscriptions);
  readonly plans = computed(() => this.state().plans);
  readonly invitations = computed(() => this.state().invitations);
  readonly offers = computed(() => this.state().offers);
  readonly account = computed(() => this.state().account);
  readonly prospects = computed(() => this.state().prospects);
  readonly promoCodes = computed(() => this.state().promoCodes);
  readonly searchMisses = computed(() => this.state().searchMisses);
  readonly session = computed(() => this.state().session);
  readonly availability = computed(() => ({ inquiries: this.inquiries(), blocks: this.blocks() }));

  /** Change the state. The recipe gets a copy it may mutate. */
  update(recipe: (draft: DemoState) => void) {
    const draft = structuredClone(this.state());
    recipe(draft);
    this.state.set(draft);
    this.persist(draft);
  }

  reset() {
    const fresh = buildSeed();
    fresh.session = { ...fresh.session, role: this.state().session.role };
    this.state.set(fresh);
    this.persist(fresh);
  }

  private persist(state: DemoState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Private mode or full storage: the demo still works for this tab.
    }
  }
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
