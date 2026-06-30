/**
 * Safe JSON parsing and a tiny on-disk cache primitive.
 *
 * `JSON.parse` throwing on bad input is the right default but the wrong
 * ergonomics for ingest code, where a single malformed record should not crash
 * a batch. `safeJsonParse` returns a discriminated result instead.
 */

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: Error };

/**
 * Parse `text` as JSON without throwing. An optional `validate` function lets
 * callers assert the shape and reject structurally-valid-but-wrong payloads.
 */
export function safeJsonParse<T = unknown>(
  text: string,
  validate?: (value: unknown) => value is T,
): ParseResult<T> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: asError(error) };
  }
  if (validate && !validate(value)) {
    return { ok: false, error: new Error('Parsed JSON failed validation') };
  }
  return { ok: true, value: value as T };
}

/** Parse JSON, falling back to a default on any failure. */
export function jsonOr<T>(text: string, fallback: T): T {
  const result = safeJsonParse<T>(text);
  return result.ok ? result.value : fallback;
}

/**
 * Memoize an expensive async producer behind a key-addressable store.
 *
 * Generalized from a "parse once, cache the JSON, return on subsequent runs"
 * pattern. The store is injected (a `Map`, a Redis client wrapper, a filesystem
 * adapter — anything matching {@link KeyValueStore}) so the cache logic stays
 * pure and testable.
 */
export interface KeyValueStore {
  get(key: string): Promise<string | null> | string | null;
  set(key: string, value: string): Promise<void> | void;
}

export async function cached<T>(
  store: KeyValueStore,
  key: string,
  produce: () => Promise<T>,
  options: { force?: boolean } = {},
): Promise<{ value: T; hit: boolean }> {
  if (!options.force) {
    const existing = await store.get(key);
    if (existing !== null && existing !== undefined) {
      const parsed = safeJsonParse<T>(existing);
      if (parsed.ok) return { value: parsed.value, hit: true };
      // Corrupt cache entry: fall through and recompute rather than throw.
    }
  }
  const value = await produce();
  await store.set(key, JSON.stringify(value));
  return { value, hit: false };
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
