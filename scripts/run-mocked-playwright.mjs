import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const mockedTestRoot = resolve(projectRoot, 'tests/mocked')
const forbidden = /\b(?:createSupabaseTestClient|signedInClient|signedInManagerClient)\s*\(|\broute\.(?:fetch|continue)\s*\(/m

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? walk(path) : path.endsWith('.js') ? [path] : []
  })
}

const unsafeFiles = walk(mockedTestRoot).filter((path) => forbidden.test(readFileSync(path, 'utf8')))
if (unsafeFiles.length) {
  console.error('Mocked suite contains live-client or network-fallback patterns:')
  for (const path of unsafeFiles) console.error(`- ${path.slice(projectRoot.length + 1)}`)
  process.exit(2)
}

const environment = { ...process.env }
delete environment.PLAYWRIGHT_LIVE_SUPABASE_OPT_IN
environment.PLAYWRIGHT_MODE = 'mocked'
environment.VITE_SUPABASE_URL = 'http://127.0.0.1:4173/__mock_supabase__'
environment.VITE_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.bW9jay1vbmx5LXNpZ25hdHVyZQ'

const cli = resolve(projectRoot, 'node_modules/@playwright/test/cli.js')
const result = spawnSync(process.execPath, [cli, 'test', '--config=playwright.config.js', ...process.argv.slice(2)], {
  cwd: projectRoot,
  env: environment,
  stdio: 'inherit',
})

if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}
process.exit(result.status ?? 1)
