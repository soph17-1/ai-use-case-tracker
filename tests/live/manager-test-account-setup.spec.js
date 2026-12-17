import { expect, test } from '@playwright/test'
import {
  createSupabaseTestClient,
  hasManagerTestAccount,
  managerCredentials,
} from '../useCaseTestSupport.js'

test.skip(!hasManagerTestAccount(), 'Set the dedicated manager test credentials in ignored local .env first.')

test('one-time setup: signs up the dedicated test manager as an employee', async ({ page }) => {
  const credentials = managerCredentials()
  const client = createSupabaseTestClient()
  const existingSignIn = await client.auth.signInWithPassword(credentials)
  if (!existingSignIn.error) {
    await client.auth.signOut()
    test.skip(true, 'The dedicated account already exists; setup will not attempt to create it again.')
  }

  const signupResponsePromise = page.waitForResponse((response) => (
    response.url().includes('/auth/v1/signup') && response.request().method() === 'POST'
  ))

  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Test Manager')
  await page.getByLabel('Email address').fill(credentials.email)
  await page.getByLabel('Password', { exact: true }).fill(credentials.password)
  await page.getByLabel('Department').selectOption({ label: 'IT' })
  await page.getByRole('button', { name: 'Create account' }).click()

  const signupResponse = await signupResponsePromise
  const signupResult = await signupResponse.json()
  const duplicateEmail = signupResult.code === 'email_exists'
    || signupResult.code === 'user_already_exists'
    || signupResult.msg === 'User already registered'
    || signupResult.message === 'User already registered'
    || signupResult.user?.identities?.length === 0

  if (duplicateEmail) {
    throw new Error('The requested test email is already registered. Account creation stopped.')
  }
  if (!signupResponse.ok() || !signupResult.user?.id) {
    throw new Error('Supabase signup did not create the dedicated test account. No account credentials were reported.')
  }

  await expect(page).toHaveURL(/\/employee$/)
  try {
    const { data: session, error: signInError } = await client.auth.signInWithPassword(credentials)
    if (signInError || session.user.id !== signupResult.user.id) {
      throw new Error('The new test account could not be verified through Supabase Auth.')
    }

    const { data: profile, error: profileError } = await client
      .from('profiles')
      .select('id, full_name, department_id, role')
      .eq('id', session.user.id)
      .single()
    if (profileError || !profile) throw new Error('The new test profile could not be verified.')

    const { data: department, error: departmentError } = await client
      .from('departments')
      .select('name')
      .eq('id', profile.department_id)
      .single()
    if (departmentError) throw new Error('The new test profile department could not be verified.')

    expect(profile.full_name).toBe('Test Manager')
    expect(department.name).toBe('IT')
    expect(profile.role).toBe('employee')
    console.info(`MANAGER_TEST_ACCOUNT_CREATED email=${credentials.email} profile_id=${profile.id} role=${profile.role}`)
  } finally {
    await client.auth.signOut()
  }
})
