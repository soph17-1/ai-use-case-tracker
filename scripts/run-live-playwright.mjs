import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const optIn = 'I_APPROVE_LIVE_SUPABASE_TESTS'
if (process.env.PLAYWRIGHT_LIVE_SUPABASE_OPT_IN !== optIn) {
  console.error(`Live Playwright tests were not started. Explicitly set PLAYWRIGHT_LIVE_SUPABASE_OPT_IN=${optIn} in the command environment after user approval.`)
  process.exit(2)
}

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const environment = { ...process.env, PLAYWRIGHT_MODE: 'live' }
const cli = resolve(projectRoot, 'node_modules/@playwright/test/cli.js')
const result = spawnSync(process.execPath, [cli, 'test', '--config=playwright.live.config.js', ...process.argv.slice(2)], {
  cwd: projectRoot,
  env: environment,
  stdio: 'inherit',
})

if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}
process.exit(result.status ?? 1)
