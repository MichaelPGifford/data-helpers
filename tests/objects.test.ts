import { describe, expect, it } from 'vitest';
import { coalesce, isPlainObject, isPresent, prune } from '../src/objects.js';

describe('prune', () => {
  it('removes null and undefined by default', () => {
    expect(prune({ a: 1, b: null, c: undefined, d: 0 })).toEqual({ a: 1, d: 0 });
  });

  it('keeps falsy-but-meaningful values', () => {
    expect(prune({ a: 0, b: false, c: '' })).toEqual({ a: 0, b: false, c: '' });
  });

  it('drops empty values when dropEmpty is set', () => {
    expect(prune({ a: '', b: [], c: {}, d: 'x' }, { dropEmpty: true })).toEqual({ d: 'x' });
  });

  it('compacts arrays', () => {
    expect(prune([1, null, 2, undefined, 3])).toEqual([1, 2, 3]);
  });

  it('recurses by default', () => {
    expect(prune({ nested: { keep: 1, drop: null } })).toEqual({ nested: { keep: 1 } });
  });

  it('does not recurse when deep is false', () => {
    expect(prune({ nested: { drop: null } }, { deep: false })).toEqual({
      nested: { drop: null },
    });
  });

  it('does not mutate the input', () => {
    const input = { a: 1, b: null };
    prune(input);
    expect(input).toEqual({ a: 1, b: null });
  });

  it('leaves Date instances intact', () => {
    const d = new Date();
    expect(prune({ at: d })).toEqual({ at: d });
  });
});

describe('isPresent', () => {
  it('filters null and undefined out of a typed array', () => {
    const input: (number | null | undefined)[] = [1, null, 2, undefined, 3];
    const out: number[] = input.filter(isPresent);
    expect(out).toEqual([1, 2, 3]);
  });
});

describe('isPlainObject', () => {
  it.each([
    [{}, true],
    [{ a: 1 }, true],
    [Object.create(null), true],
    [[], false],
    [new Date(), false],
    [null, false],
    ['x', false],
  ])('isPlainObject(%p) === %p', (value, expected) => {
    expect(isPlainObject(value)).toBe(expected);
  });
});

describe('coalesce', () => {
  it('returns the first non-empty candidate', () => {
    expect(coalesce(null, '', undefined, 'found', 'later')).toBe('found');
  });

  it('returns undefined when all candidates are empty', () => {
    expect(coalesce(null, '', undefined)).toBeUndefined();
  });
});
