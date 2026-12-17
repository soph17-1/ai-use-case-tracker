import { expect, test } from './fixtures.js'
import { createMockSupabaseState, installMockSupabase, mockEmployees, mockDepartmentId } from '../mockSupabase.js'
import { loginInBrowser } from '../useCaseTestSupport.js'

const longText = 'This representative workflow description is intentionally long so the first column wraps naturally without changing the widths or alignment of the hours, status, feedback, and actions columns. '.repeat(4)
const scenarios = {
  one: [
    ['Drafting weekly status summaries', 'Turn project notes into a concise weekly update for the team.', 'ChatGPT', 2.5, 'In use', 'Useful first draft.'],
  ],
  three: [
    ['Drafting first-pass lead briefs', 'Create initial lead briefs from meeting notes to speed up sales follow-up.', 'ChatGPT', 4.5, 'In use', 'Great impact. Keep using and track results.'],
    ['Summarizing discovery calls', 'Turn discovery call notes into a short summary with key takeaways and next steps.', 'Claude', 1.25, 'Testing', 'Good start. Test for a few more calls.'],
    ['Preparing renewal checklists', 'Generate a checklist for upcoming client renewals based on account details.', 'Copilot', 0, 'Idea', null],
  ],
  long: [
    [`Preparing detailed cross-department quarterly planning and review summaries ${'for senior stakeholders '.repeat(3)}`, longText, 'Gemini', 12.75, 'Testing', longText],
  ],
}

function fixtureCases(rows, ownerId) {
  return rows.map(([title, problem, aiTool, hours, status, comment], index) => ({
    id: `81000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    user_id: ownerId,
    title,
    problem,
    ai_tool: aiTool,
    department_id: mockDepartmentId,
    hours_saved_per_week: hours,
    status,
    manager_comment: comment,
    created_at: new Date(Date.UTC(2026, 11, 16 - index, 12)).toISOString(),
    updated_at: new Date(Date.UTC(2026, 11, 16 - index, 12)).toISOString(),
  }))
}

async function verifyColumnGeometry(page) {
  const geometry = await page.evaluate(() => {
    const header = [...document.querySelectorAll('.use-case-table thead th')]
    const row = [...document.querySelectorAll('.use-case-table tbody tr:first-child > *')]
    const headerEdges = header.map((element) => {
      const { left, right } = element.getBoundingClientRect()
      return [left, right]
    })
    const rowEdges = row.map((element) => {
      const { left, right } = element.getBoundingClientRect()
      return [left, right]
    })
    const actionGroup = document.querySelector('.use-case-table tbody .use-case-entry__actions--desktop')
    const actionCell = row.at(-1)
    return {
      headerEdges,
      rowEdges,
      hoursHeaderAlignment: getComputedStyle(header[2]).textAlign,
      hoursCellAlignment: getComputedStyle(row[2]).textAlign,
      actionHeaderAlignment: getComputedStyle(header[5]).textAlign,
      actionGroupRight: actionGroup.getBoundingClientRect().right,
      actionCellRight: actionCell.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(actionCell).paddingRight),
      cellVerticalAlignment: row.map((element) => getComputedStyle(element).verticalAlign),
    }
  })
  if (process.env.ALIGNMENT_ASSERT !== 'false') {
    expect(geometry.headerEdges).toHaveLength(6)
    expect(geometry.rowEdges).toHaveLength(6)
    geometry.headerEdges.forEach(([left, right], index) => {
      expect(Math.abs(left - geometry.rowEdges[index][0])).toBeLessThan(1)
      expect(Math.abs(right - geometry.rowEdges[index][1])).toBeLessThan(1)
    })
    expect(geometry.hoursHeaderAlignment).toBe('right')
    expect(geometry.hoursCellAlignment).toBe('right')
    expect(geometry.actionHeaderAlignment).toBe('right')
    expect(Math.abs(geometry.actionGroupRight - geometry.actionCellRight)).toBeLessThan(1)
    expect(geometry.cellVerticalAlignment.every((alignment) => alignment === 'top')).toBe(true)
  }
  return geometry
}

async function verifyActionLabelGeometry(page) {
  const buttons = page.locator('.use-case-entry__actions--desktop .use-case-icon-action')
  const buttonCount = await buttons.count()
  expect(buttonCount).toBeGreaterThan(0)
  expect(buttonCount % 2).toBe(0)
  for (const button of await buttons.all()) {
    const label = button.locator('span')
    const geometry = await button.evaluate((element) => {
      const labelElement = element.querySelector('span')
      const range = document.createRange()
      range.selectNodeContents(labelElement)
      const rects = [...range.getClientRects()]
      const buttonRect = element.getBoundingClientRect()
      const labelRect = labelElement.getBoundingClientRect()
      const iconRect = element.querySelector('svg').getBoundingClientRect()
      return {
        rectCount: rects.length,
        labelHeight: labelRect.height,
        buttonHeight: buttonRect.height,
        iconTop: iconRect.top,
        labelTop: labelRect.top,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        whiteSpace: getComputedStyle(labelElement).whiteSpace,
      }
    })
    expect(geometry.rectCount).toBe(1)
    expect(geometry.whiteSpace).toBe('nowrap')
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 1)
    expect(Math.abs(geometry.iconTop - geometry.labelTop)).toBeLessThan(2)
    expect(geometry.labelHeight).toBeLessThanOrEqual(geometry.buttonHeight)
  }
}

async function openRecords(page, state, scenarioName) {
  state.casesByOwner.set(mockEmployees.A.id, fixtureCases(scenarios[scenarioName], mockEmployees.A.id))
  await page.reload()
  await expect(page.getByRole('heading', { name: `My use cases (${scenarios[scenarioName].length})` })).toBeVisible()
}

async function captureState(page, testInfo, name, isFormOpen) {
  if (isFormOpen) {
    await page.getByRole('button', { name: 'Add a use case' }).first().click()
    await expect(page.getByLabel('Title (required)')).toBeFocused()
  }

  if (page.viewportSize().width > 1100) {
    await verifyColumnGeometry(page)
    if (page.viewportSize().width >= 1200) {
      const actions = page.locator('.use-case-entry__actions--desktop').first()
      const edit = actions.getByRole('button', { name: /^Edit use case:/ })
      const remove = actions.getByRole('button', { name: /^Delete use case:/ })
      const [editBox, removeBox] = await Promise.all([edit.boundingBox(), remove.boundingBox()])
      expect(Math.abs(editBox.y - removeBox.y) < 1 || editBox.y < removeBox.y).toBeTruthy()
      await verifyActionLabelGeometry(page)
    }
  }
  if (isFormOpen && page.viewportSize().width === 1440) {
    const [listBox, formBox] = await Promise.all([
      page.locator('.use-cases-list-section').boundingBox(),
      page.locator('.use-case-form-panel').boundingBox(),
    ])
    expect(Math.abs(listBox.y - formBox.y)).toBeLessThan(1)
    expect(listBox.right ?? (listBox.x + listBox.width)).toBeLessThan(formBox.x)
  }
  const list = page.locator('.use-cases-list-section')
  const listHeight = await list.evaluate((element) => Math.round(element.getBoundingClientRect().height))
  const minHeight = await list.evaluate((element) => getComputedStyle(element).minHeight)
  if (process.env.ALIGNMENT_ASSERT !== 'false') {
    expect(minHeight).toBe('0px')
    if (page.viewportSize().width >= 1200 && name.includes('desktop') && !name.includes('long')) {
      expect(listHeight).toBeLessThan(688)
    }
  }

  await page.screenshot({ path: testInfo.outputPath(`${name}-${isFormOpen ? 'open' : 'closed'}.png`), fullPage: true })
  if (isFormOpen) await page.getByRole('button', { name: 'Cancel' }).click()
}

test('mocked employee column alignment across record counts, form states, and viewports', async ({ page }, testInfo) => {
  const state = createMockSupabaseState()
  state.casesByOwner.set(mockEmployees.A.id, fixtureCases(scenarios.one, mockEmployees.A.id))
  await installMockSupabase(page, state)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await loginInBrowser(page, mockEmployees.A)

  for (const scenarioName of ['one', 'three', 'long']) {
    await openRecords(page, state, scenarioName)
    await captureState(page, testInfo, `employee-${scenarioName}-desktop-1440`, false)
    await captureState(page, testInfo, `employee-${scenarioName}-desktop-1440`, true)
  }

  for (const width of [1200, 1280, 1600]) {
    await page.setViewportSize({ width, height: 1000 })
    await openRecords(page, state, 'long')
    await captureState(page, testInfo, `employee-long-desktop-${width}`, false)
    await captureState(page, testInfo, `employee-long-desktop-${width}`, true)
  }

  await openRecords(page, state, 'three')
  for (const viewport of [{ width: 1024, height: 900 }, { width: 820, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 800 }, { width: 720, height: 450 }]) {
    await page.setViewportSize(viewport)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await captureState(page, testInfo, viewport.width === 720 ? 'employee-three-200-percent-zoom-reflow-equivalent-720x450' : `employee-three-${viewport.width}`, false)
    await captureState(page, testInfo, viewport.width === 720 ? 'employee-three-200-percent-zoom-reflow-equivalent-720x450' : `employee-three-${viewport.width}`, true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
  }
})

test('employee records expose one accessible data presentation per viewport', async ({ page }) => {
  const state = createMockSupabaseState()
  state.casesByOwner.set(mockEmployees.A.id, fixtureCases(scenarios.three, mockEmployees.A.id))
  await installMockSupabase(page, state)
  await page.setViewportSize({ width: 1440, height: 900 })
  await loginInBrowser(page, mockEmployees.A)

  const table = page.getByRole('table', { name: /Your AI use cases, newest first/ })
  await expect(table).toBeVisible()
  await expect(table.getByRole('columnheader')).toHaveCount(6)
  await expect(table.getByRole('columnheader', { name: 'Hours / week' })).toBeVisible()
  await expect(table.getByRole('rowheader', { name: /Drafting first-pass lead briefs/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit use case: Drafting first-pass lead briefs' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Delete use case: Drafting first-pass lead briefs' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'My use cases' })).toHaveCount(0)

  await page.setViewportSize({ width: 1024, height: 900 })
  await expect(table).toHaveCount(0)
  const tabletList = page.getByRole('list', { name: 'My use cases' })
  await expect(tabletList).toBeVisible()
  await expect(tabletList.getByRole('listitem')).toHaveCount(3)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(table).toHaveCount(0)
  const mobileList = page.getByRole('list', { name: 'My use cases' })
  await expect(mobileList).toBeVisible()
  await expect(mobileList.getByRole('listitem')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Edit use case: Drafting first-pass lead briefs' })).toHaveCount(0)
  await mobileList.getByText('View details and actions for Drafting first-pass lead briefs').click()
  await expect(mobileList.getByText('Problem description').first()).toBeVisible()
  await expect(mobileList.getByRole('button', { name: 'Edit use case: Drafting first-pass lead briefs' })).toBeVisible()
  await expect(mobileList.getByRole('button', { name: 'Delete use case: Drafting first-pass lead briefs' })).toBeVisible()
})
