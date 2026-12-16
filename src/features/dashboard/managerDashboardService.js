import { supabase, supabaseConfigurationError } from '../../lib/supabase.js'

const PAGE_SIZE = 100
const dashboardColumns = 'id, department_id, hours_saved_per_week, status, ai_tool, created_at, updated_at'

function requireDashboardService(userId) {
  if (supabaseConfigurationError || !supabase) throw new Error('The dashboard data service is unavailable.')
  if (typeof userId !== 'string' || !userId) throw new Error('A signed-in manager is required.')
}

async function readCompletePass() {
  const rows = []
  const ids = new Set()
  let expectedCount = null

  for (let offset = 0; expectedCount === null || offset < expectedCount; offset += PAGE_SIZE) {
    const { data, error, count } = await supabase
      .from('use_cases')
      .select(dashboardColumns, { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1)

    if (error) throw error
    if (!Number.isInteger(count) || count < 0) {
      throw new Error('The dashboard could not verify how many use cases are available. Refresh to try again.')
    }
    if (expectedCount === null) expectedCount = count
    else if (count !== expectedCount) {
      throw new Error('Use cases changed while the dashboard was loading. Refresh to try again.')
    }

    const expectedPageLength = Math.min(PAGE_SIZE, Math.max(0, expectedCount - offset))
    if (!Array.isArray(data) || data.length !== expectedPageLength) {
      throw new Error('The dashboard received an incomplete page of use cases. Refresh to try again.')
    }

    for (const row of data) {
      if (typeof row.id !== 'string' || ids.has(row.id)) {
        throw new Error('The dashboard received duplicate or incomplete use-case records. Refresh to try again.')
      }
      ids.add(row.id)
      rows.push(row)
    }
    if (expectedCount === 0) break
  }

  if (rows.length !== expectedCount || ids.size !== expectedCount) {
    throw new Error('The dashboard could not verify that every use case was retrieved. Refresh to try again.')
  }
  return rows
}

function recordsMatch(first, second) {
  if (first.length !== second.length) return false
  return first.every((row, index) => {
    const other = second[index]
    return row.id === other.id
      && row.department_id === other.department_id
      && String(row.hours_saved_per_week) === String(other.hours_saved_per_week)
      && row.status === other.status
      && row.ai_tool === other.ai_tool
      && row.created_at === other.created_at
      && row.updated_at === other.updated_at
  })
}

export async function getManagerDashboardUseCases(userId) {
  requireDashboardService(userId)

  const firstPass = await readCompletePass()
  const confirmationPass = await readCompletePass()
  if (!recordsMatch(firstPass, confirmationPass)) {
    throw new Error('Use cases changed while the dashboard was loading. Refresh to try again.')
  }
  return confirmationPass
}

export const managerDashboardPageSize = PAGE_SIZE
