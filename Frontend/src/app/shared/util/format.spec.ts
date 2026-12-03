import { describe, expect, it } from 'vitest';
import { formatDin, formatLongDate, formatShortDate, formatTimeRange, plural } from './format';
import { AppLocale } from './locale';

describe('formatDin', () => {
  it.each<[number, AppLocale, string]>([
    [30000, 'en', '30,000 RSD'],
    [30000, 'ru', '30\u00A0000 дин.'],
  ])('%i, %s → %s', (amount, locale, expected) => {
    expect(formatDin(amount, locale)).toBe(expected);
  });

  it('groups thousands with a dot and adds "din"', () => {
    expect(formatDin(30000)).toBe('30.000 din');
  });

  it('rounds to whole dinars', () => {
    expect(formatDin(2499.6)).toBe('2.500 din');
  });
});

describe('formatLongDate', () => {
  it('writes the weekday, day, month and year in Serbian', () => {
    expect(formatLongDate('2026-11-14')).toBe('subota, 14. novembar 2026.');
  });
  it('writes the weekday, day, month and year in English', () => {
    expect(formatLongDate('2026-11-14', 'en')).toBe('Saturday, 14 November 2026');
  });
  it('writes the weekday, day, month and year in Russian', () => {
    expect(formatLongDate('2026-11-14', 'ru')).toBe('суббота, 14 ноября 2026 г.');
  });
});

describe('formatShortDate', () => {
  it('uses the short weekday and no spaces inside the date', () => {
    expect(formatShortDate('2026-11-14')).toBe('sub, 14.11.');
  });
  it('uses the day and the short month name in English', () => {
    expect(formatShortDate('2026-11-14', 'en')).toBe('Sat 14 Nov');
  });

  it('uses the Russian short weekday', () => {
    expect(formatShortDate('2026-11-14', 'ru')).toBe('сб, 14.11');
  });
});

describe('formatTimeRange', () => {
  it('drops the seconds and joins with an en dash', () => {
    expect(formatTimeRange('17:00:00', '19:00:00')).toBe('17:00–19:00');
  });
});

describe('plural', () => {
  const forms = { one: 'slobodan termin', few: 'slobodna termina', other: 'slobodnih termina' };

  it.each([
    [1, '1 slobodan termin'],
    [2, '2 slobodna termina'],
    [5, '5 slobodnih termina'],
    [11, '11 slobodnih termina'],
    [21, '21 slobodan termin'],
    [22, '22 slobodna termina'],
  ])('%i → %s', (count, expected) => {
    expect(plural(count, forms)).toBe(expected);
  });
});

describe('plural in Russian', () => {
  const forms = {
    one: 'свободное место',
    few: 'свободных места',
    many: 'свободных мест',
    other: 'свободного места',
  };

  it.each([
    [1, '1 свободное место'],
    [5, '5 свободных мест'], // many
    [21, '21 свободное место'], // one: 21 ends in 1
    [22, '22 свободных места'], // few: 22 ends in 2
  ])('%i → %s', (count, expected) => {
    expect(plural(count, forms, 'ru')).toBe(expected);
  });
});
