/**
 * Minimal structured logger.
 *
 * Emits one JSON object per line (the format every log aggregator can ingest)
 * with a stable shape: `ts`, `level`, `msg`, and a flattened `context`. Errors
 * are serialized to `name`/`message`/`stack` instead of becoming `{}`, which is
 * the single most common logging papercut.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export interface LoggerOptions {
  /** Minimum level to emit. Default: `info`. */
  level?: LogLevel;
  /** Fields merged into every record (e.g. `{ service: 'ingest' }`). */
  base?: Record<string, unknown>;
  /** Sink for finished lines. Default: `console.log`. */
  sink?: (line: string) => void;
  /** Clock, injectable for deterministic tests. Default: `Date.now`. */
  now?: () => number;
}

export interface Logger {
  debug(msg: string, context?: Record<string, unknown>): void;
  info(msg: string, context?: Record<string, unknown>): void;
  warn(msg: string, context?: Record<string, unknown>): void;
  error(msg: string, context?: Record<string, unknown>): void;
  /** Derive a child logger that inherits and extends the base context. */
  child(base: Record<string, unknown>): Logger;
}

/** Convert an `Error` (or anything thrown) into a JSON-friendly object. */
export function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      stack: err.stack,
      ...(err.cause !== undefined ? { cause: serializeError(err.cause) } : {}),
    };
  }
  return { value: err };
}

export function createLogger(options: LoggerOptions = {}): Logger {
  const {
    level = 'info',
    base = {},
    sink = (line) => console.log(line),
    now = () => Date.now(),
  } = options;

  const threshold = LEVEL_WEIGHT[level];

  const emit = (lvl: LogLevel, msg: string, context?: Record<string, unknown>): void => {
    if (LEVEL_WEIGHT[lvl] < threshold) return;
    const record: Record<string, unknown> = {
      ts: new Date(now()).toISOString(),
      level: lvl,
      msg,
      ...base,
      ...normalizeContext(context),
    };
    sink(JSON.stringify(record));
  };

  return {
    debug: (msg, ctx) => emit('debug', msg, ctx),
    info: (msg, ctx) => emit('info', msg, ctx),
    warn: (msg, ctx) => emit('warn', msg, ctx),
    error: (msg, ctx) => emit('error', msg, ctx),
    child: (childBase) => createLogger({ ...options, base: { ...base, ...childBase } }),
  };
}

/** Auto-serialize any `Error` values found in the top level of `context`. */
function normalizeContext(
  context?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!context) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(context)) {
    out[key] = value instanceof Error ? serializeError(value) : value;
  }
  return out;
}
