import { describe, expect, it } from 'vitest';
import { accusative } from './panel-format';

describe('accusative', () => {
  it('declines the first name for "za …"', () => {
    expect(accusative('Ana Test')).toBe('Anu');
    expect(accusative('Jelena Marković')).toBe('Jelenu');
    expect(accusative('Marko Ilić')).toBe('Marka');
    expect(accusative('Nikola')).toBe('Nikolu');
  });
});
