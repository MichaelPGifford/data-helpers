/**
 * @mpg/data-helpers
 *
 * Small, dependency-free TypeScript helpers for cleaning and reshaping messy
 * data feeds. Each module is independent and tree-shakeable.
 */

export { toDate, toIso, toIsoDate, type DateLike } from './dates.js';
export {
  prune,
  isPresent,
  isPlainObject,
  coalesce,
  type PruneOptions,
} from './objects.js';
export {
  createLogger,
  serializeError,
  type Logger,
  type LoggerOptions,
  type LogLevel,
} from './logger.js';
export { retry, type RetryOptions } from './retry.js';
export {
  safeJsonParse,
  jsonOr,
  cached,
  type ParseResult,
  type KeyValueStore,
} from './json.js';
