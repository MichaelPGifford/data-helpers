import { describe, expect, it, vi } from 'vitest';
import { retry } from '../src/retry.js';

const noSleep = () => Promise.resolve();
const fixedRandom = () => 0; // deterministic: removes jitter

describe('retry', () => {
  it('returns immediately on first success', async () => {
    const task = vi.fn().mockResolvedValue('ok');
    const result = await retry(task, { sleep: noSleep, random: fixedRandom });
    expect(result).toBe('ok');
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('retries until success and reports the attempt number', async () => {
    const seen: number[] = [];
    const task = vi.fn(async (attempt: number) => {
      seen.push(attempt);
      if (attempt < 3) throw new Error('transient');
      return 'recovered';
    });
    const result = await retry(task, { attempts: 3, sleep: noSleep, random: fixedRandom });
    expect(result).toBe('recovered');
    expect(seen).toEqual([1, 2, 3]);
  });

  it('rethrows after exhausting attempts', async () => {
    const task = vi.fn().mockRejectedValue(new Error('always'));
    await expect(
      retry(task, { attempts: 2, sleep: noSleep, random: fixedRandom }),
    ).rejects.toThrow('always');
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('fails fast when shouldRetry returns false', async () => {
    const task = vi.fn().mockRejectedValue(new Error('fatal'));
    await expect(
      retry(task, { attempts: 5, sleep: noSleep, shouldRetry: () => false }),
    ).rejects.toThrow('fatal');
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('applies exponential backoff delays', async () => {
    const delays: number[] = [];
    const task = vi.fn().mockRejectedValue(new Error('x'));
    await expect(
      retry(task, {
        attempts: 4,
        baseDelayMs: 100,
        factor: 2,
        jitter: 0,
        random: fixedRandom,
        sleep: async (ms) => {
          delays.push(ms);
        },
        onRetry: () => {},
      }),
    ).rejects.toThrow('x');
    expect(delays).toEqual([100, 200, 400]);
  });
});
