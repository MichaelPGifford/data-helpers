/**
 * Object/array pruning helpers.
 *
 * Messy feeds are full of `null`, `undefined`, empty strings, and empty
 * containers that you almost never want to persist or index. These helpers
 * remove that noise without mutating the input.
 */

/** Values treated as "empty" by {@link prune} when `dropEmpty` is enabled. */
function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (value instanceof Map || value instanceof Set) return value.size === 0;
  if (typeof value === 'object') return Object.keys(value as object).length === 0;
  return false;
}

export interface PruneOptions {
  /** Also drop empty strings, arrays, objects, Maps and Sets. Default: `false`. */
  dropEmpty?: boolean;
  /** Recurse into nested plain objects and arrays. Default: `true`. */
  deep?: boolean;
}

/**
 * Return a deep copy of `input` with `null`/`undefined` (and optionally empty)
 * values removed. Arrays are compacted; plain objects lose the pruned keys.
 *
 * Non-plain objects (Date, RegExp, class instances) are passed through as-is so
 * the function is safe to run over mixed payloads.
 */
export function prune<T>(input: T, options: PruneOptions = {}): T {
  const { dropEmpty = false, deep = true } = options;

  const drop = (value: unknown): boolean =>
    value === null || value === undefined || (dropEmpty && isEmpty(value));

  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      const next = (deep ? value.map(walk) : value).filter((v) => !drop(v));
      return next;
    }
    if (isPlainObject(value)) {
      const out: Record<string, unknown> = {};
      for (const [key, raw] of Object.entries(value)) {
        const next = deep ? walk(raw) : raw;
        if (!drop(next)) out[key] = next;
      }
      return out;
    }
    return value;
  };

  return walk(input) as T;
}

/** Narrowing guard that excludes `null` and `undefined` — handy in `.filter`. */
export function isPresent<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

/** True only for `{}`-style objects, not arrays, dates, or class instances. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Pick the first non-empty value from a list of candidates, returning
 * `undefined` if they are all empty. Mirrors the common "try the detailed
 * source, then fall back to the summary source" coalescing pattern.
 */
export function coalesce<T>(...candidates: (T | null | undefined)[]): T | undefined {
  for (const candidate of candidates) {
    if (!isEmpty(candidate)) return candidate as T;
  }
  return undefined;
}
