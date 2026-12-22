import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../lib/api.js';
import { retryDashboardRequest } from '../pages/admin/retryDashboardRequest.js';

describe('admin dashboard request recovery', () => {
  it('recovers from a temporary server failure without changing the result', async () => {
    const load = vi.fn().mockRejectedValueOnce(new ApiError('Unavailable', 503)).mockResolvedValue({ totalStudents: 8 });
    const wait = vi.fn().mockResolvedValue(undefined);
    await expect(retryDashboardRequest(load, () => true, wait)).resolves.toEqual({ totalStudents: 8 });
    expect(load).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledWith(600);
  });

  it('never retries denied access or expired sessions', async () => {
    for (const status of [401, 403]) {
      const load = vi.fn().mockRejectedValue(new ApiError('Denied', status));
      await expect(retryDashboardRequest(load, () => true, vi.fn())).rejects.toMatchObject({ statusCode: status });
      expect(load).toHaveBeenCalledTimes(1);
    }
  });

  it('stops after bounded retries or when the page becomes inactive', async () => {
    const load = vi.fn().mockRejectedValue(new ApiError('Unavailable', 503));
    const wait = vi.fn().mockResolvedValue(undefined);
    await expect(retryDashboardRequest(load, () => true, wait)).rejects.toMatchObject({ statusCode: 503 });
    expect(load).toHaveBeenCalledTimes(4);
    expect(wait).toHaveBeenCalledTimes(3);

    let active = true;
    const interrupted = vi.fn().mockRejectedValue(new ApiError('Unavailable', 503));
    await expect(retryDashboardRequest(interrupted, () => active, async () => { active = false; })).rejects.toThrow('Dashboard request cancelled');
    expect(interrupted).toHaveBeenCalledTimes(1);
  });
});
