import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  ['127.0.0.1', undefined, true],
  ['localhost', undefined, true],
  ['127.0.0.1', '1', false],
  ['[::1]', '1', false],
  ['mysql.example.com', '1', true]
] as const)('checks host %s with VERCEL=%s', async (host, vercel, valid) => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('VERCEL', vercel);
  vi.stubEnv('DATABASE_URL', `mysql://test@${host}/db`);
  vi.stubEnv('SESSION_SECRET', 's'.repeat(40));
  vi.stubEnv('COOKIE_SECRET', 'c'.repeat(40));
  vi.stubEnv('FRONTEND_URL', 'https://frontend.example.com');
  const { env, productionConfigProblems } = await import('../config/env.js');
  expect(env.isSandbox).toBe(false);
  expect(productionConfigProblems.length === 0).toBe(valid);
});
