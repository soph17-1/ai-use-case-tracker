const mockEmployees = {
  A: {
    id: '10000000-0000-4000-8000-000000000001',
    email: 'employee-a@example.test',
    password: 'mock-only-employee-a',
    fullName: 'Test Employee A',
  },
  B: {
    id: '20000000-0000-4000-8000-000000000002',
    email: 'employee-b@example.test',
    password: 'mock-only-employee-b',
    fullName: 'Test Employee B',
  },
  M: {
    id: '50000000-0000-4000-8000-000000000005',
    email: 'manager@example.test',
    password: 'mock-only-manager',
    fullName: 'Test Manager',
    role: 'manager',
  },
}

const mockDepartmentId = '30000000-0000-4000-8000-000000000003'
const managerFeedbackFixture = 'Manager feedback fixture: useful first draft.'
const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'access-control-allow-headers': 'apikey, authorization, content-type, x-client-info, prefer, accept',
  'access-control-expose-headers': 'content-range, x-total-count',
}

function base64Url(value) {
  return Buffer.from(value).toString('base64url')
}

function makeAccessToken(employee) {
  const now = Math.floor(Date.now() / 1000)
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64Url(JSON.stringify({
    sub: employee.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: employee.email,
    exp: now + 3600,
    iat: now,
  }))
  return `${header}.${payload}.mock-signature`
}

function sendJson(route, status, value) {
  return route.fulfill({
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
    body: JSON.stringify(value),
  })
}

function parseEqualsFilter(url, name) {
  const filter = url.searchParams.get(name) || ''
  return filter.startsWith('eq.') ? filter.slice(3) : null
}

export function createMockSupabaseState({ includeFeedback = false } = {}) {
  const casesByOwner = new Map([
    [mockEmployees.A.id, []],
    [mockEmployees.B.id, []],
    [mockEmployees.M.id, [{
      id: '60000000-0000-4000-8000-000000000006',
      user_id: mockEmployees.M.id,
      title: 'Manager-owned employee use case',
      problem: 'Managers can maintain their own records as employees.',
      ai_tool: 'Gemini',
      department_id: mockDepartmentId,
      hours_saved_per_week: 0,
      status: 'Idea',
      manager_comment: null,
      created_at: '2026-12-14T13:00:00.000Z',
      updated_at: '2026-12-14T13:00:00.000Z',
    }]],
  ])

  if (includeFeedback) {
    casesByOwner.get(mockEmployees.A.id).push({
      id: '40000000-0000-4000-8000-000000000004',
      user_id: mockEmployees.A.id,
      title: 'Reviewed sample case',
      problem: 'A sample entry with manager feedback.',
      ai_tool: 'Claude',
      department_id: mockDepartmentId,
      hours_saved_per_week: 1.5,
      status: 'Testing',
      manager_comment: managerFeedbackFixture,
      created_at: '2026-12-14T12:00:00.000Z',
      updated_at: '2026-12-14T12:00:00.000Z',
    })
  }

  return {
    casesByOwner,
    departments: [
      { id: mockDepartmentId, name: 'Finance' },
      { id: '30000000-0000-4000-8000-000000000005', name: 'Marketing' },
    ],
    departmentReadDelayMs: 0,
    failDepartmentReads: false,
    failNextSignup: false,
    failNextPost: false,
    failNextPatch: false,
    failNextDelete: false,
    failNextReviewPatch: false,
    noRowsNextReviewPatch: false,
    reviewUpdateCount: 0,
    dashboardReadCount: 0,
    dashboardPageIds: [],
    failDashboardAtOffset: null,
    truncateDashboardAtOffset: null,
    duplicateDashboardAtOffset: null,
    changeDashboardAfterFirstPage: false,
    changeDashboardCountAfterFirstPage: false,
  }
}

export { managerFeedbackFixture, mockDepartmentId, mockEmployees }

export async function installMockSupabase(page, state) {
  await page.route('**/auth/v1/**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders })

    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/token')) {
      const submitted = request.postDataJSON()
      const employee = Object.values(mockEmployees).find((candidate) => (
        candidate.email === submitted.email && candidate.password === submitted.password
      ))
      if (!employee) {
        return sendJson(route, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' })
      }

      return sendJson(route, 200, {
        access_token: makeAccessToken(employee),
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: `mock-refresh-${employee.id}`,
        user: {
          id: employee.id,
          aud: 'authenticated',
          role: 'authenticated',
          email: employee.email,
          app_metadata: { provider: 'email', providers: ['email'] },
          user_metadata: {},
          created_at: '2026-12-01T12:00:00.000Z',
        },
      })
    }

    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/signup')) {
      if (state.failNextSignup) {
        state.failNextSignup = false
        return sendJson(route, 400, { code: 'signup_failed', message: 'Mocked signup failure.' })
      }
      return sendJson(route, 400, { code: 'signup_not_fixture', message: 'This mocked suite does not create accounts.' })
    }

    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/logout')) {
      return sendJson(route, 200, {})
    }
    return sendJson(route, 404, { message: 'Unsupported mocked auth request.' })
  })

  await page.route('**/rest/v1/**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders })

    const url = new URL(request.url())
    const table = url.pathname.split('/').at(-1)
    if (table === 'departments' && request.method() === 'GET') {
      if (state.departmentReadDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, state.departmentReadDelayMs))
      }
      if (state.failDepartmentReads) {
        return sendJson(route, 500, { message: 'Mocked department read failure.' })
      }
      return sendJson(route, 200, state.departments)
    }

    const token = request.headers().authorization?.replace(/^Bearer\s+/i, '') || ''
    let tokenUserId = null
    try {
      tokenUserId = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).sub
    } catch {
      tokenUserId = null
    }
    const employee = Object.values(mockEmployees).find((candidate) => candidate.id === tokenUserId)

    if (!employee) return sendJson(route, 401, { message: 'Authentication required.' })

    if (table === 'profiles' && request.method() === 'GET') {
      return sendJson(route, 200, [{
        id: employee.id,
        full_name: employee.fullName,
        department_id: mockDepartmentId,
        role: employee.role || 'employee',
        created_at: '2026-12-01T12:00:00.000Z',
      }])
    }

    if (table === 'manager_list_use_cases' && request.method() === 'POST') {
      if (employee.role !== 'manager') {
        return sendJson(route, 403, { code: '42501', message: 'Manager role is required.' })
      }
      const filters = request.postDataJSON()
      const rows = [...state.casesByOwner.entries()].flatMap(([ownerId, records]) => {
        const author = Object.values(mockEmployees).find((candidate) => candidate.id === ownerId)
        return records
          .filter((record) => !filters.p_status || record.status === filters.p_status)
          .filter((record) => !filters.p_department_id || record.department_id === filters.p_department_id)
          .map((record) => ({
            id: record.id,
            title: record.title,
            problem: record.problem,
            ai_tool: record.ai_tool,
            department_id: record.department_id,
            hours_saved_per_week: record.hours_saved_per_week,
            status: record.status,
            manager_comment: record.manager_comment,
            author_full_name: author?.fullName ?? 'Unknown author',
          }))
      }).sort((left, right) => right.id.localeCompare(left.id))
      return sendJson(route, 200, rows)
    }

    if (table !== 'use_cases') return sendJson(route, 404, { message: 'Unsupported mocked table.' })
    const ownerId = parseEqualsFilter(url, 'user_id')
    const rowId = parseEqualsFilter(url, 'id')
    if (ownerId && ownerId !== employee.id) {
      return sendJson(route, 200, [])
    }

    const ownedCases = state.casesByOwner.get(employee.id)
    if (request.method() === 'GET') {
      const managerDashboardRequest = employee.role === 'manager' && !ownerId && !rowId
      let rows = managerDashboardRequest
        ? [...state.casesByOwner.values()].flat()
        : [...ownedCases]
      rows = rows
        .filter((record) => !rowId || record.id === rowId)
        .sort((left, right) => right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id))

      if (!managerDashboardRequest) return sendJson(route, 200, rows)

      const rangeHeader = request.headers().range || '0-99'
      const [rangeStart, rangeEnd] = rangeHeader.split('-').map(Number)
      const queryOffset = Number(url.searchParams.get('offset'))
      const queryLimit = Number(url.searchParams.get('limit'))
      const offset = Number.isInteger(queryOffset) ? queryOffset : Number.isInteger(rangeStart) ? rangeStart : 0
      const end = Number.isInteger(queryLimit) ? offset + queryLimit - 1 : Number.isInteger(rangeEnd) ? rangeEnd : offset + 99
      state.dashboardReadCount += 1
      if (state.failDashboardAtOffset === offset) {
        return sendJson(route, 500, { message: 'Mock dashboard page failure.' })
      }

      const total = rows.length
      let page = rows.slice(offset, end + 1)
      if (state.truncateDashboardAtOffset === offset) {
        page = page.slice(0, Math.max(0, page.length - 1))
      }
      if (state.duplicateDashboardAtOffset === offset) page = rows.slice(0, page.length)
      state.dashboardPageIds.push(page.map((record) => record.id))
      const response = await route.fulfill({
        status: 206,
        headers: {
          ...corsHeaders,
          'content-type': 'application/json',
          'content-range': total === 0
            ? '*/0'
            : `${offset}-${Math.min(total - 1, offset + page.length - 1)}/${total}`,
        },
        body: JSON.stringify(page),
      })
      if (offset === 0 && state.changeDashboardAfterFirstPage) {
        state.changeDashboardAfterFirstPage = false
        const record = rows[0]
        if (record) {
          record.hours_saved_per_week = Number(record.hours_saved_per_week) + 1
          record.updated_at = new Date(Date.parse(record.updated_at || record.created_at) + 1000).toISOString()
        }
      }
      if (offset === 0 && state.changeDashboardCountAfterFirstPage) {
        state.changeDashboardCountAfterFirstPage = false
        const owner = mockEmployees.A
        state.casesByOwner.get(owner.id).push({
          id: '79999999-0000-4000-8000-000000000001',
          user_id: owner.id,
          title: 'Concurrent dashboard record',
          problem: 'Inserted during pagination test.',
          ai_tool: 'Other',
          department_id: mockDepartmentId,
          hours_saved_per_week: 0,
          status: 'Idea',
          manager_comment: null,
          created_at: '2026-12-15T12:00:00.000Z',
          updated_at: '2026-12-15T12:00:00.000Z',
        })
      }
      return response
    }

    if (request.method() === 'POST') {
      if (state.failNextPost) {
        state.failNextPost = false
        return sendJson(route, 403, { code: '42501', message: 'Mock create failure.', details: null, hint: null })
      }
      const submitted = request.postDataJSON()
      if (submitted.user_id !== employee.id) {
        return sendJson(route, 403, { code: '42501', message: 'Owner mismatch.', details: null, hint: null })
      }
      const now = new Date().toISOString()
      const row = {
        id: crypto.randomUUID(),
        ...submitted,
        status: 'Idea',
        manager_comment: null,
        created_at: now,
        updated_at: now,
      }
      ownedCases.unshift(row)
      return sendJson(route, 201, row)
    }

    if (request.method() === 'PATCH') {
      if (employee.role === 'manager') {
        const submitted = request.postDataJSON()
        const isReviewUpdate = Object.keys(submitted).length > 0
          && Object.keys(submitted).every((key) => ['status', 'manager_comment'].includes(key))
        if (isReviewUpdate) {
          state.reviewUpdateCount += 1
          if (state.failNextReviewPatch) {
            state.failNextReviewPatch = false
            return sendJson(route, 403, { code: '42501', message: 'Mock review update failure.' })
          }
          if (state.noRowsNextReviewPatch) {
            state.noRowsNextReviewPatch = false
            return sendJson(route, 200, [])
          }
          const row = [...state.casesByOwner.values()].flat().find((record) => record.id === rowId)
          if (!row) return sendJson(route, 200, [])
          Object.assign(row, submitted, { updated_at: new Date().toISOString() })
          return sendJson(route, 200, [{ id: row.id, status: row.status, manager_comment: row.manager_comment }])
        }
      }
      if (state.failNextPatch) {
        state.failNextPatch = false
        return sendJson(route, 403, { code: '42501', message: 'Mock update failure.', details: null, hint: null })
      }
      const row = ownedCases.find((record) => record.id === rowId)
      if (!row) return sendJson(route, 200, [])
      const submitted = request.postDataJSON()
      if ('status' in submitted || 'manager_comment' in submitted || 'user_id' in submitted) {
        return sendJson(route, 403, { code: '42501', message: 'Protected fields cannot be changed.', details: null, hint: null })
      }
      Object.assign(row, submitted, { updated_at: new Date().toISOString() })
      return sendJson(route, 200, [row])
    }

    if (request.method() === 'DELETE') {
      if (state.failNextDelete) {
        state.failNextDelete = false
        return sendJson(route, 403, { code: '42501', message: 'Mock delete failure.', details: null, hint: null })
      }
      const index = ownedCases.findIndex((record) => record.id === rowId)
      if (index < 0) return sendJson(route, 200, [])
      const [deleted] = ownedCases.splice(index, 1)
      return sendJson(route, 200, [{ id: deleted.id }])
    }

    return sendJson(route, 405, { message: 'Unsupported mocked method.' })
  })
}
