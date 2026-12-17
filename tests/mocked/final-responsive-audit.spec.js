import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from './fixtures.js'
import { createMockSupabaseState, installMockSupabase, mockEmployees, mockDepartmentId } from '../mockSupabase.js'
import { loginInBrowser } from '../useCaseTestSupport.js'

const departments = [
  { id: mockDepartmentId, name: 'Finance' },
  { id: '30000000-0000-4000-8000-000000000005', name: 'Marketing' },
  { id: '30000000-0000-4000-8000-000000000006', name: 'IT' },
  { id: '30000000-0000-4000-8000-000000000007', name: 'Sales' },
  { id: '30000000-0000-4000-8000-000000000008', name: 'HR' },
]
const statusDistribution = [
  ...Array(4).fill('Idea'),
  ...Array(4).fill('Testing'),
  ...Array(5).fill('In use'),
  ...Array(3).fill('Rejected'),
]
const viewports = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'wide-tablet-1024', width: 1024, height: 768 },
  { name: 'tablet-820', width: 820, height: 900 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'narrow-mobile-320', width: 320, height: 800 },
  { name: '200-percent-zoom-reflow-equivalent-720x450', width: 720, height: 450 },
]
const screenshotDirectory = path.resolve('artifacts/final-ui-ux-audit')
mkdirSync(screenshotDirectory, { recursive: true })

function seedSixteenRecords(state) {
  state.departments = departments
  for (const records of state.casesByOwner.values()) records.splice(0)
  statusDistribution.forEach((status, index) => {
    const owner = index % 2 === 0 ? mockEmployees.A : mockEmployees.B
    const department = departments[index % departments.length]
    const timestamp = new Date(Date.UTC(2026, 11, 1, 12, index)).toISOString()
    state.casesByOwner.get(owner.id).push({
      id: `82000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      user_id: owner.id,
      title: `Responsive audit use case ${index + 1}`,
      problem: `Fictional representative workflow detail for record ${index + 1}.`,
      ai_tool: ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'][index % 5],
      department_id: department.id,
      hours_saved_per_week: index % 4 === 0 ? 0 : index + 0.25,
      status,
      manager_comment: index % 2 ? 'Fictional manager feedback for layout coverage.' : null,
      created_at: timestamp,
      updated_at: timestamp,
    })
  })
}

async function checkLayoutAtEveryViewport(page, route, testInfo, capturePrefix) {
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto(route)
    await expect(page.locator('main, .auth-state-panel').first()).toBeVisible()
    const layout = await page.evaluate(() => {
      const visible = (element) => {
        const rect = element.getBoundingClientRect()
        const style = getComputedStyle(element)
        return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden'
      }
      const controls = [...document.querySelectorAll('a, button, input, select, textarea, summary')].filter(visible)
      const unnamed = controls.filter((element) => {
        const name = element.getAttribute('aria-label')
          || element.getAttribute('aria-labelledby')
          || element.getAttribute('title')
          || element.labels?.length
          || element.textContent?.trim()
        return !name
      }).map((element) => `${element.tagName.toLowerCase()}.${element.className}`)
      const clipped = controls.filter((element) => {
        const rect = element.getBoundingClientRect()
        return rect.left < -1 || rect.right > window.innerWidth + 1
      }).map((element) => `${element.tagName.toLowerCase()}.${element.className}`)
      return {
        viewport: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        unnamed,
        clipped,
      }
    })
    expect(layout.documentWidth, `${route} document overflow at ${viewport.width}px`).toBeLessThanOrEqual(viewport.width)
    expect(layout.bodyWidth, `${route} body overflow at ${viewport.width}px`).toBeLessThanOrEqual(viewport.width)
    expect(layout.clipped, `${route} controls clipped at ${viewport.width}px`).toEqual([])
    expect(layout.unnamed, `${route} controls need accessible names at ${viewport.width}px`).toEqual([])

    const footerLink = page.getByRole('link', { name: 'AI Use-Case Tracker on GitHub' })
    await footerLink.scrollIntoViewIfNeeded()
    await expect(footerLink).toHaveAttribute('href', 'https://github.com/soph17-1/ai-use-case-tracker')
    await expect(footerLink).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 0))
    if (capturePrefix) {
      await page.screenshot({ path: path.join(screenshotDirectory, `${capturePrefix}-${viewport.name}.png`), fullPage: true })
    }
  }
}

test('mocked authentication and recovery routes reflow across target widths and zoom equivalent', async ({ page }) => {
  const state = createMockSupabaseState()
  await installMockSupabase(page, state)

  for (const [route, heading] of [
    ['/login', 'Welcome back'],
    ['/signup', 'Create your account'],
    ['/recovery', 'No active session.'],
  ]) {
    await page.goto(route)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await checkLayoutAtEveryViewport(page, route, test.info(), null)
  }
})

test('mocked employee and manager workspaces reflow with navigation and footer reachable', async ({ page, browser }) => {
  const state = createMockSupabaseState()
  seedSixteenRecords(state)
  await installMockSupabase(page, state)

  await loginInBrowser(page, mockEmployees.A)
  for (const route of ['/employee', '/access-denied']) {
    await page.goto(route)
    await checkLayoutAtEveryViewport(page, route, test.info(), route === '/employee' ? 'employee-accessibility' : null)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/employee')
  await expect(page.getByRole('link', { name: 'Employee workspace' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Manager Review' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Add a use case' }).click()
  await expect(page.getByLabel('Title (required)')).toBeFocused()
  const addFormBox = await page.locator('.use-case-form-panel').boundingBox()
  expect(addFormBox.x).toBeGreaterThanOrEqual(0)
  expect(addFormBox.x + addFormBox.width).toBeLessThanOrEqual(1440)

  const managerContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' })
  const managerPage = await managerContext.newPage()
  await managerPage.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)) return route.fallback()
    return route.abort('blockedbyclient')
  })
  await installMockSupabase(managerPage, state)
  await loginInBrowser(managerPage, mockEmployees.M)

  await managerPage.goto('/manager')
  await expect(managerPage.getByRole('link', { name: 'Manager Review' })).toBeVisible()
  await expect(managerPage.getByRole('link', { name: 'Manager Dashboard' })).toBeVisible()
  await checkLayoutAtEveryViewport(managerPage, '/manager', test.info(), null)

  await managerPage.goto('/manager/dashboard')
  await expect(managerPage.getByRole('heading', { name: 'Manager Dashboard' })).toBeVisible()
  const totalUseCasesMetric = managerPage.locator('.dashboard-metric').filter({ has: managerPage.getByRole('heading', { name: 'Total use cases' }) })
  await expect(totalUseCasesMetric).toContainText('16')
  await checkLayoutAtEveryViewport(managerPage, '/manager/dashboard', test.info(), 'manager-dashboard-16-records')
  await managerContext.close()
})
