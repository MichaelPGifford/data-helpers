import { describe, expect, it } from 'vitest';
import { createLogger, serializeError } from '../src/logger.js';

function capture() {
  const lines: string[] = [];
  const logger = createLogger({
    level: 'debug',
    base: { service: 'test' },
    sink: (line) => lines.push(line),
    now: () => 0,
  });
  return { logger, records: () => lines.map((l) => JSON.parse(l)) };
}

describe('createLogger', () => {
  it('emits a stable JSON shape', () => {
    const { logger, records } = capture();
    logger.info('hello', { userId: 7 });
    expect(records()[0]).toEqual({
      ts: '1970-01-01T00:00:00.000Z',
      level: 'info',
      msg: 'hello',
      service: 'test',
      userId: 7,
    });
  });

  it('respects the minimum level', () => {
    const lines: string[] = [];
    const logger = createLogger({ level: 'warn', sink: (l) => lines.push(l) });
    logger.info('skip');
    logger.warn('keep');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '{}').msg).toBe('keep');
  });

  it('serializes Error context instead of emitting {}', () => {
    const { logger, records } = capture();
    logger.error('boom', { err: new Error('kaboom') });
    const err = records()[0].err;
    expect(err.name).toBe('Error');
    expect(err.message).toBe('kaboom');
    expect(typeof err.stack).toBe('string');
  });

  it('child loggers inherit and extend base context', () => {
    const { logger, records } = capture();
    logger.child({ requestId: 'abc' }).info('scoped');
    expect(records()[0]).toMatchObject({ service: 'test', requestId: 'abc', msg: 'scoped' });
  });
});

describe('serializeError', () => {
  it('captures the error cause chain', () => {
    const err = new Error('outer', { cause: new Error('inner') });
    const out = serializeError(err) as { cause: { message: string } };
    expect(out.cause.message).toBe('inner');
  });

  it('wraps non-error throws', () => {
    expect(serializeError('plain string')).toEqual({ value: 'plain string' });
  });
});
