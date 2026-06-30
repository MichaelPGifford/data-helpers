/**
 * Resilient async retry with exponential backoff and jitter.
 *
 * Generalized from a real pipeline pattern: a primary attempt that should be
 * fast and deterministic, plus a small number of fallback attempts that only
 * fire for *retryable* failures (transient I/O, rate limits, occasional
 * malformed responses) while genuine programming errors propagate immediately.
 */

export interface RetryOptions {
  /** Total attempts including the first. Default: `3`. */
  attempts?: number;
  /** Base delay in ms before the first retry. Default: `200`. */
  baseDelayMs?: number;
  /** Multiplier applied to the delay each retry. Default: `2`. */
  factor?: number;
  /** Upper bound on any single delay. Default: `10_000`. */
  maxDelayMs?: number;
  /** Fraction of random jitter added to each delay (0–1). Default: `0.2`. */
  jitter?: number;
  /**
   * Decide whether a thrown error is worth retrying. Return `false` to fail
   * fast. Default: retry everything.
   */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  /** Called before each backoff wait — useful for logging/metrics. */
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void;
  /** Injectable sleep, mainly for tests. Default: real `setTimeout`. */
  sleep?: (ms: number) => Promise<void>;
  /** Injectable RNG in `[0, 1)`, mainly for tests. Default: `Math.random`. */
  random?: () => number;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Run `task` with retries. The task receives the 1-based attempt number, which
 * lets callers escalate behavior per attempt (the original use case bumped a
 * model's sampling temperature on each retry to break a degenerate loop).
 *
 * Rethrows the final error once attempts are exhausted or `shouldRetry`
 * returns `false`.
 */
export async function retry<T>(
  task: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    attempts = 3,
    baseDelayMs = 200,
    factor = 2,
    maxDelayMs = 10_000,
    jitter = 0.2,
    shouldRetry = () => true,
    onRetry,
    sleep = defaultSleep,
    random = Math.random,
  } = options;

  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await task(attempt);
    } catch (error) {
      lastError = error;
      const isLast = attempt >= attempts;
      if (isLast || !shouldRetry(error, attempt)) break;

      const delay = backoffDelay(attempt, { baseDelayMs, factor, maxDelayMs, jitter, random });
      onRetry?.(error, attempt, delay);
      await sleep(delay);
    }
  }

  throw lastError;
}

function backoffDelay(
  attempt: number,
  opts: Required<Pick<RetryOptions, 'baseDelayMs' | 'factor' | 'maxDelayMs' | 'jitter' | 'random'>>,
): number {
  const raw = opts.baseDelayMs * opts.factor ** (attempt - 1);
  const capped = Math.min(raw, opts.maxDelayMs);
  const spread = capped * opts.jitter * opts.random();
  return Math.round(capped + spread);
}
