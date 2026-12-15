import { expect, test } from '@playwright/test'
import { installMockSupabase, createMockSupabaseState, mockEmployees, mockDepartmentId } from './mockSupabase.js'
import { loginInBrowser, makeTestTitle } from './useCaseTestSupport.js'

const marketingDepartmentId = '30000000-0000-4000-8000-000000000005'

function tableCase(page, title) {
  return page.locator('.manager-review-table').getByText(title, { exact: true })
}

function seedReviewCases(state) {
  state.casesByOwner.get(mockEmployees.A.id).push({
    id: '71000000-0000-4000-8000-000000000001',
    user_id: mockEmployees.A.id,
    title: 'Finance idea review',
    problem: 'Manual invoice review takes time.',
    ai_tool: 'ChatGPT',
    department_id: mockDepartmentId,
    hours_saved_per_week: 1.5,
    status: 'Idea',
    manager_comment: null,
    created_at: '2026-12-14T10:00:00.000Z',
    updated_at: '2026-12-14T10:00:00.000Z',
  })
  state.casesByOwner.get(mockEmployees.B.id).push({
    id: '71000000-0000-4000-8000-000000000002',
    user_id: mockEmployees.B.id,
    title: 'Marketing test review',
    problem: 'Campaign summaries need a first draft.',
    ai_tool: 'Claude',
    department_id: marketingDepartmentId,
    hours_saved_per_week: 2,
    status: 'Testing',
    manager_comment: 'Initial note',
    created_at: '2026-12-14T11:00:00.000Z',
    updated_at: '2026-12-14T11:00:00.000Z',
  })
  state.casesByOwner.get(mockEmployees.A.id).push({
    id: '71000000-0000-4000-8000-000000000003',
    user_id: mockEmployees.A.id,
    title: 'Marketing idea review',
    problem: 'Weekly notes need organizing.',
    ai_tool: 'Gemini',
    department_id: marketingDepartmentId,
    hours_saved_per_week: 0.5,
    status: 'Idea',
    manager_comment: null,
    created_at: '2026-12-14T12:00:00.000Z',
    updated_at: '2026-12-14T12:00:00.000Z',
  })
}

test.describe('mocked Manager Review scenarios', () => {
  test('shows all authors and applies status and department filters independently, together, and reset', async ({ page }, testInfo) => {
    const state = createMockSupabaseState()
    seedReviewCases(state)
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.M)

    await expect(page.getByRole('heading', { name: 'Manager Review' })).toBeVisible()
    await expect(tableCase(page, 'Finance idea review')).toBeVisible()
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Marketing idea review')).toBeVisible()
    const filterForm = page.getByRole('form', { name: 'Filter use cases' })
    const statusFilter = filterForm.getByLabel('Status', { exact: true })
    const departmentFilter = filterForm.getByLabel('Department', { exact: true })

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('manager-review-desktop.png'), fullPage: true })
    await expect(page.getByRole('row').filter({ hasText: 'Finance idea review' })).toContainText('Test Employee A')
    await expect(page.getByRole('row').filter({ hasText: 'Marketing test review' })).toContainText('Test Employee B')

    await statusFilter.selectOption('Testing')
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Finance idea review')).toHaveCount(0)

    await page.getByRole('button', { name: 'Reset filters' }).click()
    await departmentFilter.selectOption(marketingDepartmentId)
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Marketing idea review')).toBeVisible()
    await expect(tableCase(page, 'Finance idea review')).toHaveCount(0)

    await statusFilter.selectOption('Idea')
    await expect(tableCase(page, 'Marketing idea review')).toBeVisible()
    await expect(tableCase(page, 'Marketing test review')).toHaveCount(0)
    await expect(tableCase(page, 'Finance idea review')).toHaveCount(0)

    await page.getByRole('button', { name: 'Reset filters' }).click()
    await expect(statusFilter).toHaveValue('')
    await expect(departmentFilter).toHaveValue('')
    await expect(tableCase(page, 'Finance idea review')).toBeVisible()
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Marketing idea review')).toBeVisible()

    await statusFilter.selectOption('Rejected')
    await expect(page.getByRole('heading', { name: 'No use cases match these filters' })).toBeVisible()
    await page.getByRole('button', { name: 'Reset filters' }).click()
    await expect(tableCase(page, 'Finance idea review')).toBeVisible()
  })

  test('saves status and comment, preserves drafts on failed and zero-row updates, and exposes saved feedback to its employee', async ({ browser, page }) => {
    const state = createMockSupabaseState()
    seedReviewCases(state)
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.M)

    const row = page.getByRole('row').filter({ hasText: 'Finance idea review' })
    await row.locator('[id^="review-status-desktop-"]').selectOption('Testing')
    await row.locator('[id^="review-comment-desktop-"]').fill('Please try this with one more invoice batch.')

    state.failNextReviewPatch = true
    await row.getByRole('button', { name: 'Save review' }).click()
    await expect(row.getByRole('alert')).toContainText('Your changes are still here')
    await expect(row.locator('[id^="review-status-desktop-"]')).toHaveValue('Testing')
    await expect(row.locator('[id^="review-comment-desktop-"]')).toHaveValue('Please try this with one more invoice batch.')

    state.noRowsNextReviewPatch = true
    await row.getByRole('button', { name: 'Save review' }).click()
    await expect(row.getByRole('alert')).toContainText('Your changes are still here')
    await expect(row.locator('[id^="review-comment-desktop-"]')).toHaveValue('Please try this with one more invoice batch.')

    const updateCountBeforeSave = state.reviewUpdateCount
    await row.getByRole('button', { name: 'Save review' }).click()
    await expect(row.getByText('Review saved')).toBeVisible()
    expect(state.reviewUpdateCount).toBe(updateCountBeforeSave + 1)

    const savedRecord = state.casesByOwner.get(mockEmployees.A.id).find((record) => record.title === 'Finance idea review')
    expect(savedRecord.status).toBe('Testing')
    expect(savedRecord.manager_comment).toBe('Please try this with one more invoice batch.')

    const existingCommentRow = page.getByRole('row').filter({ hasText: 'Marketing test review' })
    await existingCommentRow.locator('[id^="review-comment-desktop-"]').fill('Revised after the second review.')
    await existingCommentRow.getByRole('button', { name: 'Save review' }).click()
    await expect(existingCommentRow.getByText('Review saved')).toBeVisible()
    expect(state.casesByOwner.get(mockEmployees.B.id).find((record) => record.title === 'Marketing test review').manager_comment)
      .toBe('Revised after the second review.')

    const employeeContext = await browser.newContext()
    try {
      const employeePage = await employeeContext.newPage()
      await installMockSupabase(employeePage, state)
      await loginInBrowser(employeePage, mockEmployees.A)
      const employeeEntry = employeePage.locator('.use-case-entry').filter({ hasText: 'Finance idea review' })
      await expect(employeeEntry).toBeVisible()
      await employeeEntry.locator('summary').click()
      await expect(employeeEntry).toContainText('Testing')
      await expect(employeeEntry).toContainText('Please try this with one more invoice batch.')
      await expect(employeePage.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)
    } finally {
      await employeeContext.close()
    }
  })

  test('keeps only the latest filter response and supports manager employee use-case creation', async ({ page }) => {
    const state = createMockSupabaseState()
    seedReviewCases(state)
    await installMockSupabase(page, state)
    let delayedResponseFinished = false
    await page.route('**/rest/v1/rpc/manager_list_use_cases', async (route) => {
      const filters = route.request().postDataJSON()
      if (filters.p_status === 'Idea') {
        await new Promise((resolve) => setTimeout(resolve, 250))
        delayedResponseFinished = true
      }
      await route.fallback()
    })
    await loginInBrowser(page, mockEmployees.M)

    const filterStatus = page.getByRole('form', { name: 'Filter use cases' }).getByLabel('Status', { exact: true })
    await filterStatus.selectOption('Idea')
    await filterStatus.selectOption('Testing')
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Finance idea review')).toHaveCount(0)
    await expect.poll(() => delayedResponseFinished).toBe(true)
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Marketing idea review')).toHaveCount(0)

    await page.getByRole('link', { name: 'Employee workspace' }).click()
    await expect(page.getByRole('heading', { name: 'My Use Cases' })).toBeVisible()
    const title = makeTestTitle('manager-employee-create')
    const editedTitle = `${title} edited`
    await page.getByRole('button', { name: 'Add a use case' }).click()
    await page.getByLabel('Title (required)').fill(title)
    await page.getByLabel('Problem it solves (required)').fill('Manager records a use case through employee tools.')
    await page.getByLabel('AI tool').selectOption('ChatGPT')
    await page.getByLabel('Department').selectOption({ index: 1 })
    await page.getByRole('spinbutton', { name: 'Hours saved per week' }).fill('0.5')
    await page.getByRole('button', { name: 'Create use case' }).click()
    await expect(page.getByText(title, { exact: true })).toBeVisible()
    const employeeEntry = page.locator('.use-case-entry').filter({ hasText: title })
    await employeeEntry.locator('summary').click()
    await employeeEntry.getByRole('button', { name: 'Edit use case' }).click()
    await page.getByLabel('Title (required)').fill(editedTitle)
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByText(editedTitle, { exact: true })).toBeVisible()
    const editedEntry = page.locator('.use-case-entry').filter({ hasText: editedTitle })
    if (!(await editedEntry.evaluate((element) => element.open))) {
      await editedEntry.locator('summary').click()
    }
    await editedEntry.getByRole('button', { name: 'Delete use case' }).click()
    await editedEntry.getByRole('button', { name: 'Delete permanently' }).click()
    await expect(page.getByText(editedTitle, { exact: true })).toHaveCount(0)
  })

  test('uses an accessible key-fields-first review disclosure on mobile', async ({ page }, testInfo) => {
    const state = createMockSupabaseState()
    seedReviewCases(state)
    await installMockSupabase(page, state)
    await page.setViewportSize({ width: 390, height: 844 })
    await loginInBrowser(page, mockEmployees.M)

    const summary = page.locator('.manager-review-mobile__summary[aria-label="Review Finance idea review by Test Employee A"]')
    await expect(summary).toBeVisible()
    await expect(summary).toContainText('Finance idea review')
    await summary.click()
    const editor = page.locator('.manager-review-mobile__item').filter({ hasText: 'Finance idea review' })
    await expect(editor.getByText('Manual invoice review takes time.')).toBeVisible()
    await expect(editor.getByLabel('Status', { exact: true })).toBeVisible()
    await expect(editor.getByLabel('Manager comment')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('manager-review-mobile.png'), fullPage: true })
  })

  test('does not mark an in-flight review submission as ready for a duplicate', async ({ page }) => {
    const state = createMockSupabaseState()
    seedReviewCases(state)
    await installMockSupabase(page, state)
    let releaseResponse
    const responseGate = new Promise((resolve) => { releaseResponse = resolve })
    await page.route('**/rest/v1/use_cases**', async (route) => {
      if (route.request().method() === 'PATCH') await responseGate
      await route.fallback()
    })
    await loginInBrowser(page, mockEmployees.M)

    const row = page.getByRole('row').filter({ hasText: 'Finance idea review' })
    const saveButton = row.getByRole('button', { name: 'Save review' })
    await saveButton.click()
    await expect(row.getByRole('button', { name: 'Saving review…' })).toBeDisabled()
    await row.locator('form').evaluate((form) => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(state.reviewUpdateCount).toBe(0)
    releaseResponse()
    await expect(row.getByText('Review saved')).toBeVisible()
    expect(state.reviewUpdateCount).toBe(1)
  })
})
