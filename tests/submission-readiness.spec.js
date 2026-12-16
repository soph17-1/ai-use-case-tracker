import { expect, test } from '@playwright/test'
import { createMockSupabaseState, installMockSupabase, mockEmployees } from './mockSupabase.js'
import { loginInBrowser } from './useCaseTestSupport.js'

const repositoryUrl = 'https://github.com/soph17-1/ai-use-case-tracker'

test('repository footer link is available on public authentication pages', async ({ page }) => {
  for (const path of ['/login', '/signup']) {
    await page.goto(path)
    const repositoryLink = page.getByRole('contentinfo').getByRole('link', { name: 'AI Use-Case Tracker on GitHub' })
    await expect(repositoryLink).toHaveAttribute('href', repositoryUrl)
    await expect(repositoryLink).toBeVisible()
  }
})

test('repository footer link remains available in the authenticated employee workspace', async ({ page }) => {
  await installMockSupabase(page, createMockSupabaseState())
  await loginInBrowser(page, mockEmployees.A)
  const repositoryLink = page.getByRole('contentinfo').getByRole('link', { name: 'AI Use-Case Tracker on GitHub' })
  await expect(repositoryLink).toHaveAttribute('href', repositoryUrl)
  await expect(repositoryLink).toBeVisible()
})

test('repository footer link remains available in the authenticated manager workspace', async ({ page }) => {
  await installMockSupabase(page, createMockSupabaseState())
  await loginInBrowser(page, mockEmployees.M)
  const repositoryLink = page.getByRole('contentinfo').getByRole('link', { name: 'AI Use-Case Tracker on GitHub' })
  await expect(repositoryLink).toHaveAttribute('href', repositoryUrl)
  await expect(repositoryLink).toBeVisible()
})
