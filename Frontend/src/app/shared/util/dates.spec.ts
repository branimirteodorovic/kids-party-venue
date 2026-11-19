import { describe, expect, it } from 'vitest';
import { formatUntilOpen } from './dates';

describe('formatUntilOpen', () => {
  it('gives the deadline while it is still open, the last day included', () => {
    expect(formatUntilOpen('2026-11-21', '2026-11-19')).toBe('do subote, 21. novembra');
    expect(formatUntilOpen('2026-11-19', '2026-11-19')).toBe('do četvrtka, 19. novembra');
  });

  it('gives nothing once the day is over', () => {
    expect(formatUntilOpen('2026-11-07', '2026-11-19')).toBeUndefined();
  });
});
