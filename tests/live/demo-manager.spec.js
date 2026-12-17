import { expect, test } from '@playwright/test'
import { loginInBrowser, testEnvironment } from '../useCaseTestSupport.js'

const demoCredentials = {
  email: testEnvironment('DEMO_MANAGER_EMAIL'),
  password: testEnvironment('DEMO_MANAGER_PASSWORD'),
}
const hasDemoCredentials = Boolean(demoCredentials.email && demoCredentials.password)
const repositoryUrl = 'https://github.com/soph17-1/ai-use-case-tracker'

test.skip(!hasDemoCredentials, 'Dedicated public demo credentials are not configured in ignored local .env.')

test('shows copyable public demo credentials and supports the manager workflow', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/login')

  const credentialsPanel = page.getByRole('region', { name: 'Public demo manager credentials' })
  const displayedCredentials = await credentialsPanel.locator('.demo-credentials__value').allTextContents()
  if (displayedCredentials[0] !== demoCredentials.email || displayedCredentials[1] !== demoCredentials.password) {
    throw new Error('The public credential panel does not match the dedicated demo account.')
  }

  await credentialsPanel.getByRole('button', { name: 'Copy demo email' }).click()
  const copiedEmail = await page.evaluate(() => navigator.clipboard.readText())
  if (copiedEmail !== demoCredentials.email) throw new Error('The demo email copy action returned the wrong value.')
  await expect(credentialsPanel.getByRole('status')).toHaveText('Email copied.')

  await credentialsPanel.getByRole('button', { name: 'Copy demo password' }).click()
  const copiedPassword = await page.evaluate(() => navigator.clipboard.readText())
  if (copiedPassword !== demoCredentials.password) throw new Error('The demo password copy action returned the wrong value.')
  await expect(credentialsPanel.getByRole('status')).toHaveText('Password copied.')

  await loginInBrowser(page, demoCredentials)
  await expect(page.locator('.workspace-account__role')).toHaveText('manager')

  const repositoryLink = page.getByRole('contentinfo').getByRole('link', { name: 'AI Use-Case Tracker on GitHub' })
  if (await repositoryLink.getAttribute('href') !== repositoryUrl) throw new Error('The authenticated GitHub footer link target is incorrect.')

  await page.getByRole('link', { name: 'Manager Review' }).click()
  await expect(page.getByRole('heading', { name: 'Manager Review' })).toBeVisible()
  await page.getByRole('link', { name: 'Manager Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Manager Dashboard' })).toBeVisible()
  await page.locator('.dashboard-report, .dashboard-error').waitFor()
  if (await page.locator('.dashboard-error').count()) throw new Error('The demo manager dashboard did not load successfully.')
  await expect(page.locator('.dashboard-metric--lead .dashboard-metric__value')).toBeVisible()
})

test('public credential panel reflows on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')
  await expect(page.getByRole('region', { name: 'Public demo manager credentials' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy demo email' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy demo password' })).toBeVisible()
  const width = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }))
  if (width.document > width.viewport) throw new Error('Public credential panel causes horizontal overflow on mobile.')
})
