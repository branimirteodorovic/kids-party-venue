import { computed, inject, Injectable } from '@angular/core';
import { DemoStore } from '../demo/demo-store';
import { DemoRole } from './models';
import { ACTIVE_STATUSES } from '../shared/domain/inquiry-status';

/** Who is using the demo right now: parent, owner (Loompa Land) or admin. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly store = inject(DemoStore);

  readonly session = this.store.session;
  readonly role = computed(() => this.session().role);
  readonly owner = computed(() =>
    this.store.owners().find((o) => o.id === this.session().ownerId)!,
  );
  readonly ownerProviders = computed(() => {
    const ids = this.owner().providerIds;
    return this.store.providers().filter((p) => ids.includes(p.id));
  });
  readonly activeProvider = computed(
    () =>
      this.ownerProviders().find((p) => p.id === this.session().activeProviderId) ??
      this.ownerProviders()[0],
  );
  readonly favorites = computed(() => this.session().favorites);

  /** Inquiries waiting for the owner's answer, per provider. */
  readonly newInquiryCount = computed(() => {
    const counts: Record<string, number> = {};
    for (const q of this.store.inquiries()) {
      if (q.status === 'New' || q.status === 'Seen') {
        counts[q.providerId] = (counts[q.providerId] ?? 0) + 1;
      }
    }
    return counts;
  });

  readonly activeInquiryCount = computed(() => {
    const id = this.activeProvider()?.id;
    return this.store
      .inquiries()
      .filter((q) => q.providerId === id && ACTIVE_STATUSES.includes(q.status)).length;
  });

  setRole(role: DemoRole) {
    this.store.update((s) => {
      s.session.role = role;
    });
  }

  setActiveProvider(providerId: string) {
    this.store.update((s) => {
      s.session.activeProviderId = providerId;
    });
  }

  signInOwner(ownerId = this.session().ownerId) {
    this.store.update((s) => {
      s.session.ownerSignedIn = true;
      s.session.ownerId = ownerId;
      s.session.role = 'owner';
      const owner = s.owners.find((o) => o.id === ownerId);
      if (owner && !owner.providerIds.includes(s.session.activeProviderId)) {
        s.session.activeProviderId = owner.providerIds[0];
      }
    });
  }

  signOutOwner() {
    this.store.update((s) => {
      s.session.ownerSignedIn = false;
      s.session.role = 'parent';
    });
  }

  isFavorite(providerId: string): boolean {
    return this.favorites().includes(providerId);
  }

  toggleFavorite(providerId: string) {
    this.store.update((s) => {
      const list = s.session.favorites;
      s.session.favorites = list.includes(providerId)
        ? list.filter((id) => id !== providerId)
        : [...list, providerId];
    });
  }

  /** The parent proved their phone with an SMS code: Moje proslave opens without a link. */
  verifyParentPhone(phone: string) {
    this.store.update((s) => {
      s.session.parentPhone = phone;
    });
  }
}
