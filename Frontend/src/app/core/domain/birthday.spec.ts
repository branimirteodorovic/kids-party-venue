import { describe, expect, it } from 'vitest';
import { Offer, Provider } from '../models';
import { birthdayFrom, partyDateFor, SuggestionInput, weekdaySuggestion } from './birthday';
import { buildProviders } from '../../demo/seed/providers';

// A Wednesday far ahead, so no slot in the tests has started yet.
const TODAY = '2030-01-09';
const THURSDAY = '2030-01-10';
const SATURDAY = '2030-01-12';

function venue(): Provider {
  const p = buildProviders(TODAY).find((x) => x.id === 'igraonica-baloncic')!;
  return { ...p, occupancy: 0, status: 'published' };
}

const THURSDAYS: Offer = {
  id: 'thu',
  providerId: 'igraonica-baloncic',
  kind: 'special',
  title: 'Četvrtkom',
  benefit: { type: 'percent', value: 15 },
  weekdays: [3],
  createdAt: '2030-01-01T08:00:00.000Z',
};

function input(over: Partial<SuggestionInput> = {}): SuggestionInput {
  const provider = venue();
  return {
    provider,
    packageId: provider.packages[0].id,
    kids: 15,
    adults: 10,
    extraIds: [],
    offers: [THURSDAYS],
    data: { inquiries: [], blocks: [] },
    birthday: THURSDAY,
    date: SATURDAY,
    today: TODAY,
    ...over,
  };
}

describe('birthdayFrom', () => {
  it('keeps a birthday from the last two weeks in this year', () => {
    expect(birthdayFrom(3, 1, TODAY)).toBe('2030-01-03');
  });

  it('moves an older birthday to next year', () => {
    expect(birthdayFrom(20, 12, TODAY)).toBe('2030-12-20');
  });

  it('uses 28 February when the year has no 29th', () => {
    expect(birthdayFrom(29, 2, TODAY)).toBe('2030-02-28');
  });
});

describe('partyDateFor', () => {
  it('is the birthday, or today once it has passed', () => {
    expect(partyDateFor(THURSDAY, TODAY)).toBe(THURSDAY);
    expect(partyDateFor('2030-01-03', TODAY)).toBe(TODAY);
  });
});

describe('weekdaySuggestion', () => {
  it('finds a cheaper weekday between the birthday and the chosen Saturday', () => {
    const s = weekdaySuggestion(input())!;
    expect(s.date).toBe(THURSDAY);
    expect(s.saving).toBeGreaterThan(0);
  });

  it('suggests nothing for a weekend birthday', () => {
    expect(weekdaySuggestion(input({ birthday: SATURDAY, date: '2030-01-19' }))).toBeUndefined();
  });

  it('never suggests a day before the birthday', () => {
    expect(weekdaySuggestion(input({ birthday: '2030-01-11' }))).toBeUndefined();
  });

  it('suggests nothing when the party is on the birthday', () => {
    expect(weekdaySuggestion(input({ date: THURSDAY }))).toBeUndefined();
  });

  it('suggests nothing when no weekday is cheaper', () => {
    expect(weekdaySuggestion(input({ offers: [] }))).toBeUndefined();
  });
});
