import { defineConfig, devices } from '@playwright/test';

const url = process.env.E2E_BASE_URL ?? 'http://localhost:3100';
const writes = process.env.E2E_ALLOW_WRITES === '1';
if (writes && new URL(url).hostname === 'agentic-iq-beta.vercel.app') {
  throw new Error('Assessment-writing tests require an isolated test deployment');
}

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  workers: 1,
  use: {
    ...devices['Desktop Chrome'],
    ...(process.env.E2E_BROWSER_CHANNEL ? { channel: process.env.E2E_BROWSER_CHANNEL } : {}),
    baseURL: url,
  },
  webServer: process.env.E2E_BASE_URL ? undefined : [
    ...(process.env.E2E_MOCK_GROQ === '1' ? [{
      command: 'node tests/e2e/mock-groq.mjs',
      url: 'http://localhost:3101/health',
      timeout: 30_000,
    }] : []),
    {
      command: 'npm run start -- --hostname localhost --port 3100',
      url: url + '/login',
      timeout: 45_000,
      ...(process.env.E2E_MOCK_GROQ === '1' ? {
        env: { GROQ_API_KEY: 'playwright-local-fixture', GROQ_BASE_URL: 'http://localhost:3101' },
      } : {}),
    },
  ],
});
