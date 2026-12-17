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

const sampleRecords = [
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
]

function seedRepresentativeUseCases(state) {
  state.departments = departments
  for (const records of state.casesByOwner.values()) records.splice(0)

  sampleRecords.forEach(([department, title, aiTool, hours, status], index) => {
    const owner = index % 2 === 0 ? mockEmployees.A : mockEmployees.B
    const createdAt = new Date(Date.UTC(2026, 11, 1, 12, index)).toISOString()
    state.casesByOwner.get(owner.id).push({
      id: `71000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      user_id: owner.id,
      title,
      problem: `Representative sample workflow for ${title.toLowerCase()}.`,
      ai_tool: aiTool,
      department_id: departments.find((item) => item.name === department).id,
      hours_saved_per_week: hours,
      status,
      manager_comment: null,
      created_at: createdAt,
      updated_at: createdAt,
    })
  })

  const createdAt = '2026-12-16T12:00:00.000Z'
  state.casesByOwner.get(mockEmployees.M.id).push({
    id: '71000000-0000-4000-8000-000000000016',
    user_id: mockEmployees.M.id,
    title: 'Additional HR impact sample',
    problem: 'An extra fictional record for layout coverage.',
    ai_tool: 'ChatGPT',
    department_id: departments.find((item) => item.name === 'HR').id,
    hours_saved_per_week: 12,
    status: 'In use',
    manager_comment: 'Sample review comment.',
    created_at: createdAt,
    updated_at: createdAt,
  })
}

async function openWorkspace(page, user, path) {
  const state = createMockSupabaseState()
  seedRepresentativeUseCases(state)
  await installMockSupabase(page, state)
  await loginInBrowser(page, user)
  await page.goto(path)
  await expect(page.locator('.workspace-sidebar')).toBeVisible()
  return state
}

const viewports = [
  { name: 'desktop', width: 1440, height: 960 },
  { name: 'tablet', width: 820, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
]

test('manager sidebar and top navigation retain routes, focus, footer, and favicon at each viewport', async ({ page }, testInfo) => {
  const state = await openWorkspace(page, mockEmployees.M, '/manager')
  expect([...state.casesByOwner.values()].flat()).toHaveLength(16)

  await expect(page.getByRole('link', { name: 'Employee workspace' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Manager Review' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('link', { name: 'Manager Dashboard' })).toBeVisible()
  const sidebar = page.getByRole('complementary', { name: 'Workspace sidebar' })
  await expect(sidebar.getByText('Test Manager')).toBeVisible()
  await expect(sidebar.locator('.workspace-account__role')).toHaveText('manager')
  await expect(sidebar.getByRole('link', { name: /GitHub repository/ })).toHaveCount(0)

  const favicon = await page.request.get('/favicon.svg')
  expect(favicon.ok()).toBeTruthy()
  const faviconMarkup = await favicon.text()
  expect((faviconMarkup.match(/<rect/g) ?? []).length).toBe(4)
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg')

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await expect(page.getByRole('navigation', { name: 'Workspace navigation' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath(`manager-workspace-${viewport.name}.png`), fullPage: true })

    await page.getByRole('link', { name: 'Manager Dashboard' }).click()
    await expect(page.getByRole('link', { name: 'Manager Dashboard' })).toHaveAttribute('aria-current', 'page')
    await page.getByRole('link', { name: 'Manager Review' }).click()
    await expect(page.getByRole('link', { name: 'Manager Review' })).toHaveAttribute('aria-current', 'page')

    const footerLink = page.getByRole('link', { name: 'AI Use-Case Tracker on GitHub' })
    await footerLink.scrollIntoViewIfNeeded()
    await expect(footerLink).toBeVisible()
    await expect(footerLink).toHaveAttribute('href', 'https://github.com/soph17-1/ai-use-case-tracker')
    const footerPosition = await footerLink.evaluate((element) => getComputedStyle(element.closest('footer')).position)
    expect(footerPosition).not.toBe('fixed')
    await page.screenshot({ path: testInfo.outputPath(`manager-footer-${viewport.name}.png`) })
  }

  await page.keyboard.press('Tab')
  const focused = page.locator(':focus')
  await expect(focused).toBeVisible()
  const focusOutline = await focused.evaluate((element) => getComputedStyle(element).outlineStyle)
  expect(focusOutline).not.toBe('none')
})

test('employee navigation exposes only employee route at each viewport', async ({ page }, testInfo) => {
  await openWorkspace(page, mockEmployees.A, '/employee')
  await expect(page.getByRole('link', { name: 'Employee workspace' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('link', { name: 'Manager Review' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Manager Dashboard' })).toHaveCount(0)
  await expect(page.getByText('employee', { exact: true })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Workspace sidebar' }).getByRole('link', { name: /GitHub repository/ })).toHaveCount(0)

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.screenshot({ path: testInfo.outputPath(`employee-workspace-${viewport.name}.png`), fullPage: true })
  }
})

test('reduced motion keeps workspace navigation state, hover, and keyboard focus visible', async ({ page }) => {
  await openWorkspace(page, mockEmployees.M, '/manager')
  await page.emulateMedia({ reducedMotion: 'reduce' })

  const activeReviewLink = page.getByRole('link', { name: 'Manager Review' })
  await expect(activeReviewLink).toHaveAttribute('aria-current', 'page')
  expect(await activeReviewLink.evaluate((element) => getComputedStyle(element).transitionProperty)).toBe('none')

  const dashboardLink = page.getByRole('link', { name: 'Manager Dashboard' })
  await dashboardLink.hover()
  expect(await dashboardLink.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')

  await page.keyboard.press('Tab')
  await dashboardLink.focus()
  const focusStyle = await dashboardLink.evaluate((element) => ({
    visible: element.matches(':focus-visible'),
    outlineWidth: getComputedStyle(element).outlineWidth,
    outlineStyle: getComputedStyle(element).outlineStyle,
  }))
  expect(focusStyle.visible).toBe(true)
  expect(focusStyle.outlineWidth).toBe('3px')
  expect(focusStyle.outlineStyle).toBe('solid')
})
