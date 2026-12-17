import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from './fixtures.js'
import { createMockSupabaseState, installMockSupabase, mockEmployees } from '../mockSupabase.js'
import { loginInBrowser } from '../useCaseTestSupport.js'

const screenshotDirectory = path.resolve('artifacts/auth-redesign')
mkdirSync(screenshotDirectory, { recursive: true })

async function capture(page, filename) {
  await page.screenshot({ path: path.join(screenshotDirectory, filename), fullPage: true })
}

async function captureResponsive(page, filename) {
  for (const [width, height] of [[1440, 900], [820, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await capture(page, `${filename}-${width}.png`)
  }
}

test('login shows the redesigned form, public demo credentials, and working copy feedback', async ({ page }) => {
  const state = createMockSupabaseState()
  await installMockSupabase(page, state)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    window.__clipboardValue = ''
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (value) => { window.__clipboardValue = value } },
    })
  })
  await page.goto('/login')

  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await expect(page.getByLabel('Email address')).toBeVisible()
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible()
  await expect(page.getByText('Public Demo Manager credentials')).toBeVisible()
  await expect(page.getByText(/These credentials are public.*manager features/i)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/signup')
  const footerBox = await page.getByRole('contentinfo').boundingBox()
  expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(900)

  const credentialValue = page.locator('.demo-credentials__row').filter({ hasText: 'Password' }).locator('.demo-credentials__value')
  const displayedPassword = await credentialValue.innerText()
  await page.getByRole('button', { name: 'Copy demo password' }).click()
  await expect(page.getByRole('status')).toContainText('Password copied.')
  expect(await page.evaluate(() => window.__clipboardValue)).toBe(displayedPassword)
  await capture(page, 'login-1440.png')
})

test('login validation and mocked credential errors remain clear and recoverable', async ({ page }) => {
  await installMockSupabase(page, createMockSupabaseState())
  await page.goto('/login')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Enter your email address.')).toBeVisible()
  await expect(page.getByText('Enter your password.')).toBeVisible()
  await captureResponsive(page, 'login-validation')

  await page.getByLabel('Email address').fill('nobody@example.test')
  await page.getByLabel('Password', { exact: true }).fill('invalid-mock-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('We couldn’t sign you in.')
  await captureResponsive(page, 'login-error')
})

test('signup presents required fields and validates them without role selection', async ({ page }) => {
  await installMockSupabase(page, createMockSupabaseState())
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/signup')

  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  for (const label of ['Full name', 'Email address', 'Department', 'Password']) {
    await expect(page.getByLabel(label, { exact: true })).toBeVisible()
  }
  const footerBox = await page.getByRole('contentinfo').boundingBox()
  expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(900)
  await expect(page.getByLabel(/role/i)).toHaveCount(0)
  await expect(page.getByText('Every new account starts with employee access.')).toBeVisible()
  await capture(page, 'signup-1440.png')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Enter your full name.')).toBeVisible()
  await expect(page.getByText('Enter your email address.')).toBeVisible()
  await expect(page.getByText('Choose a department from the list.')).toBeVisible()
  await expect(page.getByText('Enter a password.')).toBeVisible()
  await captureResponsive(page, 'signup-validation')
})

test('signup shows loading then populated department options', async ({ page }) => {
  const state = createMockSupabaseState()
  state.departmentReadDelayMs = 1800
  await installMockSupabase(page, state)
  await page.goto('/signup')
  await expect(page.getByRole('status')).toContainText('Loading departments…')
  await captureResponsive(page, 'signup-department-loading')
  await expect(page.getByLabel('Department', { exact: true })).toBeEnabled()
  await expect(page.getByLabel('Department', { exact: true })).toContainText('Finance')
  await capture(page, 'signup-department-loaded.png')
})

test('signup department error can retry and an empty department list remains explained', async ({ page }) => {
  const state = createMockSupabaseState()
  state.failDepartmentReads = true
  await installMockSupabase(page, state)
  await page.goto('/signup')
  await expect(page.getByRole('alert')).toContainText('Departments couldn’t be loaded.')
  await captureResponsive(page, 'signup-department-error')
  state.failDepartmentReads = false
  await page.getByRole('button', { name: 'Retry loading departments' }).click()
  await expect(page.getByLabel('Department', { exact: true })).toContainText('Finance')

  state.departments = []
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('No departments are available.')
  await captureResponsive(page, 'signup-department-empty')
})

test('signup submission failures preserve values and show a retryable error', async ({ page }) => {
  const state = createMockSupabaseState()
  state.failNextSignup = true
  await installMockSupabase(page, state)
  await page.goto('/signup')
  await page.getByLabel('Full name', { exact: true }).fill('Mock Employee')
  await page.getByLabel('Email address', { exact: true }).fill('new.employee@example.test')
  await page.getByLabel('Department', { exact: true }).selectOption({ label: 'Finance' })
  await page.getByLabel('Password', { exact: true }).fill('mock-only-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('We couldn’t create your account')
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Mock Employee')
  await expect(page.getByLabel('Email address', { exact: true })).toHaveValue('new.employee@example.test')
  await captureResponsive(page, 'signup-error')
})

test('access denied offers the existing employee workspace route', async ({ page }) => {
  await installMockSupabase(page, createMockSupabaseState())
  await loginInBrowser(page, mockEmployees.A)
  await page.goto('/access-denied')
  await expect(page.getByRole('heading', { name: 'Manager access is required' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to employee workspace' })).toHaveAttribute('href', '/employee')
  await captureResponsive(page, 'access-denied')
})

test('recovery explains the no-session state and links to sign in', async ({ page }) => {
  await installMockSupabase(page, createMockSupabaseState())
  await page.goto('/recovery')
  await expect(page.getByRole('heading', { name: 'No active session.' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute('href', '/login')
  await captureResponsive(page, 'recovery')
})

test('authentication forms expose a visible keyboard focus order', async ({ page }) => {
  await installMockSupabase(page, createMockSupabaseState())
  await page.goto('/login')
  await page.keyboard.press('Tab')
  await expect(page.locator('.auth-layout__brand-row a')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Email address')).toBeFocused()
  expect(await page.getByLabel('Email address').evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none')

  await page.goto('/signup')
  await page.locator('.auth-layout__brand-row a').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Full name', { exact: true })).toBeFocused()
})

test('authentication pages reflow without horizontal overflow at desktop, tablet, and mobile widths', async ({ page }) => {
  const state = createMockSupabaseState()
  await installMockSupabase(page, state)
  for (const [width, height] of [[1440, 900], [820, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    for (const route of ['/login', '/signup']) {
      await page.goto(route)
      await expect(page.locator('.auth-layout')).toBeVisible()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflow, `${route} should not overflow at ${width}px`).toBe(false)
      if (route === '/login') {
        await expect(page.getByText('Public Demo Manager credentials')).toBeVisible()
        await expect(page.locator('.demo-credentials__value').last()).toBeVisible()
      }
      await capture(page, `${route.slice(1)}-${width}.png`)
    }
  }

  for (const [width, height] of [[1440, 900], [820, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/recovery')
    await expect(page.getByRole('heading', { name: 'No active session.' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)
    await capture(page, `recovery-${width}.png`)
  }

  await loginInBrowser(page, mockEmployees.A)
  for (const [width, height] of [[1440, 900], [820, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/access-denied')
    await expect(page.getByRole('heading', { name: 'Manager access is required' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false)
    await capture(page, `access-denied-${width}.png`)
  }
})
