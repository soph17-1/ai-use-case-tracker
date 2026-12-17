import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
  import assert from 'node:assert/strict'
  import { createSupabaseTestClient } from './tests/useCaseTestSupport.js'
  assert.throws(() => createSupabaseTestClient(), /Direct Supabase test clients are disabled/)
`], {
  cwd: projectRoot,
  env: { ...process.env, PLAYWRIGHT_MODE: 'mocked', PLAYWRIGHT_LIVE_SUPABASE_OPT_IN: '' },
  encoding: 'utf8',
})

if (result.error) throw result.error
if (result.status !== 0) {
  process.stderr.write(result.stderr || '')
  process.exit(result.status ?? 1)
}

assert.equal(result.stdout, '')
console.log('Direct Supabase test-client creation is rejected in mocked mode.')
