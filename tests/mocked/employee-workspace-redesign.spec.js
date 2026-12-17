import { expect, test } from './fixtures.js'
import { createMockSupabaseState, installMockSupabase, mockEmployees } from '../mockSupabase.js'
import { employeeMobileCard, employeeTableRow, loginInBrowser } from '../useCaseTestSupport.js'

const fixtureRows = [
  ['Drafting first-pass lead briefs', 'Create initial lead briefs from meeting notes to speed up sales follow-up.', 'ChatGPT', 4.5, 'In use', 'Great impact. Keep using and track results.', 'Sales'],
  ['Summarizing discovery calls', 'Turn discovery call notes into a short summary with key takeaways and next steps.', 'Claude', 1.25, 'Testing', 'Good start. Test for a few more calls.', 'Marketing'],
  ['Preparing renewal checklists', 'Generate a checklist for upcoming client renewals based on account details.', 'Copilot', 0, 'Idea', null, 'Finance'],
]

function addFixtureRecords(state) {
  state.departments = [
    ...state.departments,
    { id: '70000000-0000-4000-8000-000000000007', name: 'Sales' },
  ]
  state.casesByOwner.set(mockEmployees.A.id, fixtureRows.map((row, index) => ({
    id: `80000000-0000-4000-8000-00000000000${index + 1}`,
    user_id: mockEmployees.A.id,
    title: row[0],
    problem: row[1],
    ai_tool: row[2],
    hours_saved_per_week: row[3],
    status: row[4],
    manager_comment: row[5],
    department_id: state.departments.find((department) => department.name === row[6]).id,
    created_at: `2026-12-1${6 - index}T12:00:00.000Z`,
    updated_at: `2026-12-1${6 - index}T12:00:00.000Z`,
  })))
}

test('mocked employee workspace screenshots and responsive interactions', async ({ page }, testInfo) => {
  const state = createMockSupabaseState()
  addFixtureRecords(state)
  await installMockSupabase(page, state)
  await loginInBrowser(page, mockEmployees.A)

  await expect(page.getByRole('heading', { level: 1, name: 'My use cases', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'My use cases (3)' })).toBeVisible()
  await expect(employeeTableRow(page, fixtureRows[0][0])).toContainText('Great impact. Keep using and track results.')
  await expect(page.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)

  await page.setViewportSize({ width: 1440, height: 1000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
  await page.screenshot({ path: testInfo.outputPath('employee-populated-desktop-1440.png'), fullPage: true })

  await page.getByRole('button', { name: 'Add a use case' }).first().click()
  await expect(page.getByLabel('Title (required)')).toBeFocused()
  await page.screenshot({ path: testInfo.outputPath('employee-add-form-desktop-1440.png'), fullPage: true })
  await page.getByRole('button', { name: 'Save use case' }).click()
  await expect(page.getByLabel('Title (required)')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Problem it solves (required)')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Title (required)')).toBeFocused()
  await page.screenshot({ path: testInfo.outputPath('employee-validation-desktop-1440.png'), fullPage: true })
  await page.getByRole('button', { name: 'Cancel' }).click()

  const firstRecord = employeeTableRow(page, fixtureRows[0][0])
  await firstRecord.getByRole('button', { name: new RegExp(`Edit use case: ${fixtureRows[0][0]}`) }).click()
  await expect(page.getByLabel('Title (required)')).toBeFocused()
  await page.screenshot({ path: testInfo.outputPath('employee-edit-form-desktop-1440.png'), fullPage: true })
  await expect(page.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancel' }).click()

  for (const viewport of [{ width: 820, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath(`employee-populated-${viewport.width}.png`), fullPage: true })
    if (viewport.width === 390) {
      const mobileRecord = employeeMobileCard(page, fixtureRows[0][0])
      await mobileRecord.locator('details > summary', { hasText: fixtureRows[0][0] }).click()
      await expect(mobileRecord.locator('.use-case-entry__actions--mobile')).toBeVisible()
      await expect(mobileRecord.getByText(fixtureRows[0][5], { exact: true })).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath('employee-expanded-mobile-390.png'), fullPage: true })
    }
    await page.getByRole('button', { name: 'Add a use case' }).first().click()
    await expect(page.getByLabel('Title (required)')).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath(`employee-add-form-${viewport.width}.png`), fullPage: true })
    await page.getByRole('button', { name: 'Cancel' }).click()
  }

  state.casesByOwner.set(mockEmployees.A.id, [])
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'No use cases yet' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a use case' }).first()).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('employee-empty-desktop-1440.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
  await page.screenshot({ path: testInfo.outputPath('employee-empty-mobile-390.png'), fullPage: true })
})

test('mocked employee loading and recoverable use-case errors', async ({ page }) => {
  const state = createMockSupabaseState()
  let releaseLoad
  let failLoad = false
  const loadGate = new Promise((resolve) => { releaseLoad = resolve })
  await installMockSupabase(page, state)
  await page.route('**/rest/v1/use_cases**', async (route) => {
    if (route.request().method() === 'GET') {
      if (failLoad) {
        await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Mock employee list failure.' }) })
        return
      }
      await loadGate
    }
    await route.fallback()
  })

  await loginInBrowser(page, mockEmployees.A)
  await expect(page.getByText('Loading your use cases…')).toBeVisible()
  releaseLoad()
  await expect(page.getByRole('heading', { name: 'No use cases yet' })).toBeVisible()

  failLoad = true
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  failLoad = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'No use cases yet' })).toBeVisible()
})
