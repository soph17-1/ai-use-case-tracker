import { expect, test } from './fixtures.js'
import { validateUseCase } from '../../src/features/use-cases/useCaseValidation.js'
import { employeeMobileCard, employeeTableRow, loginInBrowser, makeTestTitle } from '../useCaseTestSupport.js'
import {
  createMockSupabaseState,
  installMockSupabase,
  managerFeedbackFixture,
  mockEmployees,
} from '../mockSupabase.js'

const departmentOptions = [{ id: 'department-fixture' }]
const baseValues = {
  title: 'Invoice review',
  problem: 'Manual checks take time.',
  ai_tool: 'ChatGPT',
  department_id: 'department-fixture',
}

test('weekly hours validation accepts zero and fractions', () => {
  for (const hours of ['0', '0.25', '2.75']) {
    const result = validateUseCase(
      { ...baseValues, hours_saved_per_week: hours },
      departmentOptions,
      'ready',
    )
    expect(result.errors.hours_saved_per_week).toBeUndefined()
    expect(result.payload.hours_saved_per_week).toBe(Number(hours))
  }
})

test('weekly hours validation rejects empty, negative, and non-finite input', () => {
  for (const hours of ['', '-0.25', 'Infinity', '-Infinity', 'NaN']) {
    const result = validateUseCase(
      { ...baseValues, hours_saved_per_week: hours },
      departmentOptions,
      'ready',
    )
    expect(result.errors.hours_saved_per_week).toBeTruthy()
    expect(result.payload).toBeNull()
  }
})

test('title and problem are required', () => {
  const result = validateUseCase(
    {
      ...baseValues,
      title: '   ',
      problem: '',
      hours_saved_per_week: '0',
    },
    departmentOptions,
    'ready',
  )
  expect(result.errors.title).toBeTruthy()
  expect(result.errors.problem).toBeTruthy()
  expect(result.payload).toBeNull()
})

test.describe('mocked employee use-case scenarios', () => {
  test('handles create, edit, input preservation, and confirmed deletion', async ({ page }) => {
    const state = createMockSupabaseState()
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.A)

    const title = makeTestTitle('mock-crud')
    const editedTitle = `${title} edited`
    await page.getByRole('button', { name: 'Add a use case' }).first().click()
    await expect(page.getByLabel('AI tool').locator('option')).toHaveText([
      'Choose a tool', 'ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other',
    ])
    await expect(page.getByLabel('Department').locator('option')).toHaveText([
      'Choose a department', 'Finance', 'Marketing',
    ])
    await fillUseCaseForm(page, title, '0.75')

    state.failNextPost = true
    await page.getByRole('button', { name: 'Save use case' }).click()
    await expect(page.getByRole('alert')).toContainText('database permissions')
    await expect(page.getByLabel('Title (required)')).toHaveValue(title)
    await expect(page.getByRole('spinbutton', { name: 'Hours saved per week' })).toHaveValue('0.75')

    await page.getByRole('button', { name: 'Save use case' }).click()
    const entry = employeeTableRow(page, title)
    await expect(entry.getByRole('rowheader', { name: title })).toBeVisible()
    await entry.getByRole('button', { name: `Edit use case: ${title}` }).click()
    await page.getByLabel('Title (required)').fill(editedTitle)
    await page.getByRole('spinbutton', { name: 'Hours saved per week' }).fill('1.25')

    state.failNextPatch = true
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('alert')).toContainText('database permissions')
    await expect(page.getByLabel('Title (required)')).toHaveValue(editedTitle)
    await expect(page.getByRole('spinbutton', { name: 'Hours saved per week' })).toHaveValue('1.25')

    const editedRecord = state.casesByOwner.get(mockEmployees.A.id).find((row) => row.title === title)
    const ownerRows = state.casesByOwner.get(mockEmployees.A.id)
    ownerRows.splice(ownerRows.indexOf(editedRecord), 1)
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('alert')).toContainText('not updated')
    await expect(page.getByLabel('Title (required)')).toHaveValue(editedTitle)
    ownerRows.unshift(editedRecord)

    await page.getByRole('button', { name: 'Save changes' }).click()
    const editedEntry = employeeTableRow(page, editedTitle)
    await expect(editedEntry.getByRole('rowheader', { name: editedTitle })).toBeVisible()
    await editedEntry.getByRole('button', { name: `Delete use case: ${editedTitle}` }).click()
    const deleteDialog = page.getByRole('dialog', { name: 'Delete use case?' })
    await expect(deleteDialog).toContainText(editedTitle)
    await expect(deleteDialog).toContainText('This action cannot be undone.')
    await deleteDialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(editedEntry.getByRole('rowheader', { name: editedTitle })).toBeVisible()

    await editedEntry.getByRole('button', { name: `Delete use case: ${editedTitle}` }).click()
    state.failNextDelete = true
    await deleteDialog.getByRole('button', { name: 'Delete permanently' }).click()
    await expect(deleteDialog.getByRole('alert')).toContainText('not deleted')
    await expect(deleteDialog).toBeVisible()
    await expect(editedEntry.getByRole('rowheader', { name: editedTitle })).toBeVisible()

    const mockedDeletedRow = ownerRows.find((row) => row.title === editedTitle)
    ownerRows.splice(ownerRows.indexOf(mockedDeletedRow), 1)
    await deleteDialog.getByRole('button', { name: 'Delete permanently' }).click()
    await expect(deleteDialog.getByRole('alert')).toContainText('not deleted')
    await expect(editedEntry.getByRole('rowheader', { name: editedTitle })).toBeVisible()

    ownerRows.unshift(mockedDeletedRow)
    await deleteDialog.getByRole('button', { name: 'Delete permanently' }).click()
    await expect(deleteDialog).not.toBeVisible()
    await expect(editedEntry.getByRole('rowheader', { name: editedTitle })).toHaveCount(0)
  })

  test('keeps two employee identities isolated', async ({ browser, page }) => {
    const state = createMockSupabaseState()
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.A)
    const title = makeTestTitle('mock-owner-a')
    await page.getByRole('button', { name: 'Add a use case' }).first().click()
    await fillUseCaseForm(page, title, '0.5')
    await page.getByRole('button', { name: 'Save use case' }).click()
    await expect(employeeTableRow(page, title).getByRole('rowheader', { name: title })).toBeVisible()

    const otherContext = await browser.newContext()
    try {
      const otherPage = await otherContext.newPage()
      await installMockSupabase(otherPage, state)
      await loginInBrowser(otherPage, mockEmployees.B)
      await expect(otherPage.getByRole('heading', { name: 'No use cases yet' })).toBeVisible()
      await expect(employeeTableRow(otherPage, title).getByRole('rowheader', { name: title })).toHaveCount(0)
    } finally {
      await otherContext.close()
    }
  })

  test('shows a manager feedback fixture as read-only employee information', async ({ page }, testInfo) => {
    const state = createMockSupabaseState({ includeFeedback: true })
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.A)

    const title = 'Reviewed sample case'
    const entry = employeeTableRow(page, title)
    await expect(entry.getByRole('rowheader', { name: title })).toBeVisible()
    await expect(entry).toContainText(managerFeedbackFixture)
    await expect(page.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath('employee-use-cases-desktop.png'), fullPage: true })

    await entry.getByRole('button', { name: `Edit use case: ${title}` }).click()
    await expect(page.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Cancel' }).click()

    await page.setViewportSize({ width: 390, height: 844 })
    const mobileEntry = employeeMobileCard(page, title)
    await mobileEntry.locator('details > summary', { hasText: title }).click()
    await expect(mobileEntry.getByText(managerFeedbackFixture, { exact: true })).toBeVisible()
    await mobileEntry.getByRole('button', { name: `Edit use case: ${title}` }).click()
    await expect(page.locator('[name="status"], [name="manager_comment"]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(mobileEntry.getByRole('button', { name: `Edit use case: ${title}` })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('employee-use-cases-phone.png'), fullPage: true })
  })

  test('keeps the employee workspace available to managers for their own use cases', async ({ page }) => {
    const state = createMockSupabaseState()
    await installMockSupabase(page, state)
    await loginInBrowser(page, mockEmployees.M)
    await expect(page).toHaveURL(/\/manager$/)
    await page.getByRole('link', { name: 'Employee workspace' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'My use cases' })).toBeVisible()
    const managerRecord = employeeTableRow(page, 'Manager-owned employee use case')
    await expect(managerRecord.getByRole('rowheader', { name: 'Manager-owned employee use case' })).toBeVisible()
  })
})

async function fillUseCaseForm(page, title, hours) {
  await page.getByLabel('Title (required)').fill(title)
  await page.getByLabel('Problem it solves (required)').fill('A repetitive workplace task takes manual effort.')
  await page.getByLabel('AI tool').selectOption('ChatGPT')
  await page.getByLabel('Department').selectOption({ index: 1 })
  await page.getByRole('spinbutton', { name: 'Hours saved per week' }).fill(hours)
}
