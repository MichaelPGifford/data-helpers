import { describe, expect, it } from 'vitest';
import { toDate, toIso, toIsoDate } from '../src/dates.js';

describe('toDate', () => {
  it('passes through valid Date instances', () => {
    const d = new Date('2026-01-02T03:04:05.000Z');
    expect(toDate(d)).toEqual(d);
  });

  it('returns null for invalid Date instances', () => {
    expect(toDate(new Date('nope'))).toBeNull();
  });

  it('treats small numbers as epoch seconds', () => {
    expect(toIso(1735786800)).toBe('2025-01-02T03:00:00.000Z');
  });

  it('treats large numbers as epoch milliseconds', () => {
    expect(toIso(1735786800000)).toBe('2025-01-02T03:00:00.000Z');
  });

  it('parses numeric strings as epochs', () => {
    expect(toIso('1735786800')).toBe('2025-01-02T03:00:00.000Z');
  });

  it('parses ISO strings', () => {
    expect(toIso('2026-06-30T12:00:00Z')).toBe('2026-06-30T12:00:00.000Z');
  });

  it.each([null, undefined, '', '   ', 'garbage', NaN, Infinity])(
    'returns null for unparseable input %p',
    (input) => {
      expect(toDate(input as never)).toBeNull();
    },
  );
});

describe('toIsoDate', () => {
  it('returns date-only portion', () => {
    expect(toIsoDate('2026-06-30T23:59:59Z')).toBe('2026-06-30');
  });

  it('returns null on failure', () => {
    expect(toIsoDate('not a date')).toBeNull();
  });
});
