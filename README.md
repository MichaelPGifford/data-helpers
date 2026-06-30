# data-helpers

Small, dependency-free TypeScript helpers for cleaning and reshaping messy data
feeds. Extracted and genericized from data-ingestion work — date normalization,
null/empty pruning, structured logging, resilient async retries, and safe JSON
parsing. No runtime dependencies; every module is independent and tree-shakeable.

## Why

Ingest code spends most of its lines defending against the same handful of
problems: feeds that can't agree on a date format, payloads full of `null`s you
don't want to persist, the occasional malformed record that shouldn't crash a
batch, transient I/O that just needs one more try, and errors that serialize to
`{}` in your logs. These are the boring, reusable parts of that defense.

## Install

```bash
npm install @mpg/data-helpers
```

## Usage

### Date normalization

Coerce ISO strings, epoch seconds, epoch milliseconds, and `Date` objects into
one canonical form. Unparseable input returns `null` rather than `Invalid Date`.

```ts
import { toIso, toIsoDate } from '@mpg/data-helpers';

toIso('2026-06-30T12:00:00Z'); // "2026-06-30T12:00:00.000Z"
toIso(1735786800);             // epoch seconds -> "2025-01-02T03:00:00.000Z"
toIso(1735786800000);          // epoch millis  -> "2025-01-02T03:00:00.000Z"
toIsoDate('2026-06-30T23:59:59Z'); // "2026-06-30"
toIso('garbage');              // null
```

### Pruning null / empty values

```ts
import { prune, coalesce, isPresent } from '@mpg/data-helpers';

prune({ a: 1, b: null, c: undefined });           // { a: 1 }
prune({ a: '', b: [], c: {} }, { dropEmpty: true }); // {}
prune([1, null, 2, undefined, 3]);                 // [1, 2, 3]

// First non-empty wins — the classic "detailed source, fall back to summary".
coalesce(null, '', detail.name, summary.name);

// Type-narrowing filter.
const names: string[] = rows.map((r) => r.name).filter(isPresent);
```

### Resilient retries

A primary attempt plus a few backoff-spaced fallbacks, retrying only failures
you decide are transient. The task receives the attempt number so callers can
escalate per attempt.

```ts
import { retry } from '@mpg/data-helpers';

const data = await retry(
  async (attempt) => fetchFeed(url, { timeoutMs: 2000 * attempt }),
  {
    attempts: 4,
    baseDelayMs: 250,
    shouldRetry: (err) => isTransient(err), // 5xx / network, not 4xx
    onRetry: (err, attempt, delay) =>
      log.warn('retrying', { attempt, delay, err }),
  },
);
```

### Structured logging

One JSON object per line, with `Error`s serialized to `name`/`message`/`stack`
(plus the `cause` chain) instead of becoming `{}`.

```ts
import { createLogger } from '@mpg/data-helpers';

const log = createLogger({ level: 'info', base: { service: 'ingest' } });
log.info('batch complete', { rows: 1240, ms: 318 });
log.error('record failed', { recordId, err });

const reqLog = log.child({ requestId }); // inherits base context
```

### Safe JSON + caching

```ts
import { safeJsonParse, jsonOr, cached } from '@mpg/data-helpers';

const result = safeJsonParse(line);
if (result.ok) ingest(result.value);   // never throws on a bad record

const config = jsonOr(raw, defaultConfig);

// Memoize an expensive producer behind any key-value store (Map, Redis, fs...).
const { value, hit } = await cached(store, place_id, () => expensiveParse(place_id));
```

## Development

```bash
npm install
npm test          # vitest
npm run typecheck # tsc --noEmit
npm run lint      # eslint
npm run build     # emit dist/
```

## License

MIT © Michael Gifford
