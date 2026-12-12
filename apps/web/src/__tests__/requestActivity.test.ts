import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api.js';
import { beginRequest, getActiveRequestCount, subscribeToRequests } from '../lib/requestActivity.js';

afterEach(() => vi.unstubAllGlobals());

describe('shared request loading state', () => {
  it('remains active until overlapping requests all finish', () => {
    const changes: number[] = [];
    const unsubscribe = subscribeToRequests(() => changes.push(getActiveRequestCount()));
    const finishFirst = beginRequest();
    const finishSecond = beginRequest();
    finishFirst();
    expect(getActiveRequestCount()).toBe(1);
    finishSecond();
    finishSecond();
    unsubscribe();
    expect(changes).toEqual([1, 2, 1, 0]);
  });

  it('clears the loading state after an API failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network unavailable')));
    await expect(api.get('/health')).rejects.toThrow('Network unavailable');
    expect(getActiveRequestCount()).toBe(0);
  });
});
