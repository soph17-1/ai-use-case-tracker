import { defineConfig } from '@playwright/test'

if (process.env.PLAYWRIGHT_LIVE_SUPABASE_OPT_IN !== 'I_APPROVE_LIVE_SUPABASE_TESTS') {
  throw new Error('Live Playwright configuration requires PLAYWRIGHT_LIVE_SUPABASE_OPT_IN=I_APPROVE_LIVE_SUPABASE_TESTS in the process environment.')
}

export default defineConfig({
  testDir: './tests/live',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    screenshot: 'off',
    trace: 'off',
    video: 'off',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
