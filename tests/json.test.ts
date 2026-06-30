import { describe, expect, it, vi } from 'vitest';
import { cached, jsonOr, safeJsonParse, type KeyValueStore } from '../src/json.js';

describe('safeJsonParse', () => {
  it('returns ok result for valid JSON', () => {
    const result = safeJsonParse('{"a":1}');
    expect(result).toEqual({ ok: true, value: { a: 1 } });
  });

  it('returns error result for invalid JSON instead of throwing', () => {
    const result = safeJsonParse('{ not json');
    expect(result.ok).toBe(false);
  });

  it('rejects structurally valid but wrong shapes via validate', () => {
    const isStringArray = (v: unknown): v is string[] =>
      Array.isArray(v) && v.every((x) => typeof x === 'string');
    expect(safeJsonParse('[1,2,3]', isStringArray).ok).toBe(false);
    expect(safeJsonParse('["a","b"]', isStringArray).ok).toBe(true);
  });
});

describe('jsonOr', () => {
  it('falls back on bad input', () => {
    expect(jsonOr('nope', { fallback: true })).toEqual({ fallback: true });
  });
});

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: (k) => data.get(k) ?? null,
    set: (k, v) => {
      data.set(k, v);
    },
  };
}

describe('cached', () => {
  it('computes and stores on a miss', async () => {
    const store = memoryStore();
    const produce = vi.fn().mockResolvedValue({ n: 42 });
    const { value, hit } = await cached(store, 'k', produce);
    expect(value).toEqual({ n: 42 });
    expect(hit).toBe(false);
    expect(store.data.get('k')).toBe('{"n":42}');
  });

  it('returns the cached value on a hit without recomputing', async () => {
    const store = memoryStore({ k: '{"n":7}' });
    const produce = vi.fn();
    const { value, hit } = await cached(store, 'k', produce);
    expect(value).toEqual({ n: 7 });
    expect(hit).toBe(true);
    expect(produce).not.toHaveBeenCalled();
  });

  it('recomputes when force is set', async () => {
    const store = memoryStore({ k: '{"n":7}' });
    const produce = vi.fn().mockResolvedValue({ n: 8 });
    const { value, hit } = await cached(store, 'k', produce, { force: true });
    expect(value).toEqual({ n: 8 });
    expect(hit).toBe(false);
  });

  it('recomputes when the cached entry is corrupt', async () => {
    const store = memoryStore({ k: '{ broken' });
    const produce = vi.fn().mockResolvedValue({ n: 1 });
    const { hit } = await cached(store, 'k', produce);
    expect(hit).toBe(false);
    expect(produce).toHaveBeenCalledOnce();
  });
});
