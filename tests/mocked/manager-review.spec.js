import { expect, test } from './fixtures.js'
import { installMockSupabase, createMockSupabaseState, mockEmployees, mockDepartmentId } from '../mockSupabase.js'
import { employeeTableRow, loginInBrowser, makeTestTitle } from '../useCaseTestSupport.js'

const marketingDepartmentId = '30000000-0000-4000-8000-000000000005'
const representativeDepartments = [
  { id: marketingDepartmentId, name: 'Marketing' },
  { id: '30000000-0000-4000-8000-000000000006', name: 'IT' },
  { id: '30000000-0000-4000-8000-000000000007', name: 'Sales' },
  { id: '30000000-0000-4000-8000-000000000008', name: 'HR' },
  { id: mockDepartmentId, name: 'Finance' },
]

const representativeRows = [
  ['Sales', 'Drafting first-pass lead briefs', 'ChatGPT', 4.5, 'In use'],
  ['Sales', 'Summarizing discovery calls', 'Claude', 1.25, 'Testing'],
  ['Sales', 'Preparing renewal checklists', 'Copilot', 0, 'Idea'],
  ['Marketing', 'Adapting campaign copy by channel', 'Claude', 2.75, 'In use'],
  ['Marketing', 'Generating campaign performance summaries', 'ChatGPT', 0.5, 'Rejected'],
  ['Marketing', 'Building a first draft of content briefs', 'Gemini', 1.5, 'Idea'],
  ['Finance', 'Explaining monthly variance notes', 'Copilot', 3.25, 'Testing'],
  ['Finance', 'Drafting invoice exception summaries', 'Gemini', 1, 'In use'],
  ['Finance', 'Extracting figures from scanned receipts', 'Other', 0, 'Rejected'],
  ['HR', 'Drafting interview question sets', 'Other', 0.75, 'Idea'],
  ['HR', 'Summarizing policy updates for staff', 'ChatGPT', 2, 'Testing'],
  ['HR', 'Preparing onboarding checklists', 'Copilot', 3.5, 'In use'],
  ['IT', 'Drafting incident postmortem timelines', 'Claude', 1.25, 'Rejected'],
  ['IT', 'Creating internal tool setup guides', 'Gemini', 0, 'Idea'],
  ['IT', 'Categorizing incoming help-desk requests', 'Other', 4, 'Testing'],
  ['HR', 'Coordinating interview scheduling', 'ChatGPT', 12, 'In use'],
]

function seedRepresentativeReviewCases(state) {
  state.departments = representativeDepartments
  state.casesByOwner.set(mockEmployees.M.id, [])
  representativeRows.forEach(([department, title, ai_tool, hours_saved_per_week, status], index) => {
    const owner = index % 2 === 0 ? mockEmployees.A : mockEmployees.B
    const created_at = new Date(Date.UTC(2026, 11, 1, 12, 0, index)).toISOString()
    state.casesByOwner.get(owner.id).push({
      id: `71000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      user_id: owner.id,
      title,
      problem: `Representative sample workflow for ${title.toLowerCase()}.`,
      ai_tool,
      department_id: representativeDepartments.find((item) => item.name === department).id,
      hours_saved_per_week,
      status,
      manager_comment: index === 1 ? 'Initial review note.' : null,
      created_at,
      updated_at: created_at,
    })
  })
}

function tableCase(page, title) {
  return page.locator('.manager-review-table').getByText(title, { exact: true })
}

async function selectReview(page, title, employee = 'Test Employee A') {
  await page.getByRole('button', { name: `Review ${title} by ${employee}` }).click()
  return page.locator('.manager-review-panel')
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
  test('keeps summaries unavailable during loading and error states', async ({ page }) => {
    const state = createMockSupabaseState()
    seedReviewCases(state)
    await installMockSupabase(page, state)
    let releaseList
    const listGate = new Promise((resolve) => { releaseList = resolve })
    let failNextList = false
    await page.route('**/rest/v1/rpc/manager_list_use_cases', async (route) => {
      if (failNextList) {
        failNextList = false
        await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Mock list error' }) })
        return
      }
      await listGate
      await route.fallback()
    })
    await loginInBrowser(page, mockEmployees.M)
    await expect(page.getByText('Loading use cases…')).toBeVisible()
    await expect(page.locator('.manager-review-summary__cards')).toHaveCount(0)
    releaseList()
    await expect(page.locator('.manager-review-summary__cards')).toBeVisible()
    failNextList = true
    await page.getByRole('form', { name: 'Filter use cases' }).getByLabel('Status', { exact: true }).selectOption('Testing')
    await expect(page.getByRole('alert')).toContainText('Use cases could not be loaded')
    await expect(page.locator('.manager-review-summary__cards')).toHaveCount(0)
    await expect(page.locator('.manager-review-summary__count')).toHaveCount(0)
  })

  test('shows 16 dynamic results, status counts, 10-record pagination, and responsive review layouts', async ({ page }, testInfo) => {
    const state = createMockSupabaseState()
    seedRepresentativeReviewCases(state)
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.M)
    await expect(page.getByRole('heading', { name: 'Manager Review' })).toBeVisible()
    for (const [status, count] of [['Idea', '4'], ['Testing', '4'], ['In use', '5'], ['Rejected', '3']]) {
      await expect(page.locator('.manager-review-summary__card').filter({ hasText: status })).toContainText(count)
    }
    await expect(page.locator('.manager-review__record-total')).toHaveText('16 records')
    await expect(page.getByText('Showing 1–10 of 16 use cases')).toBeVisible()
    await expect(page.locator('.manager-review-table tbody tr')).toHaveCount(10)
    await expect(page.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(await page.getByRole('button', { name: 'Page 1' }).evaluate((button) => getComputedStyle(button).backgroundColor)).toBe('rgb(139, 69, 52)')

    const statusFilter = page.getByRole('form', { name: 'Filter use cases' }).getByLabel('Status', { exact: true })
    const filterReset = page.getByRole('button', { name: 'Reset', exact: true })
    await page.getByRole('button', { name: 'Page 2' }).click()
    await expect(page.getByText('Showing 11–16 of 16 use cases')).toBeVisible()
    await expect(page.locator('.manager-review-table tbody tr')).toHaveCount(6)
    await statusFilter.selectOption('Rejected')
    await expect(page.getByText('Showing 1–3 of 3 use cases')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveCount(0)
    await filterReset.click()
    await expect(page.getByText('Showing 1–10 of 16 use cases')).toBeVisible()

    const selected = await selectReview(page, 'Coordinating interview scheduling', 'Test Employee B')
    await selected.getByRole('button', { name: 'Close review panel' }).focus()
    await page.keyboard.press('Tab')
    await expect(selected.getByLabel('Update status')).toBeFocused()
    await selected.getByLabel('Manager feedback').fill('Draft kept while navigating pages.')
    await selectReview(page, 'Categorizing incoming help-desk requests', 'Test Employee A')
    const revisited = await selectReview(page, 'Coordinating interview scheduling', 'Test Employee B')
    await expect(revisited.getByLabel('Manager feedback')).toHaveValue('Draft kept while navigating pages.')
    await page.getByRole('button', { name: 'Page 2' }).click()
    await expect(page.locator('.manager-review-panel')).toContainText('Coordinating interview scheduling')
    await page.locator('.manager-review-panel').getByRole('button', { name: 'Close review panel' }).click()
    await expect(page.locator('.manager-review-panel')).toContainText('Select a use case')
    await expect(page.getByRole('heading', { name: 'All use cases' })).toBeFocused()
    await page.getByRole('button', { name: 'Page 1' }).click()
    const restored = await selectReview(page, 'Coordinating interview scheduling', 'Test Employee B')
    await expect(restored.getByLabel('Manager feedback')).toHaveValue('Draft kept while navigating pages.')
    await restored.getByRole('button', { name: 'Close review panel' }).click()
    await expect(page.getByRole('button', { name: 'Review Coordinating interview scheduling by Test Employee B' })).toBeFocused()
    await selectReview(page, 'Coordinating interview scheduling', 'Test Employee B')

    for (const viewport of [
      { name: 'after-desktop', width: 1440, height: 940 },
      { name: 'after-tablet', width: 820, height: 1024 },
      { name: 'after-mobile', width: 390, height: 844 },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
      if (viewport.name === 'after-mobile') {
        await page.locator('.manager-review-mobile__summary').first().click()
      }
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: testInfo.outputPath(`manager-review-${viewport.name}.png`) })
      if (viewport.name === 'after-tablet') {
        await page.screenshot({ path: testInfo.outputPath('manager-review-tablet-panel-full.png'), fullPage: true })
      }
      if (viewport.name === 'after-mobile') {
        await page.screenshot({ path: testInfo.outputPath('manager-review-mobile-expanded-full.png'), fullPage: true })
      }
    }
  })

  test('clamps the active page when a status update removes its last-page record', async ({ page }) => {
    const state = createMockSupabaseState()
    seedRepresentativeReviewCases(state)
    for (let index = 0; index < 6; index += 1) {
      const owner = index % 2 === 0 ? mockEmployees.A : mockEmployees.B
      const created_at = new Date(Date.UTC(2026, 11, 2, 12, 0, index)).toISOString()
      state.casesByOwner.get(owner.id).push({
        id: `72000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        user_id: owner.id,
        title: `Boundary in-use case ${index + 1}`,
        problem: 'A mocked case used to verify the last-page boundary.',
        ai_tool: 'ChatGPT',
        department_id: mockDepartmentId,
        hours_saved_per_week: 1,
        status: 'In use',
        manager_comment: null,
        created_at,
        updated_at: created_at,
      })
    }
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.M)
    const filters = page.getByRole('form', { name: 'Filter use cases' })
    await filters.getByLabel('Status', { exact: true }).selectOption('In use')
    await expect(page.locator('.manager-review__record-total')).toHaveText('11 records')
    await page.getByRole('button', { name: 'Page 2' }).click()
    await expect(page.getByText('Showing 11–11 of 11 use cases')).toBeVisible()
    const lastRecordTitle = await page.locator('.manager-review-table tbody tr .manager-review-table__title').innerText()
    const row = page.locator('.manager-review-table tbody tr').filter({ hasText: lastRecordTitle })
    await row.getByRole('button', { name: new RegExp(`Review ${lastRecordTitle}`) }).click()
    const panel = page.locator('.manager-review-panel')
    await panel.getByLabel('Update status').selectOption('Idea')
    await panel.getByRole('button', { name: 'Save review' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'This use case no longer matches the active filter' })).toBeVisible()
    await expect(page.locator('.manager-review__record-total')).toHaveText('10 records')
    await expect(page.getByText('Showing 1–10 of 10 use cases')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Page 2' })).toHaveCount(0)
  })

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

    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await departmentFilter.selectOption(marketingDepartmentId)
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Marketing idea review')).toBeVisible()
    await expect(tableCase(page, 'Finance idea review')).toHaveCount(0)

    await statusFilter.selectOption('Idea')
    await expect(tableCase(page, 'Marketing idea review')).toBeVisible()
    await expect(tableCase(page, 'Marketing test review')).toHaveCount(0)
    await expect(tableCase(page, 'Finance idea review')).toHaveCount(0)

    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(statusFilter).toHaveValue('')
    await expect(departmentFilter).toHaveValue('')
    await expect(tableCase(page, 'Finance idea review')).toBeVisible()
    await expect(tableCase(page, 'Marketing test review')).toBeVisible()
    await expect(tableCase(page, 'Marketing idea review')).toBeVisible()

    await statusFilter.selectOption('Rejected')
    await expect(page.getByRole('heading', { name: 'No use cases match these filters' })).toBeVisible()
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(tableCase(page, 'Finance idea review')).toBeVisible()
  })

  test('saves status and comment, preserves drafts on failed and zero-row updates, and exposes saved feedback to its employee', async ({ browser, page }) => {
    const state = createMockSupabaseState()
    seedReviewCases(state)
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.M)

    const panel = await selectReview(page, 'Finance idea review')
    await panel.locator('[id^="review-status-panel-"]').selectOption('Testing')
    await panel.locator('[id^="review-comment-panel-"]').fill('Please try this with one more invoice batch.')

    state.failNextReviewPatch = true
    await panel.getByRole('button', { name: 'Save review' }).click()
    await expect(panel.getByRole('alert')).toContainText('Your changes are still here')
    await expect(panel.locator('[id^="review-status-panel-"]')).toHaveValue('Testing')
    await expect(panel.locator('[id^="review-comment-panel-"]')).toHaveValue('Please try this with one more invoice batch.')

    state.noRowsNextReviewPatch = true
    await panel.getByRole('button', { name: 'Save review' }).click()
    await expect(panel.getByRole('alert')).toContainText('Your changes are still here')
    await expect(panel.locator('[id^="review-comment-panel-"]')).toHaveValue('Please try this with one more invoice batch.')

    const updateCountBeforeSave = state.reviewUpdateCount
    await panel.getByRole('button', { name: 'Save review' }).click()
    await expect(panel.getByText('Review saved')).toBeVisible()
    expect(state.reviewUpdateCount).toBe(updateCountBeforeSave + 1)

    const savedRecord = state.casesByOwner.get(mockEmployees.A.id).find((record) => record.title === 'Finance idea review')
    expect(savedRecord.status).toBe('Testing')
    expect(savedRecord.manager_comment).toBe('Please try this with one more invoice batch.')

    const existingCommentPanel = await selectReview(page, 'Marketing test review', 'Test Employee B')
    await existingCommentPanel.locator('[id^="review-comment-panel-"]').fill('Revised after the second review.')
    await existingCommentPanel.getByRole('button', { name: 'Save review' }).click()
    await expect(existingCommentPanel.getByText('Review saved')).toBeVisible()
    expect(state.casesByOwner.get(mockEmployees.B.id).find((record) => record.title === 'Marketing test review').manager_comment)
      .toBe('Revised after the second review.')

    const employeeContext = await browser.newContext()
    try {
      const employeePage = await employeeContext.newPage()
      await installMockSupabase(employeePage, state)
      await loginInBrowser(employeePage, mockEmployees.A)
      const employeeEntry = employeeTableRow(employeePage, 'Finance idea review')
      await expect(employeeEntry.getByRole('rowheader', { name: 'Finance idea review' })).toBeVisible()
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
    await expect(page.getByRole('heading', { level: 1, name: 'My use cases' })).toBeVisible()
    const title = makeTestTitle('manager-employee-create')
    const editedTitle = `${title} edited`
    await page.getByRole('button', { name: 'Add a use case' }).click()
    await page.getByLabel('Title (required)').fill(title)
    await page.getByLabel('Problem it solves (required)').fill('Manager records a use case through employee tools.')
    await page.getByLabel('AI tool').selectOption('ChatGPT')
    await page.getByLabel('Department').selectOption({ index: 1 })
    await page.getByRole('spinbutton', { name: 'Hours saved per week' }).fill('0.5')
    await page.getByRole('button', { name: 'Save use case' }).click()
    const employeeEntry = employeeTableRow(page, title)
    await expect(employeeEntry.getByRole('rowheader', { name: title })).toBeVisible()
    await employeeEntry.getByRole('button', { name: `Edit use case: ${title}` }).click()
    await page.getByLabel('Title (required)').fill(editedTitle)
    await page.getByRole('button', { name: 'Save changes' }).click()
    const editedEntry = employeeTableRow(page, editedTitle)
    await expect(editedEntry.getByRole('rowheader', { name: editedTitle })).toBeVisible()
    await editedEntry.getByRole('button', { name: `Delete use case: ${editedTitle}` }).click()
    const deleteDialog = page.getByRole('dialog', { name: 'Delete use case?' })
    await expect(deleteDialog).toContainText(editedTitle)
    await deleteDialog.getByRole('button', { name: 'Delete permanently' }).click()
    await expect(deleteDialog).not.toBeVisible()
    await expect(editedEntry.getByRole('rowheader', { name: editedTitle })).toHaveCount(0)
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
    await expect(editor.getByLabel('Update status', { exact: true })).toBeVisible()
    await expect(editor.getByLabel('Manager feedback')).toBeVisible()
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

    const panel = await selectReview(page, 'Finance idea review')
    const saveButton = panel.getByRole('button', { name: 'Save review' })
    await saveButton.click()
    await expect(panel.getByRole('button', { name: 'Saving review…' })).toBeDisabled()
    await panel.locator('form').evaluate((form) => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(state.reviewUpdateCount).toBe(0)
    releaseResponse()
    await expect(panel.getByText('Review saved')).toBeVisible()
    expect(state.reviewUpdateCount).toBe(1)
  })
})
