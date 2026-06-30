/**
 * Date normalization helpers.
 *
 * Feeds rarely agree on a date format: some send ISO strings, some send epoch
 * seconds, some send epoch milliseconds, some send `Date` objects, and some
 * send garbage. These helpers coerce all of that into a single, predictable
 * shape so the rest of a pipeline never has to branch on input type.
 */

export type DateLike = Date | string | number | null | undefined;

/** Epoch-seconds vs epoch-milliseconds boundary (~ year 2286 in seconds). */
const MILLIS_THRESHOLD = 1e11;

/**
 * Best-effort coercion of an unknown value into a `Date`.
 *
 * Numbers are treated as epoch seconds when small and epoch milliseconds when
 * large, which matches the two conventions feeds use in practice. Returns
 * `null` for anything that cannot be parsed into a valid date — callers should
 * branch on `null` rather than receive an `Invalid Date`.
 */
export function toDate(value: DateLike): Date | null {
  if (value === null || value === undefined) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    const millis = value < MILLIS_THRESHOLD ? value * 1000 : value;
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const trimmed = value.trim();
  if (trimmed === '') return null;

  // Numeric string -> route through the numeric branch so epoch strings work too.
  if (/^-?\d+$/.test(trimmed)) {
    return toDate(Number(trimmed));
  }

  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Normalize any date-like value to an ISO-8601 UTC string, or `null` when it
 * cannot be parsed. Useful as a single canonical wire format for storage.
 */
export function toIso(value: DateLike): string | null {
  return toDate(value)?.toISOString() ?? null;
}

/** ISO date-only (`YYYY-MM-DD`, UTC) for the given value, or `null`. */
export function toIsoDate(value: DateLike): string | null {
  return toIso(value)?.slice(0, 10) ?? null;
}
