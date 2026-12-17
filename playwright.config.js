import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/mocked',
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
    launchOptions: {
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
    },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      PLAYWRIGHT_MODE: 'mocked',
      PLAYWRIGHT_LIVE_SUPABASE_OPT_IN: '',
      VITE_SUPABASE_URL: 'http://127.0.0.1:4173/__mock_supabase__',
      VITE_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.bW9jay1vbmx5LXNpZ25hdHVyZQ',
    },
  },
})
