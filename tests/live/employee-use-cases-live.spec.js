import { expect, test } from '@playwright/test'
import { cleanupTestCases, employeeCredentials, hasEmployeeTestAccounts, loginInBrowser, makeTestTitle, signedInClient, getOwnUseCase } from '../useCaseTestSupport.js'

test.describe('employee use-case flows with isolated Supabase accounts', () => {
  test.skip(!hasEmployeeTestAccounts(), 'Dedicated employee A and B test accounts are not configured.')

  test('creates, edits, and confirms deletion; failed writes preserve data and input', async ({ browser, page }) => {
    const initialTitle = makeTestTitle('crud')
    const editedTitle = `${initialTitle} edited`
    const zeroTitle = makeTestTitle('zero-hours')
    const trackedTitles = [initialTitle, editedTitle, zeroTitle]
    const { client, userId } = await signedInClient('A')

    try {
      await loginInBrowser(page, employeeCredentials('A'))
      await page.getByRole('button', { name: 'Add a use case' }).first().click()
      await fillUseCaseForm(page, initialTitle, '0.75')

      await page.route('**/rest/v1/use_cases**', async (route) => {
        if (route.request().method() === 'POST') {
          await route.fulfill({
            status: 403,
            contentType: 'application/json',
            body: JSON.stringify({ code: '42501', message: 'Test submission denied', details: null, hint: null }),
          })
          return
        }
        await route.continue()
      })
      await page.getByRole('button', { name: 'Save use case' }).click()
      await expect(page.getByRole('alert')).toContainText('database permissions')
      await expect(page.getByLabel('Title (required)')).toHaveValue(initialTitle)
      await expect(page.getByRole('spinbutton', { name: 'Hours saved per week' })).toHaveValue('0.75')
      await page.unroute('**/rest/v1/use_cases**')

      await page.getByRole('button', { name: 'Save use case' }).click()
      await expect(page.getByText(initialTitle, { exact: true })).toBeVisible()
      const created = await getOwnUseCase(client, userId, initialTitle)
      expect(created.status).toBe('Idea')

      const entry = page.locator('.use-case-entry').filter({ hasText: initialTitle })
      await expect(entry.locator('.use-case-entry__feedback')).toHaveText('—')
      await entry.getByRole('button', { name: 'Edit use case' }).click()
      await page.getByLabel('Title (required)').fill(editedTitle)
      await page.getByLabel('Problem it solves (required)').fill('Updated problem statement.')
      await page.getByRole('spinbutton', { name: 'Hours saved per week' }).fill('1.25')

      await page.route('**/rest/v1/use_cases**', async (route) => {
        if (route.request().method() === 'PATCH') {
          await route.fulfill({
            status: 403,
            contentType: 'application/json',
            body: JSON.stringify({ code: '42501', message: 'Test update denied', details: null, hint: null }),
          })
          return
        }
        await route.continue()
      })
      await page.getByRole('button', { name: 'Save changes' }).click()
      await expect(page.getByRole('alert')).toContainText('database permissions')
      await expect(page.getByLabel('Title (required)')).toHaveValue(editedTitle)
      await expect(page.getByRole('spinbutton', { name: 'Hours saved per week' })).toHaveValue('1.25')
      await page.unroute('**/rest/v1/use_cases**')

      await page.getByRole('button', { name: 'Save changes' }).click()
      await expect(page.getByText(editedTitle, { exact: true })).toBeVisible()
      const edited = await getOwnUseCase(client, userId, editedTitle)
      expect(edited.status).toBe('Idea')

      await page.getByRole('button', { name: 'Add a use case' }).first().click()
      await fillUseCaseForm(page, zeroTitle, '0')
      await page.getByRole('button', { name: 'Save use case' }).click()
      await expect(page.getByText(zeroTitle, { exact: true })).toBeVisible()
      await expect(page.locator('.use-case-list__item').first()).toContainText(zeroTitle)

      const editedEntry = page.locator('.use-case-entry').filter({ hasText: editedTitle })
      await editedEntry.getByRole('button', { name: 'Delete use case' }).click()
      await expect(editedEntry.locator('.use-case-delete-confirmation').first()).toContainText('Permanently delete')
      await editedEntry.getByRole('button', { name: 'Keep use case' }).click()
      await expect(page.getByText(editedTitle, { exact: true })).toBeVisible()

      await editedEntry.getByRole('button', { name: 'Delete use case' }).click()
      await page.route('**/rest/v1/use_cases**', async (route) => {
        if (route.request().method() === 'DELETE') {
          await route.fulfill({
            status: 403,
            contentType: 'application/json',
            body: JSON.stringify({ code: '42501', message: 'Test delete denied', details: null, hint: null }),
          })
          return
        }
        await route.continue()
      })
      await editedEntry.getByRole('button', { name: 'Delete permanently' }).click()
      await expect(editedEntry.getByRole('alert')).toContainText('not deleted')
      await expect(page.getByText(editedTitle, { exact: true })).toBeVisible()
      await page.unroute('**/rest/v1/use_cases**')

      await editedEntry.getByRole('button', { name: 'Delete permanently' }).click()
      await expect(page.getByText(editedTitle, { exact: true })).toHaveCount(0)
    } finally {
      await cleanupTestCases(client, userId, trackedTitles)
      await client.auth.signOut()
    }
  })

  test('isolates two employee identities and rejects protected-field changes', async ({ browser, page }) => {
    const title = makeTestTitle('ownership')
    const { client: ownerClient, userId: ownerId } = await signedInClient('A')
    const { client: otherClient, userId: otherId } = await signedInClient('B')
    const otherContext = await browser.newContext()
    const otherPage = await otherContext.newPage()

    try {
      await loginInBrowser(page, employeeCredentials('A'))
      await page.getByRole('button', { name: 'Add a use case' }).first().click()
      await fillUseCaseForm(page, title, '0.5')
      await page.getByRole('button', { name: 'Save use case' }).click()
      await expect(page.getByText(title, { exact: true })).toBeVisible()
      const record = await getOwnUseCase(ownerClient, ownerId, title)
      expect(record.status).toBe('Idea')

      await loginInBrowser(otherPage, employeeCredentials('B'))
      await expect(otherPage.getByText(title, { exact: true })).toHaveCount(0)
      const hiddenRecord = await otherClient
        .from('use_cases')
        .select('id')
        .eq('id', record.id)
      expect(hiddenRecord.error).toBeNull()
      expect(hiddenRecord.data).toEqual([])

      const statusAttempt = await ownerClient
        .from('use_cases')
        .update({ status: 'Rejected' })
        .eq('id', record.id)
        .eq('user_id', ownerId)
        .select('id')
      expect(statusAttempt.error).not.toBeNull()

      const commentAttempt = await ownerClient
        .from('use_cases')
        .update({ manager_comment: 'Employee must not set this.' })
        .eq('id', record.id)
        .eq('user_id', ownerId)
        .select('id')
      expect(commentAttempt.error).not.toBeNull()

      const unchanged = await ownerClient
        .from('use_cases')
        .select('status, manager_comment')
        .eq('id', record.id)
        .single()
      expect(unchanged.data).toEqual({ status: 'Idea', manager_comment: null })
      expect(otherId).not.toBe(ownerId)
    } finally {
      await cleanupTestCases(ownerClient, ownerId, [title])
      await ownerClient.auth.signOut()
      await otherClient.auth.signOut()
      await otherContext.close()
    }
  })

  test('shows manager feedback as read-only employee information', async ({ page }) => {
    const title = makeTestTitle('feedback')
    const feedback = 'Reviewed in the Playwright response fixture.'
    const { client, userId } = await signedInClient('A')

    try {
      await loginInBrowser(page, employeeCredentials('A'))
      await page.getByRole('button', { name: 'Add a use case' }).first().click()
      await fillUseCaseForm(page, title, '2.5')
      await page.getByRole('button', { name: 'Save use case' }).click()
      await expect(page.getByText(title, { exact: true })).toBeVisible()

      await page.route('**/rest/v1/use_cases**', async (route) => {
        if (route.request().method() !== 'GET') return route.continue()
        const response = await route.fetch()
        const rows = await response.json()
        const fixtureRows = (Array.isArray(rows) ? rows : []).map((row) => (
          row.title === title ? { ...row, manager_comment: feedback } : row
        ))
        await route.fulfill({
          response,
          body: JSON.stringify(fixtureRows),
          headers: { ...response.headers(), 'content-type': 'application/json' },
        })
      })

      await page.reload()
      await page.waitForFunction(() => document.querySelector('.use-cases-list-section, .use-cases-empty'))
      const entry = page.locator('.use-case-entry').filter({ hasText: title })
      await expect(entry).toContainText(feedback)
      await expect(page.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)
      await entry.getByRole('button', { name: 'Edit use case' }).click()
      await expect(page.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)
      await expect(page.getByText(feedback, { exact: true })).toBeVisible()
    } finally {
      await cleanupTestCases(client, userId, [title])
      await client.auth.signOut()
    }
  })
})

async function fillUseCaseForm(page, title, hours) {
  await page.getByLabel('Title (required)').fill(title)
  await page.getByLabel('Problem it solves (required)').fill('A repetitive workplace task takes manual effort.')
  await page.getByLabel('AI tool').selectOption('ChatGPT')
  await page.getByLabel('Department').selectOption({ index: 1 })
  await page.getByRole('spinbutton', { name: 'Hours saved per week' }).fill(hours)
}
