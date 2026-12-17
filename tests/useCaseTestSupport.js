import { randomUUID } from 'node:crypto'
import { loadEnv } from 'vite'
import { createClient } from '@supabase/supabase-js'

const fileEnv = loadEnv('test', process.cwd(), '')

export function testEnvironment(name) {
  return process.env[name] || fileEnv[name] || ''
}

export function employeeCredentials(slot) {
  return {
    email: testEnvironment(`PLAYWRIGHT_EMPLOYEE_${slot}_EMAIL`),
    password: testEnvironment(`PLAYWRIGHT_EMPLOYEE_${slot}_PASSWORD`),
  }
}

export function managerCredentials() {
  return {
    email: testEnvironment('PLAYWRIGHT_MANAGER_EMAIL'),
    password: testEnvironment('PLAYWRIGHT_MANAGER_PASSWORD'),
  }
}

export function hasEmployeeTestAccounts() {
  const first = employeeCredentials('A')
  const second = employeeCredentials('B')
  return Boolean(first.email && first.password && second.email && second.password)
    && first.email.toLowerCase() !== second.email.toLowerCase()
}

export function hasManagerTestAccount() {
  const credentials = managerCredentials()
  return Boolean(credentials.email && credentials.password)
}

export function createSupabaseTestClient() {
  if (
    process.env.PLAYWRIGHT_MODE !== 'live'
    || process.env.PLAYWRIGHT_LIVE_SUPABASE_OPT_IN !== 'I_APPROVE_LIVE_SUPABASE_TESTS'
  ) {
    throw new Error('Direct Supabase test clients are disabled. Select the live config and explicitly opt in first.')
  }

  const url = testEnvironment('VITE_SUPABASE_URL')
  const anonKey = testEnvironment('VITE_SUPABASE_ANON_KEY')
  if (!url || !anonKey) throw new Error('Supabase test configuration is missing.')

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

export function makeTestTitle(label) {
  return `Playwright ${randomUUID()} ${label}`
}

export async function loginInBrowser(page, credentials) {
  await page.goto('/login')
  await page.getByLabel('Email address').fill(credentials.email)
  await page.getByLabel('Password', { exact: true }).fill(credentials.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.locator('.workspace-main').waitFor()
}

export function employeeTableRow(page, title) {
  const table = page.getByRole('table', { name: /Your AI use cases, newest first/ })
  return table.getByRole('row').filter({ hasText: title })
}

export function employeeMobileCard(page, title) {
  const list = page.getByRole('list', { name: 'My use cases' })
  return list.getByRole('listitem').filter({ hasText: title })
}

export async function signedInClient(slot) {
  const credentials = employeeCredentials(slot)
  const client = createSupabaseTestClient()
  const { data, error } = await client.auth.signInWithPassword(credentials)
  if (error) throw new Error('Could not sign in to the dedicated Playwright employee account.')
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single()
  if (profileError || profile?.role !== 'employee') {
    await client.auth.signOut()
    throw new Error('Playwright ownership accounts must have the employee role.')
  }
  return { client, userId: data.user.id }
}

export async function signedInManagerClient() {
  const credentials = managerCredentials()
  const client = createSupabaseTestClient()
  const { data, error } = await client.auth.signInWithPassword(credentials)
  if (error) throw new Error('Could not sign in to the dedicated Playwright manager account.')
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('id, full_name, department_id, role')
    .eq('id', data.user.id)
    .single()
  if (profileError || !profile) {
    await client.auth.signOut()
    throw new Error('Could not verify the dedicated Playwright manager profile.')
  }
  return { client, userId: data.user.id, profile }
}

export async function cleanupTestCases(client, userId, titles) {
  if (!titles.length) return
  const { data, error } = await client
    .from('use_cases')
    .select('id')
    .eq('user_id', userId)
    .in('title', titles)

  if (error) throw new Error('Could not find this run\'s test records for cleanup.')
  const ids = (data ?? []).map((row) => row.id)
  if (!ids.length) return

  const { data: deletedRows, error: deleteError } = await client
    .from('use_cases')
    .delete()
    .eq('user_id', userId)
    .in('id', ids)
    .select('id')

  if (deleteError) throw new Error('Could not clean up this run\'s test records.')
  const deletedIds = new Set((deletedRows ?? []).map((row) => row.id))
  if (ids.some((id) => !deletedIds.has(id))) {
    throw new Error('Supabase did not confirm deletion of every test record.')
  }

  const { data: remainingRows, error: verifyError } = await client
    .from('use_cases')
    .select('id')
    .eq('user_id', userId)
    .in('id', ids)

  if (verifyError) throw new Error('Could not verify test-record cleanup.')
  if ((remainingRows ?? []).length > 0) throw new Error('Test records remain after cleanup.')
}

export async function getOwnUseCase(client, userId, title) {
  const { data, error } = await client
    .from('use_cases')
    .select('id, user_id, title, status, manager_comment')
    .eq('user_id', userId)
    .eq('title', title)
    .single()

  if (error) throw new Error('Could not find the use case created by this test.')
  return data
}
