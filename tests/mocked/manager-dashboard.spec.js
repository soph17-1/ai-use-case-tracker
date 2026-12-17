import { expect, test } from './fixtures.js'
import { calculateManagerDashboardMetrics } from '../../src/features/dashboard/managerDashboardMetrics.js'
import { managerDashboardPageSize } from '../../src/features/dashboard/managerDashboardService.js'
import { installMockSupabase, mockDepartmentId, mockEmployees, createMockSupabaseState } from '../mockSupabase.js'
import { loginInBrowser } from '../useCaseTestSupport.js'

const departments = [
  { id: mockDepartmentId, name: 'Finance' },
  { id: '30000000-0000-4000-8000-000000000006', name: 'IT' },
  { id: '30000000-0000-4000-8000-000000000007', name: 'Sales' },
]

const representativeDepartments = [
  { id: '30000000-0000-4000-8000-000000000008', name: 'HR' },
  { id: '30000000-0000-4000-8000-000000000007', name: 'Sales' },
  { id: '30000000-0000-4000-8000-000000000006', name: 'IT' },
  { id: '30000000-0000-4000-8000-000000000005', name: 'Marketing' },
  { id: mockDepartmentId, name: 'Finance' },
]

const representativeRecords = [
  ['Sales', 'Drafting lead briefs', 'ChatGPT', 4.5, 'In use'],
  ['Sales', 'Summarizing discovery calls', 'Claude', 1.25, 'Testing'],
  ['Sales', 'Preparing renewal checklists', 'Copilot', 0, 'Idea'],
  ['Marketing', 'Adapting campaign copy', 'Claude', 2.75, 'In use'],
  ['Marketing', 'Summarizing campaign results', 'ChatGPT', 0.5, 'Rejected'],
  ['Marketing', 'Building content briefs', 'Gemini', 1.5, 'Idea'],
  ['Finance', 'Explaining variance notes', 'Copilot', 3.25, 'Testing'],
  ['Finance', 'Drafting invoice summaries', 'Gemini', 1, 'In use'],
  ['Finance', 'Extracting receipt figures', 'Other', 0, 'Rejected'],
  ['HR', 'Drafting interview questions', 'Other', 0.75, 'Idea'],
  ['HR', 'Summarizing policy updates', 'ChatGPT', 2, 'Testing'],
  ['HR', 'Preparing onboarding checklists', 'Copilot', 3.5, 'In use'],
  ['IT', 'Drafting incident timelines', 'Claude', 1.25, 'Rejected'],
  ['IT', 'Creating setup guides', 'Gemini', 0, 'Idea'],
  ['IT', 'Categorizing help-desk requests', 'Other', 4, 'Testing'],
  ['HR', 'Coordinating interview scheduling', 'ChatGPT', 12, 'In use'],
]

const fixture = [
  { department_id: departments[2].id, status: 'In use', ai_tool: 'ChatGPT', hours_saved_per_week: 1.25 },
  { department_id: departments[2].id, status: 'In use', ai_tool: 'Claude', hours_saved_per_week: 2.5 },
  { department_id: departments[1].id, status: 'Testing', ai_tool: 'Copilot', hours_saved_per_week: 7 },
  { department_id: departments[1].id, status: 'Rejected', ai_tool: 'ChatGPT', hours_saved_per_week: 0.5 },
  { department_id: departments[0].id, status: 'Idea', ai_tool: 'Other', hours_saved_per_week: 0 },
]

function seedCases(state, records) {
  for (const cases of state.casesByOwner.values()) cases.splice(0)
  records.forEach((record, index) => {
    const owner = index % 2 === 0 ? mockEmployees.A : mockEmployees.B
    const createdAt = record.created_at ?? '2026-12-14T10:00:00.000Z'
    state.casesByOwner.get(owner.id).push({
      id: record.id ?? `70000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      user_id: owner.id,
      title: `Dashboard fixture ${index + 1}`,
      problem: 'A deterministic dashboard test record.',
      ai_tool: record.ai_tool,
      department_id: record.department_id,
      hours_saved_per_week: record.hours_saved_per_week,
      status: record.status,
      manager_comment: null,
      created_at: createdAt,
      updated_at: record.updated_at ?? createdAt,
    })
  })
}

async function managerDashboard(page, state) {
  state.departments = departments
  await installMockSupabase(page, state)
  await loginInBrowser(page, mockEmployees.M)
  await expect(page.getByRole('link', { name: 'Manager Dashboard' })).toBeVisible()
  await page.getByRole('link', { name: 'Manager Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Manager Dashboard' })).toBeVisible()
}

function metric(page, name) {
  return page.locator('.dashboard-metric').filter({ has: page.getByRole('heading', { name }) })
}

test.describe('manager dashboard calculations and presentation', () => {
  test('calculates the four required metric scopes from the deterministic fixture', () => {
    const result = calculateManagerDashboardMetrics(fixture, departments)
    expect(result.inUseHours).toBe(3.75)
    expect(result.statuses).toEqual([
      { status: 'Idea', count: 1 },
      { status: 'Testing', count: 1 },
      { status: 'In use', count: 2 },
      { status: 'Rejected', count: 1 },
    ])
    expect(result.departments).toEqual([
      { id: mockDepartmentId, name: 'Finance', hours: 0 },
      { id: departments[1].id, name: 'IT', hours: 7.5 },
      { id: departments[2].id, name: 'Sales', hours: 3.75 },
    ])
    expect(result.tools).toEqual([
      { tool: 'ChatGPT', count: 2 },
      { tool: 'Claude', count: 1 },
      { tool: 'Copilot', count: 1 },
      { tool: 'Gemini', count: 0 },
      { tool: 'Other', count: 1 },
    ])
  })

  test('shows all four metrics with their scopes and units from mocked manager data', async ({ page }) => {
    const state = createMockSupabaseState()
    state.departments = departments
    seedCases(state, fixture)
    await managerDashboard(page, state)

    await expect(metric(page, 'Weekly hours saved')).toContainText('In use only')
    await expect(metric(page, 'Weekly hours saved')).toContainText('3.75')
    await expect(metric(page, 'Weekly hours saved')).toContainText('h')
    await expect(metric(page, 'Use cases by status')).toContainText('All statuses')
    await expect(metric(page, 'Weekly hours by department')).toContainText('All statuses · hours per week')
    await expect(metric(page, 'Most-used AI tools')).toContainText('All statuses · use cases')
    await expect(page.getByRole('img', { name: /Use cases by status: Idea 1, Testing 1, In use 2, Rejected 1/ })).toBeVisible()
    await expect(page.locator('.dashboard-status-legend li').filter({ hasText: 'In use' })).toContainText('2')
    await expect(page.locator('.dashboard-metric--department .dashboard-bars__row').filter({ hasText: 'IT' })).toContainText('7.5 h/week')
    await expect(page.locator('.dashboard-metric--tools .dashboard-bars__row').filter({ hasText: 'Gemini' })).toContainText('0 use cases')
  })

  test('shows explicit zero metrics for an empty dataset', async ({ page }) => {
    const emptyState = createMockSupabaseState()
    for (const cases of emptyState.casesByOwner.values()) cases.splice(0)
    await managerDashboard(page, emptyState)
    await expect(page.getByRole('status')).toContainText('No use cases have been recorded yet.')
    await expect(metric(page, 'Weekly hours saved')).toContainText('0')
    await expect(page.locator('.dashboard-status-legend li')).toHaveCount(4)
    await expect(page.locator('.dashboard-metric--tools .dashboard-bars__row')).toHaveCount(5)
  })

  test('shows a genuine zero without the empty-dataset message', async ({ page }) => {
    const state = createMockSupabaseState()
    seedCases(state, [{ ...fixture[4], hours_saved_per_week: 0 }])
    await managerDashboard(page, state)
    await expect(page.getByRole('status')).toHaveCount(0)
    await expect(metric(page, 'Weekly hours saved')).toContainText('0 h')
    await expect(page.locator('.dashboard-status-legend li').filter({ hasText: 'Idea' })).toContainText('1')
  })

  test('retains tied most-used tools', async ({ page }) => {
    const state = createMockSupabaseState()
    seedCases(state, [...fixture, { ...fixture[0], ai_tool: 'Claude' }])
    await managerDashboard(page, state)
    await expect(metric(page, 'Most-used AI tools')).toContainText('Most used: ChatGPT, Claude (2 each)')
    await expect(page.locator('.dashboard-metric--tools .dashboard-bars__row').filter({ hasText: 'ChatGPT' })).toContainText('2 use cases')
    await expect(page.locator('.dashboard-metric--tools .dashboard-bars__row').filter({ hasText: 'Claude' })).toContainText('2 use cases')
  })

  test('reflows without horizontal overflow at desktop, tablet, and mobile widths', async ({ page }, testInfo) => {
    const state = createMockSupabaseState()
    seedCases(state, fixture)
    await managerDashboard(page, state)
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.locator('.dashboard-report')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('manager-dashboard-desktop.png'), fullPage: true })

    await page.setViewportSize({ width: 820, height: 1024 })
    await expect(page.getByRole('heading', { name: 'Weekly hours by department' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('manager-dashboard-tablet.png'), fullPage: true })

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByRole('heading', { name: 'Weekly hours by department' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('manager-dashboard-mobile.png'), fullPage: true })
  })

  test('matches the approved distribution using 16 fictional mock records', async ({ page }, testInfo) => {
    const state = createMockSupabaseState()
    state.departments = representativeDepartments
    seedCases(state, representativeRecords.map(([department, , ai_tool, hours_saved_per_week, status]) => ({
      department_id: representativeDepartments.find((item) => item.name === department).id,
      ai_tool,
      hours_saved_per_week,
      status,
    })))
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.M)
    await page.goto('/manager/dashboard')

    await expect(metric(page, 'Weekly hours saved')).toContainText('23.75')
    await expect(metric(page, 'Weekly hours saved')).toContainText('In use only')
    await expect(metric(page, 'Total use cases')).toContainText('16')
    await expect(metric(page, 'Total use cases')).toContainText('Across 5 departments')
    await expect(page.getByRole('img', { name: /Idea 4, Testing 4, In use 5, Rejected 3/ })).toBeVisible()
    for (const [status, count] of [['Idea', 4], ['Testing', 4], ['In use', 5], ['Rejected', 3]]) {
      await expect(page.locator('.dashboard-status-legend li').filter({ hasText: status })).toContainText(String(count))
    }
    const departmentLabels = await page.locator('.dashboard-metric--department .dashboard-bars__label').allTextContents()
    expect(departmentLabels).toEqual(['HR', 'Sales', 'IT', 'Marketing', 'Finance'])
    await expect(page.locator('.dashboard-metric--department .dashboard-bars__row').first()).toContainText('18.25 h/week')
    await expect(page.locator('.dashboard-metric--tools .dashboard-bars__row').first()).toContainText('ChatGPT')
    await expect(page.locator('.dashboard-metric--tools .dashboard-bars__row').first()).toContainText('4 use cases')

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.screenshot({ path: testInfo.outputPath('dashboard-distribution-desktop.png'), fullPage: true })
    await page.setViewportSize({ width: 820, height: 1024 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('dashboard-distribution-tablet.png'), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath('dashboard-distribution-mobile.png'), fullPage: true })
  })
})

test.describe('manager dashboard access and navigation', () => {
  test('keeps Manager Review and the manager employee workspace available', async ({ page }) => {
    const state = createMockSupabaseState()
    await managerDashboard(page, state)

    await page.getByRole('link', { name: 'Manager Review' }).click()
    await expect(page.getByRole('heading', { name: 'Manager Review' })).toBeVisible()
    await page.getByRole('link', { name: 'Employee workspace' }).click()
    await expect(page.getByRole('heading', { name: 'My use cases', exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Manager Dashboard' }).click()
    await expect(page.getByRole('heading', { name: 'Manager Dashboard' })).toBeVisible()
    await page.reload()
    await expect(metric(page, 'Weekly hours saved')).toContainText('0 h')
  })

  test('denies an employee dashboard link and direct dashboard URL', async ({ page }) => {
    const state = createMockSupabaseState()
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.A)
    await expect(page.getByRole('link', { name: 'Manager Dashboard' })).toHaveCount(0)

    await page.goto('/manager/dashboard')
    await expect(page).toHaveURL(/\/access-denied$/)
    await expect(page.getByRole('heading', { name: 'Manager access is required' })).toBeVisible()
  })

  test('drops a pending dashboard response after logout and account switch', async ({ page }) => {
    const state = createMockSupabaseState()
    seedCases(state, fixture)
    await state.departments.push(...departments.filter(({ id }) => !state.departments.some((item) => item.id === id)))
    await installMockSupabase(page, state)
    let releaseRequests
    const responseGate = new Promise((resolve) => { releaseRequests = resolve })
    let shouldGate = true
    let pendingRequests = 0
    await page.route('**/rest/v1/use_cases**', async (route) => {
      if (shouldGate && route.request().method() === 'GET') {
        pendingRequests += 1
        await responseGate
      }
      await route.fallback()
    })
    await loginInBrowser(page, mockEmployees.M)
    await page.getByRole('link', { name: 'Manager Dashboard' }).click()
    await expect.poll(() => pendingRequests).toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login$/)
    shouldGate = false
    releaseRequests()

    await loginInBrowser(page, mockEmployees.A)
    await expect(page.getByRole('heading', { name: 'My use cases', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Manager Dashboard' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Manager Dashboard' })).toHaveCount(0)
  })
})

test.describe('manager dashboard complete retrieval', () => {
  test('reads multiple deterministic pages with unique IDs and complete results', async ({ page }) => {
    const state = createMockSupabaseState()
    const rows = Array.from({ length: managerDashboardPageSize * 2 + 5 }, (_, index) => ({
      id: `71000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      department_id: mockDepartmentId,
      status: 'In use',
      ai_tool: 'ChatGPT',
      hours_saved_per_week: 1,
      created_at: '2026-12-14T10:00:00.000Z',
    }))
    seedCases(state, rows)
    await managerDashboard(page, state)

    await expect(metric(page, 'Weekly hours saved')).toContainText(String(rows.length))
    expect(state.dashboardReadCount).toBe(6)
    expect(state.dashboardPageIds).toHaveLength(6)
    const firstPass = state.dashboardPageIds.slice(0, 3).flat()
    const confirmationPass = state.dashboardPageIds.slice(3).flat()
    expect(new Set(firstPass).size).toBe(rows.length)
    expect(new Set(confirmationPass).size).toBe(rows.length)
    expect(firstPass).toEqual(rows.map(({ id }) => id).sort((a, b) => b.localeCompare(a)))
    expect(firstPass).toEqual(confirmationPass)
    expect(state.dashboardPageIds.map((ids) => ids.length)).toEqual([100, 100, 5, 100, 100, 5])
  })

  test('shows an error when a page request fails', async ({ page }) => {
    const failedState = createMockSupabaseState()
    seedCases(failedState, Array.from({ length: 105 }, (_, index) => ({
      ...fixture[index % fixture.length], id: `72000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    })))
    failedState.failDashboardAtOffset = 100
    await managerDashboard(page, failedState)
    await expect(page.getByRole('alert')).toContainText('Dashboard data could not be verified')
    await expect(page.locator('.dashboard-report')).toHaveCount(0)
  })

  test('shows an error when a page is incomplete', async ({ page }) => {
    const truncatedState = createMockSupabaseState()
    seedCases(truncatedState, Array.from({ length: 105 }, (_, index) => ({
      ...fixture[index % fixture.length], id: `73000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    })))
    truncatedState.truncateDashboardAtOffset = 100
    await managerDashboard(page, truncatedState)
    await expect(page.getByRole('alert')).toContainText('Dashboard data could not be verified')
    await expect(page.locator('.dashboard-report')).toHaveCount(0)
  })

  test('rejects duplicate records across page boundaries', async ({ page }) => {
    const state = createMockSupabaseState()
    seedCases(state, Array.from({ length: 105 }, (_, index) => ({
      ...fixture[index % fixture.length], id: `74000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    })))
    state.duplicateDashboardAtOffset = 100
    await managerDashboard(page, state)
    await expect(page.getByRole('alert')).toContainText('Dashboard data could not be verified')
    await expect(page.locator('.dashboard-report')).toHaveCount(0)
  })

  test('rejects data that changes while pages are being read', async ({ page }) => {
    const state = createMockSupabaseState()
    seedCases(state, Array.from({ length: 105 }, (_, index) => ({
      ...fixture[index % fixture.length], id: `75000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    })))
    state.changeDashboardAfterFirstPage = true
    await managerDashboard(page, state)
    await expect(page.getByRole('alert')).toContainText('Dashboard data could not be verified')
    await expect(page.locator('.dashboard-report')).toHaveCount(0)
  })

  test('rejects a changed record count between pages', async ({ page }) => {
    const state = createMockSupabaseState()
    seedCases(state, Array.from({ length: 105 }, (_, index) => ({
      ...fixture[index % fixture.length], id: `76000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    })))
    state.changeDashboardCountAfterFirstPage = true
    await managerDashboard(page, state)
    await expect(page.getByRole('alert')).toContainText('Dashboard data could not be verified')
    await expect(page.locator('.dashboard-report')).toHaveCount(0)
  })
})
