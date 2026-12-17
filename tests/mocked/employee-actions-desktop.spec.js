import { expect, test } from './fixtures.js'
import { createMockSupabaseState, installMockSupabase, mockDepartmentId, mockEmployees } from '../mockSupabase.js'
import { employeeTableRow, loginInBrowser } from '../useCaseTestSupport.js'

function fixtureCase(id, title) {
  return {
    id,
    user_id: mockEmployees.A.id,
    title,
    problem: 'A repetitive workplace task takes manual effort.',
    ai_tool: 'ChatGPT',
    department_id: mockDepartmentId,
    hours_saved_per_week: 3.5,
    status: 'Idea',
    manager_comment: null,
    created_at: '2026-12-16T12:00:00.000Z',
    updated_at: '2026-12-16T12:00:00.000Z',
  }
}

async function openEmployeeWorkspace(page, state, viewport = 1440) {
  state.casesByOwner.set(mockEmployees.A.id, [
    fixtureCase('81000000-0000-4000-8000-000000000001', 'Automating weekly project reports'),
    fixtureCase('81000000-0000-4000-8000-000000000002', `Preparing a very long title ${'for the quarterly project review '.repeat(5)}`),
  ])
  await installMockSupabase(page, state)
  await page.setViewportSize({ width: viewport, height: 1000 })
  await loginInBrowser(page, mockEmployees.A)
}

test('desktop delete dialog preserves focus, supports Escape, and restores focus on Cancel', async ({ page }, testInfo) => {
  const state = createMockSupabaseState()
  await openEmployeeWorkspace(page, state)
  const title = `Preparing a very long title ${'for the quarterly project review '.repeat(5)}`
  const row = employeeTableRow(page, title)
  const trigger = row.getByRole('button', { name: `Delete use case: ${title}` })
  await trigger.click()

  const dialog = page.getByRole('dialog', { name: 'Delete use case?' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(title)
  await expect(dialog.getByText('This action cannot be undone.')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  const deleteButton = dialog.getByRole('button', { name: 'Delete permanently' })
  await page.keyboard.press('Tab')
  await expect(deleteButton).toBeFocused()
  const focusStyle = await deleteButton.evaluate((element) => {
    const style = getComputedStyle(element)
    return { width: style.outlineWidth, style: style.outlineStyle }
  })
  expect(focusStyle).toEqual({ width: '3px', style: 'solid' })
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.screenshot({ path: testInfo.outputPath('employee-desktop-delete-dialog-long-title.png'), fullPage: true })

  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(trigger).toBeFocused()

  await trigger.click()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).not.toBeVisible()
  await expect(trigger).toBeFocused()
  await expect(row.getByRole('rowheader', { name: title })).toBeVisible()
})

test('desktop delete dialog stays compact, centered, and readable at desktop widths', async ({ page }, testInfo) => {
  const state = createMockSupabaseState()
  await openEmployeeWorkspace(page, state)
  const title = `Preparing a very long title ${'for the quarterly project review '.repeat(5)}`

  for (const width of [1200, 1280, 1440, 1600]) {
    await page.setViewportSize({ width, height: 1000 })
    await employeeTableRow(page, title).getByRole('button', { name: `Delete use case: ${title}` }).click()
    const dialog = page.getByRole('dialog', { name: 'Delete use case?' })
    await expect(dialog).toBeVisible()

    const geometry = await dialog.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const heading = element.querySelector('h2')
      const icon = element.querySelector('.use-case-delete-dialog__icon')
      const lead = element.querySelector('.use-case-delete-dialog__lead')
      const record = element.querySelector('.use-case-delete-dialog__record')
      const footer = element.querySelector('.use-case-delete-dialog__footer')
      const buttons = [...footer.querySelectorAll('button')].map((button) => {
        const buttonRect = button.getBoundingClientRect()
        return { right: buttonRect.right, height: buttonRect.height }
      })
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        padding: getComputedStyle(element).padding,
        headingSize: getComputedStyle(heading).fontSize,
        iconWidth: icon.getBoundingClientRect().width,
        iconHeight: icon.getBoundingClientRect().height,
        bodySize: getComputedStyle(lead).fontSize,
        recordSize: getComputedStyle(record).fontSize,
        recordScrollsHorizontally: record.scrollWidth > record.clientWidth,
        recordLineCount: (() => {
          const range = document.createRange()
          range.selectNodeContents(record)
          return range.getClientRects().length
        })(),
        footerRight: footer.getBoundingClientRect().right,
        buttons,
      }
    })

    expect(geometry.width).toBeLessThanOrEqual(460)
    expect(geometry.width).toBe(460)
    expect(Math.abs(geometry.x + geometry.width / 2 - geometry.viewportWidth / 2)).toBeLessThan(1)
    expect(Math.abs(geometry.y + geometry.height / 2 - geometry.viewportHeight / 2)).toBeLessThan(1)
    expect(geometry.padding).toBe('24px')
    expect(geometry.headingSize).toBe('24px')
    expect(geometry.iconWidth).toBe(44)
    expect(geometry.iconHeight).toBe(44)
    expect(['14px', '15px', '16px']).toContain(geometry.bodySize)
    expect(['14px', '15px', '16px']).toContain(geometry.recordSize)
    expect(geometry.recordScrollsHorizontally).toBeFalsy()
    expect(geometry.recordLineCount).toBeGreaterThan(1)
    expect(geometry.height).toBeLessThan(420)
    expect(geometry.buttons.every(({ height }) => height >= 44)).toBeTruthy()
    expect(geometry.buttons.at(-1).right).toBeLessThanOrEqual(geometry.footerRight + 1)
    await page.screenshot({ path: testInfo.outputPath(`employee-delete-compact-${width}.png`), fullPage: true })
    await dialog.getByRole('button', { name: 'Cancel' }).click()
  }
})

test('desktop delete dialog keeps edit draft after cancel and failed deletion, then deletes on confirmation', async ({ page }, testInfo) => {
  const state = createMockSupabaseState()
  await openEmployeeWorkspace(page, state)
  const editedTitle = 'Automating weekly project reports'
  const editRow = employeeTableRow(page, editedTitle)
  await editRow.getByRole('button', { name: `Edit use case: ${editedTitle}` }).click()
  const titleInput = page.getByLabel('Title (required)')
  await titleInput.fill('Unsaved employee draft')

  const deletingTitle = `Preparing a very long title ${'for the quarterly project review '.repeat(5)}`
  const deletingRow = employeeTableRow(page, deletingTitle)
  await deletingRow.getByRole('button', { name: `Delete use case: ${deletingTitle}` }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete use case?' })
  await expect(dialog).toContainText(deletingTitle)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(titleInput).toHaveValue('Unsaved employee draft')

  await deletingRow.getByRole('button', { name: `Delete use case: ${deletingTitle}` }).click()
  state.failNextDelete = true
  await dialog.getByRole('button', { name: 'Delete permanently' }).click()
  await expect(dialog.getByRole('alert')).toContainText('not deleted')
  await expect(dialog).toBeVisible()
  await expect(titleInput).toHaveValue('Unsaved employee draft')
  await page.screenshot({ path: testInfo.outputPath('employee-desktop-delete-dialog-failed.png'), fullPage: true })

  await dialog.getByRole('button', { name: 'Delete permanently' }).click()
  await expect(dialog).not.toBeVisible()
  await expect(employeeTableRow(page, deletingTitle)).toHaveCount(0)
  await expect(titleInput).toHaveValue('Unsaved employee draft')
})

test('desktop action labels remain intact at supported widths with form open and closed', async ({ page }, testInfo) => {
  const state = createMockSupabaseState()
  await openEmployeeWorkspace(page, state)
  for (const width of [1200, 1280, 1440, 1600]) {
    await page.setViewportSize({ width, height: 1000 })
    for (const formOpen of [false, true]) {
      if (formOpen) {
        await page.getByRole('button', { name: 'Add a use case' }).click()
        await expect(page.getByLabel('Title (required)')).toBeFocused()
      }
      const group = page.locator('.use-case-entry__actions--desktop').first()
      const edit = group.getByRole('button', { name: /^Edit use case:/ })
      const remove = group.getByRole('button', { name: /^Delete use case:/ })
      const groupWidth = await group.evaluate((element) => element.clientWidth)
      const [editBox, removeBox] = await Promise.all([edit.boundingBox(), remove.boundingBox()])
      const sideBySideFits = editBox.width + removeBox.width + 8 <= groupWidth
      if (sideBySideFits) expect(Math.abs(editBox.y - removeBox.y)).toBeLessThan(1)
      else expect(removeBox.y).toBeGreaterThan(editBox.y)
      for (const button of [edit, remove]) {
        const geometry = await button.evaluate((element) => {
          const label = element.querySelector('span')
          const range = document.createRange()
          range.selectNodeContents(label)
          const labelRects = [...range.getClientRects()]
          const buttonRect = element.getBoundingClientRect()
          const labelRect = label.getBoundingClientRect()
          const iconRect = element.querySelector('svg').getBoundingClientRect()
          return {
            labelRects: labelRects.length,
            buttonRight: buttonRect.right,
            labelRight: labelRect.right,
            buttonWidth: buttonRect.width,
            iconAndLabelShareRow: Math.abs(iconRect.top - labelRect.top) < 2,
            text: label.textContent,
          }
        })
        expect(geometry.labelRects, `${geometry.text} must render on one line at ${width}px`).toBe(1)
        expect(geometry.labelRight).toBeLessThanOrEqual(geometry.buttonRight + 1)
        expect(geometry.iconAndLabelShareRow).toBeTruthy()
        expect(geometry.buttonWidth).toBeGreaterThan(40)
      }
      await page.screenshot({ path: testInfo.outputPath(`employee-actions-${width}-${formOpen ? 'form-open' : 'form-closed'}.png`), fullPage: true })
      if (formOpen) await page.getByRole('button', { name: 'Cancel' }).click()
    }
  }
})

test('tablet and mobile keep the existing inline delete confirmation', async ({ page }, testInfo) => {
  const state = createMockSupabaseState()
  await openEmployeeWorkspace(page, state, 820)
  for (const viewport of [{ width: 820, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    const title = 'Automating weekly project reports'
    const card = page.getByRole('list', { name: 'My use cases' }).getByRole('listitem').filter({ hasText: title })
    const details = card.locator('details')
    if (!(await details.evaluate((element) => element.open))) await card.locator('summary').click()
    await card.getByRole('button', { name: `Delete use case: ${title}` }).click()
    await expect(card.locator('.use-case-delete-confirmation')).toContainText(title)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath(`employee-inline-delete-${viewport.width}.png`), fullPage: true })
    await card.getByRole('button', { name: 'Keep use case' }).click()
  }
})
