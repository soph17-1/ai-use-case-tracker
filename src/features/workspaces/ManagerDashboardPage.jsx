import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { getVerifiedIdentity } from '../auth/identity.js'
import DashboardBarList from '../dashboard/DashboardBarList.jsx'
import DashboardMetric from '../dashboard/DashboardMetric.jsx'
import { calculateManagerDashboardMetrics } from '../dashboard/managerDashboardMetrics.js'
import { getManagerDashboardUseCases } from '../dashboard/managerDashboardService.js'
import { getDepartments } from '../use-cases/useCasesService.js'

const initialState = { userId: null, status: 'loading', metrics: null, useCaseCount: 0, departmentCount: 0, error: '' }
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const countFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
const statusColors = ['var(--color-status-idea)', 'var(--color-status-testing)', 'var(--color-status-in-use)', 'var(--color-status-rejected)']

function StatusDonut({ statuses }) {
  const radius = 76
  const circumference = 2 * Math.PI * radius
  const total = statuses.reduce((sum, item) => sum + item.count, 0)
  const gap = total ? 3 : 0
  const available = circumference - gap * statuses.filter(({ count }) => count > 0).length
  let offset = 0

  return (
    <div className="dashboard-status-visual">
      <svg className="dashboard-donut" viewBox="0 0 184 184" role="img" aria-label={`Use cases by status: ${statuses.map(({ status, count }) => `${status} ${count}`).join(', ')}.`}>
        <circle className="dashboard-donut__track" cx="92" cy="92" r={radius} />
        {statuses.map(({ status, count }, index) => {
          if (count === 0 || total === 0) return null
          const length = available * (count / total)
          const circle = <circle key={status} cx="92" cy="92" r={radius} stroke={statusColors[index]} strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} />
          offset += length + gap
          return circle
        })}
        <text className="dashboard-donut__count" x="92" y="91">{countFormat.format(total)}</text>
        <text className="dashboard-donut__label" x="92" y="113">Use cases</text>
      </svg>
      <ul className="dashboard-status-legend" aria-label="Use-case counts by status">
        {statuses.map(({ status, count }, index) => (
          <li key={status}>
            <span className="dashboard-status-legend__label"><span className="dashboard-status-legend__swatch" style={{ '--status-color': statusColors[index] }} aria-hidden="true" />{status}</span>
            <span className="dashboard-status-legend__count">{countFormat.format(count)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function LoadingReport() {
  return (
    <div className="dashboard-loading" role="status" aria-live="polite">
      <span className="dashboard-loading__line dashboard-loading__line--wide" />
      <span className="dashboard-loading__line" />
      <span className="dashboard-loading__line dashboard-loading__line--short" />
      <span className="visually-hidden">Loading dashboard data…</span>
    </div>
  )
}

export default function ManagerDashboardPage() {
  const identity = getVerifiedIdentity(useAuth())
  const userId = identity?.role === 'manager' ? identity.id : null
  const renderedUserId = useRef(userId)
  const requestRef = useRef(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState(initialState)
  renderedUserId.current = userId

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    let active = true
    const requestUserId = userId
    if (!requestUserId) {
      setState(initialState)
      return () => { active = false }
    }

    setState({ userId: requestUserId, status: 'loading', metrics: null, useCaseCount: 0, departmentCount: 0, error: '' })
    const requestKey = `${requestUserId}:${reloadKey}`
    const request = requestRef.current?.key === requestKey
      ? requestRef.current.promise
      : Promise.all([getManagerDashboardUseCases(requestUserId), getDepartments()])
    requestRef.current = { key: requestKey, promise: request }
    const clearRequest = () => {
      if (requestRef.current?.key === requestKey) requestRef.current = null
    }

    void request.then(([useCases, departments]) => {
      if (!active || renderedUserId.current !== requestUserId) return
      const metrics = calculateManagerDashboardMetrics(useCases, departments)
      const departmentCount = new Set(useCases.map(({ department_id }) => department_id)).size
      setState({ userId: requestUserId, status: 'ready', metrics, useCaseCount: useCases.length, departmentCount, error: '' })
    }).catch(() => {
      if (!active || renderedUserId.current !== requestUserId) return
      setState({
        userId: requestUserId,
        status: 'error',
        metrics: null,
        useCaseCount: 0,
        departmentCount: 0,
        error: 'Dashboard data could not be verified. Check your connection, then try again.',
      })
    }).then(clearRequest, clearRequest)

    return () => { active = false }
  }, [userId, reloadKey])

  const visibleState = state.userId === userId ? state : initialState
  const metrics = visibleState.metrics

  return (
    <main className="workspace-main manager-dashboard" aria-labelledby="manager-dashboard-title">
      <div className="workspace-heading">
        <h1 id="manager-dashboard-title">Manager Dashboard</h1>
        <p>AI adoption and weekly impact</p>
      </div>

      {visibleState.status === 'loading' && <LoadingReport />}
      {visibleState.status === 'error' && (
        <section className="dashboard-error" role="alert">
          <p>{visibleState.error}</p>
          <button className="dashboard-retry" type="button" onClick={reload}>Try loading the dashboard again</button>
        </section>
      )}
      {visibleState.status === 'ready' && metrics && (
        <>
          {visibleState.useCaseCount === 0 && (
            <p className="dashboard-empty-note" role="status">No use cases have been recorded yet.</p>
          )}

          <div className="dashboard-report">
            <DashboardMetric
              className="dashboard-metric--lead"
              title="Weekly hours saved"
              scope="In use only"
              scopePosition="foot"
              value={numberFormat.format(metrics.inUseHours)}
              unit="h"
            />

            <DashboardMetric
              className="dashboard-metric--total"
              title="Total use cases"
              value={countFormat.format(visibleState.useCaseCount)}
              unit=""
            >
              <p className="dashboard-metric__note">Across {countFormat.format(visibleState.departmentCount)} {visibleState.departmentCount === 1 ? 'department' : 'departments'}</p>
            </DashboardMetric>

            <DashboardMetric
              className="dashboard-metric--status"
              title="Use cases by status"
              scope="All statuses"
            >
              <StatusDonut statuses={metrics.statuses} />
            </DashboardMetric>

            <DashboardMetric
              className="dashboard-metric--department"
              title="Weekly hours by department"
              scope="All statuses · hours per week"
            >
              <DashboardBarList
                items={[...metrics.departments].sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name))}
                labelKey="name"
                valueKey="hours"
                maximum={Math.max(0, ...metrics.departments.map(({ hours }) => hours))}
                formatValue={(value) => `${numberFormat.format(value)} h/week`}
                tone="sage"
              />
            </DashboardMetric>

            <DashboardMetric
              className="dashboard-metric--tools"
              title="Most-used AI tools"
              scope="All statuses · use cases"
            >
              {metrics.mostUsedTools.length > 0 && (
                <p className="dashboard-tools__leaders visually-hidden">
                  Most used: {metrics.mostUsedTools.join(', ')} ({countFormat.format(Math.max(...metrics.tools.map(({ count }) => count)))} each)
                </p>
              )}
              <DashboardBarList
                items={metrics.tools}
                labelKey="tool"
                valueKey="count"
                maximum={Math.max(0, ...metrics.tools.map(({ count }) => count))}
                formatValue={(value) => `${countFormat.format(value)} ${value === 1 ? 'use case' : 'use cases'}`}
              />
            </DashboardMetric>
          </div>
        </>
      )}
    </main>
  )
}
