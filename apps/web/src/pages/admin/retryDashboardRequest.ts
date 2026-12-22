import { ApiError } from '../../lib/api.js';

const RETRY_DELAYS_MS = [600, 1500, 3000];

export function shouldRetryDashboardRequest(error: unknown) {
  return !(error instanceof ApiError) || error.statusCode === 429 || error.statusCode >= 500;
}

export async function retryDashboardRequest<T>(
  operation: () => Promise<T>,
  isActive: () => boolean,
  wait: (milliseconds: number) => Promise<void> = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    if (!isActive()) throw new Error('Dashboard request cancelled');
    try {
      return await operation();
    } catch (error) {
      if (!isActive() || !shouldRetryDashboardRequest(error) || attempt >= RETRY_DELAYS_MS.length) throw error;
      await wait(RETRY_DELAYS_MS[attempt]);
    }
  }
}
