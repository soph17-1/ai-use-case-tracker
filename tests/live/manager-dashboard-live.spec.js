import { expect, test } from '@playwright/test'
import { DASHBOARD_AI_TOOLS, DASHBOARD_STATUSES } from '../../src/features/dashboard/managerDashboardMetrics.js'
import {
  employeeCredentials,
  hasEmployeeTestAccounts,
  hasManagerTestAccount,
  loginInBrowser,
  signedInClient,
  signedInManagerClient,
  managerCredentials,
} from '../useCaseTestSupport.js'

const liveTestAccountsAvailable = hasEmployeeTestAccounts() && hasManagerTestAccount()
const PAGE_SIZE = 100
const columns = 'id, department_id, hours_saved_per_week, status, ai_tool, created_at, updated_at'

async function readOneCompletePass(client) {
  const records = []
  const ids = new Set()
  let total = null

  for (let offset = 0; total === null || offset < total; offset += PAGE_SIZE) {
    const { data, error, count } = await client
      .from('use_cases')
      .select(columns, { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1)

    if (error) throw error
    if (!Number.isInteger(count)) throw new Error('The live dataset did not return a verifiable count.')
    if (total === null) total = count
    if (count !== total) throw new Error('The live record count changed during the first verification pass.')

    const expectedLength = Math.min(PAGE_SIZE, Math.max(0, total - offset))
    if (!Array.isArray(data) || data.length !== expectedLength) {
      throw new Error('A live verification page was incomplete.')
    }
    for (const record of data) {
      if (!record.id || ids.has(record.id)) throw new Error('Live verification returned duplicate record IDs.')
      ids.add(record.id)
      records.push(record)
    }
    if (total === 0) break
  }
  if (records.length !== total) throw new Error('The live dataset could not be retrieved completely.')
  return records
}

function sameRecords(first, second) {
  return first.length === second.length && first.every((row, index) => {
    const other = second[index]
    return row.id === other.id
      && row.department_id === other.department_id
      && String(row.hours_saved_per_week) === String(other.hours_saved_per_week)
      && row.status === other.status
      && row.ai_tool === other.ai_tool
      && row.updated_at === other.updated_at
  })
}

async function readStableRecords(client) {
  const first = await readOneCompletePass(client)
  const second = await readOneCompletePass(client)
  if (!sameRecords(first, second)) throw new Error('The live dataset changed between verification passes.')
  return second
}

function calculateIndependently(records, departments) {
  const statusCounts = Object.fromEntries(DASHBOARD_STATUSES.map((status) => [status, 0]))
  const departmentHours = Object.fromEntries(departments.map(({ id, name }) => [name, 0]))
  const toolCounts = Object.fromEntries(DASHBOARD_AI_TOOLS.map((tool) => [tool, 0]))
  let inUseHours = 0

  for (const record of records) {
    const hours = Number(record.hours_saved_per_week)
    statusCounts[record.status] += 1
    const departmentName = departments.find(({ id }) => id === record.department_id)?.name ?? 'Unknown department'
    departmentHours[departmentName] = (departmentHours[departmentName] ?? 0) + hours
    toolCounts[record.ai_tool] += 1
    if (record.status === 'In use') inUseHours += hours
  }
  return { inUseHours, statusCounts, departmentHours, toolCounts }
}

function verifySkipped(error) {
  const message = String(error?.message ?? error)
  return /changed during|changed between|incomplete|duplicate|could not be retrieved completely|verifiable count/i.test(message)
}

test.describe('read-only live manager dashboard verification', () => {
  test.skip(!liveTestAccountsAvailable, 'The three dedicated Playwright test accounts are not configured.')

  test('matches displayed values to an independent calculation from complete authorized data', async ({ browser, page }) => {
    const manager = await signedInManagerClient()
    const employeeA = await signedInClient('A')
    const employeeB = await signedInClient('B')
    let employeeContext

    try {
      if (manager.profile.role !== 'manager') test.skip(true, 'The dedicated dashboard account is not assigned the manager role.')

      const [{ data: departments, error: departmentsError }, initialRecords] = await Promise.all([
        manager.client.from('departments').select('id, name').order('name'),
        readStableRecords(manager.client),
      ])
      if (departmentsError) throw departmentsError
      if (departments.length === 0) test.skip(true, 'No departments are available for live dashboard verification.')
      const expected = calculateIndependently(initialRecords, departments)

      await loginInBrowser(page, managerCredentials())
      await page.getByRole('link', { name: 'Manager Dashboard' }).click()
      await expect(page.getByRole('heading', { name: 'Manager Dashboard' })).toBeVisible()
      await page.locator('.dashboard-report, .dashboard-error').waitFor()
      if (await page.locator('.dashboard-error').count()) {
        const afterErrorRecords = await readStableRecords(manager.client)
        if (!sameRecords(initialRecords, afterErrorRecords)) {
          test.skip(true, 'The authorized live dataset changed while the dashboard was loading; no live comparison is reported.')
        }
        throw new Error('The dashboard could not complete its live data retrieval even though the independent dataset remained stable.')
      }
      await expect(page.locator('.dashboard-metric--lead .dashboard-metric__value')).toBeVisible()

      const finalRecords = await readStableRecords(manager.client)
      if (!sameRecords(initialRecords, finalRecords)) {
        test.skip(true, 'The authorized live dataset changed during dashboard verification; no live comparison is reported.')
      }

      const hoursFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
      const countFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
      await expect(page.locator('.dashboard-metric--lead .dashboard-metric__value > span').first())
        .toHaveText(hoursFormat.format(expected.inUseHours))
      await expect(page.locator('.dashboard-status-table tr')).toHaveCount(DASHBOARD_STATUSES.length)
      await expect(page.locator('.dashboard-metric--department .dashboard-bars__row')).toHaveCount(departments.length)
      await expect(page.locator('.dashboard-metric--tools .dashboard-bars__row')).toHaveCount(DASHBOARD_AI_TOOLS.length)

      for (const status of DASHBOARD_STATUSES) {
        const row = page.locator('.dashboard-status-table tr').filter({ hasText: status })
        await expect(row.locator('th')).toHaveText(status)
        await expect(row.locator('td')).toHaveText(countFormat.format(expected.statusCounts[status]))
      }

      for (const [department, hours] of Object.entries(expected.departmentHours)) {
        const row = page.locator('.dashboard-metric--department .dashboard-bars__row').filter({ hasText: department })
        await expect(row.locator('.dashboard-bars__value')).toHaveText(`${hoursFormat.format(hours)} h/week`)
      }

      for (const tool of DASHBOARD_AI_TOOLS) {
        const row = page.locator('.dashboard-metric--tools .dashboard-bars__row').filter({ hasText: tool })
        const count = expected.toolCounts[tool]
        await expect(row.locator('.dashboard-bars__value')).toHaveText(`${countFormat.format(count)} ${count === 1 ? 'use case' : 'use cases'}`)
      }

      employeeContext = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' })
      const employeePage = await employeeContext.newPage()
      await loginInBrowser(employeePage, employeeCredentials('A'))
      await employeePage.goto('/manager/dashboard')
      await expect(employeePage).toHaveURL(/\/access-denied$/)
      await expect(employeePage.getByRole('heading', { name: 'Manager access is required' })).toBeVisible()

      const distinctStatuses = new Set(initialRecords.map(({ status }) => status)).size
      const distinctTools = new Set(initialRecords.map(({ ai_tool }) => ai_tool)).size
      const distinctDepartments = new Set(initialRecords.map(({ department_id }) => department_id)).size
      console.info(`Read-only live dashboard check: ${initialRecords.length} records; ${departments.length} departments; distinct status/tool/department counts ${distinctStatuses}/${distinctTools}/${distinctDepartments}.`)
      if (distinctStatuses < 2 || distinctTools < 2 || distinctDepartments < 2) {
        test.info().annotations.push({
          type: 'live dataset variation',
          description: 'The dashboard matched the authorized live data, but the dataset lacks enough status, tool, or department variation to exercise those comparisons live.',
        })
      }
      test.info().annotations.push({
        type: 'live verification',
        description: `Read-only comparison passed for ${initialRecords.length} authorized use cases and ${departments.length} departments.`,
      })
    } catch (error) {
      if (verifySkipped(error)) test.skip(true, `Live verification was inconclusive: ${error.message}`)
      throw error
    } finally {
      await employeeContext?.close()
      await Promise.allSettled([
        manager.client.auth.signOut(),
        employeeA.client.auth.signOut(),
        employeeB.client.auth.signOut(),
      ])
    }
  })
})
