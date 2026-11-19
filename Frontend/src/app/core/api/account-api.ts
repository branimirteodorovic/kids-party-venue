import { computed, inject, Injectable } from '@angular/core';
import { DemoStore, delay, newId } from '../../demo/demo-store';
import { ChildProfile, Inquiry, ParentAccount } from '../models';
import { JELENA_PHONE } from '../../demo/seed/inquiries';
import { addDays, addMonths, daysBetween, daysInMonth, todayIso } from '../../shared/util/dates';

/** Next birthday on or after `from`, and the age the child turns then. */
export function nextBirthday(
  child: ChildProfile,
  from = todayIso(),
): { date: string; turns: number } {
  const year = Number(from.slice(0, 4));
  const md = child.born.slice(5);
  let date = `${year}-${md}`;
  if (date < from) date = `${year + 1}-${md}`;
  return { date, turns: Number(date.slice(0, 4)) - Number(child.born.slice(0, 4)) };
}

/** The next birthday that has no party booked yet: that's the one worth a reminder. */
export function reminderBirthday(
  child: ChildProfile,
  parties: Inquiry[],
  from = todayIso(),
): { date: string; turns: number } {
  const b = nextBirthday(child, from);
  const booked = parties.some(
    (q) => q.childName === child.name && Math.abs(daysBetween(q.date, b.date)) <= 21,
  );
  return booked ? nextBirthday(child, addDays(b.date, 1)) : b;
}

/** The reminder goes out two months before the birthday. */
export function reminderDate(birthday: string): string {
  const month = addMonths(birthday, -2);
  const day = Math.min(Number(birthday.slice(8)), daysInMonth(month));
  return `${month.slice(0, 8)}${String(day).padStart(2, '0')}`;
}

/**
 * The optional parent account: email link or Google, no password. Tracking works without it;
 * it keeps parties, favorites and birthday reminders together across phones.
 */
@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly store = inject(DemoStore);

  readonly account = this.store.account;
  readonly signedIn = computed(() => !!this.account());

  /** The parent's own parties: by the phone they verified, or Jelena's in the demo. */
  readonly parties = computed<Inquiry[]>(() => {
    const phone = (this.store.session().parentPhone ?? JELENA_PHONE).replace(/\D/g, '');
    return this.store.inquiries().filter((q) => q.parentPhone.replace(/\D/g, '') === phone);
  });

  async signIn(via: 'google' | 'email', email = 'jelena.m@email.rs'): Promise<ParentAccount> {
    await delay(null, 700);
    const first = this.parties()[0]?.parentName.split(' ')[0] ?? 'Jelena';
    const account: ParentAccount = {
      name: first,
      email,
      via,
      kids: this.kidsFromParties(),
      reminders: true,
      news: false,
      createdAt: new Date().toISOString(),
    };
    this.store.update((s) => {
      s.account = account;
      if (!s.session.parentPhone) s.session.parentPhone = JELENA_PHONE;
    });
    return account;
  }

  signOut() {
    this.store.update((s) => {
      s.account = undefined;
    });
  }

  addChild(name: string, born: string) {
    this.store.update((s) => {
      s.account?.kids.push({ id: newId('kid'), name: name.trim(), born });
    });
  }

  removeChild(id: string) {
    this.store.update((s) => {
      if (s.account) s.account.kids = s.account.kids.filter((k) => k.id !== id);
    });
  }

  setReminders(on: boolean) {
    this.store.update((s) => {
      if (s.account) s.account.reminders = on;
    });
  }

  setNews(on: boolean) {
    this.store.update((s) => {
      if (s.account) s.account.news = on;
    });
  }

  /** Everything we keep about the parent, as a file they can save. */
  exportData(): string {
    const a = this.account();
    return JSON.stringify(
      {
        nalog: a,
        proslave: this.parties().map((q) => ({
          datum: q.date,
          termin: `${q.start}–${q.end}`,
          dete: q.childName,
          dece: q.kids,
          odraslih: q.adults,
          status: q.status,
        })),
        omiljeni: this.store.session().favorites,
      },
      null,
      2,
    );
  }

  /** Children named in the parent's inquiries, on their birthday or else the party date. */
  private kidsFromParties(): ChildProfile[] {
    const seen = new Map<string, ChildProfile>();
    for (const q of [...this.parties()].sort((a, b) => b.date.localeCompare(a.date))) {
      if (!q.childName || q.childName === 'Slavljenik' || seen.has(q.childName)) continue;
      const day = q.birthday ?? q.date;
      const year = Number(day.slice(0, 4)) - q.childAge;
      seen.set(q.childName, {
        id: newId('kid'),
        name: q.childName,
        born: `${year}${day.slice(4)}`,
      });
    }
    return [...seen.values()];
  }
}
