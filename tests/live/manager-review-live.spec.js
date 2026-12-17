import { expect, test } from '@playwright/test'
import {
  cleanupTestCases,
  employeeCredentials,
  hasEmployeeTestAccounts,
  hasManagerTestAccount,
  loginInBrowser,
  makeTestTitle,
  managerCredentials,
  signedInClient,
  signedInManagerClient,
} from '../useCaseTestSupport.js'

test.skip(
  !hasEmployeeTestAccounts() || !hasManagerTestAccount(),
  'Dedicated Employee A, Employee B, and manager test credentials are required.',
)

test('live Manager Review flow enforces visibility, filters, persistence, ownership, and scoped cleanup', async ({ browser, page }) => {
  let manager
  let employeeA
  let employeeB
  const titleA = makeTestTitle('manager-review-owner-a')
  const titleB = makeTestTitle('manager-review-owner-b')
  const createdForA = [titleA]
  const createdForB = [titleB]
  let employeeAContext
  let employeeBContext

  try {
    manager = await signedInManagerClient()
    test.skip(manager.profile.role !== 'manager', 'Assign the dedicated test profile manager role before running live review tests.')

    employeeA = await signedInClient('A')
    employeeB = await signedInClient('B')
    const [{ data: departments, error: departmentsError }, { data: profileA, error: profileAError }, { data: profileB, error: profileBError }] = await Promise.all([
      employeeA.client.from('departments').select('id, name').order('name'),
      employeeA.client.from('profiles').select('full_name').eq('id', employeeA.userId).single(),
      employeeB.client.from('profiles').select('full_name').eq('id', employeeB.userId).single(),
    ])
    if (departmentsError || profileAError || profileBError) throw new Error('Could not load test account profile data.')
    if ((departments ?? []).length < 2) test.skip(true, 'At least two departments are needed to verify department filtering.')

    const departmentA = departments[0]
    const departmentB = departments[1]
    const createOwnedCase = async (owner, title, department) => {
      const { data, error } = await owner.client
        .from('use_cases')
        .insert({
          user_id: owner.userId,
          title,
          problem: 'A dedicated Playwright test record for manager review.',
          ai_tool: 'ChatGPT',
          department_id: department.id,
          hours_saved_per_week: 0.25,
        })
        .select('id, user_id, title, department_id, status')
        .single()
      if (error || !data) throw new Error('Could not create an isolated employee-owned review fixture.')
      return data
    }

    const recordA = await createOwnedCase(employeeA, titleA, departmentA)
    const recordB = await createOwnedCase(employeeB, titleB, departmentB)
    expect(recordA.status).toBe('Idea')
    expect(recordB.status).toBe('Idea')

    await loginInBrowser(page, managerCredentials())
    const reviewRowA = page.getByRole('row').filter({ hasText: titleA })
    const reviewRowB = page.getByRole('row').filter({ hasText: titleB })
    await expect(reviewRowA).toContainText(profileA.full_name)
    await expect(reviewRowB).toContainText(profileB.full_name)

    await reviewRowB.locator('[id^="review-status-desktop-"]').selectOption('Testing')
    await reviewRowB.locator('[id^="review-comment-desktop-"]').fill('Testing feedback from the dedicated manager account.')
    await reviewRowB.getByRole('button', { name: 'Save review' }).click()
    await expect(reviewRowB.getByText('Review saved')).toBeVisible()

    const filters = page.getByRole('form', { name: 'Filter use cases' })
    const statusFilter = filters.getByLabel('Status', { exact: true })
    const departmentFilter = filters.getByLabel('Department', { exact: true })

    await statusFilter.selectOption('Testing')
    await expect(page.getByRole('row').filter({ hasText: titleB })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: titleA })).toHaveCount(0)

    await page.getByRole('button', { name: 'Reset filters' }).click()
    await departmentFilter.selectOption(departmentA.id)
    await expect(page.getByRole('row').filter({ hasText: titleA })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: titleB })).toHaveCount(0)

    await statusFilter.selectOption('Idea')
    await expect(page.getByRole('row').filter({ hasText: titleA })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: titleB })).toHaveCount(0)

    await page.getByRole('button', { name: 'Reset filters' }).click()
    await departmentFilter.selectOption(departmentB.id)
    await statusFilter.selectOption('Testing')
    await expect(page.getByRole('row').filter({ hasText: titleB })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: titleA })).toHaveCount(0)
    await page.getByRole('button', { name: 'Reset filters' }).click()

    const finalComment = 'Approved for a small team pilot; review results next week.'
    const currentRowA = page.getByRole('row').filter({ hasText: titleA })
    await currentRowA.locator('[id^="review-status-desktop-"]').selectOption('In use')
    await currentRowA.locator('[id^="review-comment-desktop-"]').fill(finalComment)
    await currentRowA.getByRole('button', { name: 'Save review' }).click()
    await expect(currentRowA.getByText('Review saved')).toBeVisible()

    const protectedContentAttempt = await manager.client
      .from('use_cases')
      .update({ title: `${titleA} unauthorized edit` })
      .eq('id', recordA.id)
      .select('id')
    expect(protectedContentAttempt.error).not.toBeNull()

    const ownershipAttempt = await manager.client
      .from('use_cases')
      .update({ user_id: manager.userId })
      .eq('id', recordA.id)
      .select('id')
    expect(ownershipAttempt.error).not.toBeNull()

    const deleteAttempt = await manager.client
      .from('use_cases')
      .delete()
      .eq('id', recordA.id)
      .select('id')
    expect(deleteAttempt.error).toBeNull()
    expect(deleteAttempt.data).toEqual([])

    const ownerVerification = await employeeA.client
      .from('use_cases')
      .select('id, user_id, status, manager_comment')
      .eq('id', recordA.id)
      .single()
    expect(ownerVerification.error).toBeNull()
    expect(ownerVerification.data.user_id).toBe(employeeA.userId)
    expect(ownerVerification.data.status).toBe('In use')
    expect(ownerVerification.data.manager_comment).toBe(finalComment)

    employeeAContext = await browser.newContext()
    const employeeAPage = await employeeAContext.newPage()
    await loginInBrowser(employeeAPage, employeeCredentials('A'))
    const ownEntry = employeeAPage.locator('.use-case-entry').filter({ hasText: titleA })
    await expect(ownEntry).toBeVisible()
    await ownEntry.locator('summary').click()
    await expect(ownEntry).toContainText('In use')
    await expect(ownEntry).toContainText(finalComment)
    await expect(employeeAPage.getByText(titleB, { exact: true })).toHaveCount(0)

    employeeBContext = await browser.newContext()
    const employeeBPage = await employeeBContext.newPage()
    await loginInBrowser(employeeBPage, employeeCredentials('B'))
    await expect(employeeBPage.getByText(titleB, { exact: true })).toBeVisible()
    await expect(employeeBPage.getByText(titleA, { exact: true })).toHaveCount(0)
    const otherOwnerRead = await employeeB.client.from('use_cases').select('id').eq('id', recordA.id)
    expect(otherOwnerRead.error).toBeNull()
    expect(otherOwnerRead.data).toEqual([])
  } finally {
    if (employeeA && createdForA.length) await cleanupTestCases(employeeA.client, employeeA.userId, createdForA)
    if (employeeB && createdForB.length) await cleanupTestCases(employeeB.client, employeeB.userId, createdForB)
    if (employeeA) await employeeA.client.auth.signOut()
    if (employeeB) await employeeB.client.auth.signOut()
    if (manager) await manager.client.auth.signOut()
    await employeeAContext?.close()
    await employeeBContext?.close()
  }
})
