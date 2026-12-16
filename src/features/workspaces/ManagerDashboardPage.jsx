import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { getVerifiedIdentity } from '../auth/identity.js'
import DashboardBarList from '../dashboard/DashboardBarList.jsx'
import DashboardMetric from '../dashboard/DashboardMetric.jsx'
import { calculateManagerDashboardMetrics } from '../dashboard/managerDashboardMetrics.js'
import { getManagerDashboardUseCases } from '../dashboard/managerDashboardService.js'
import { getDepartments } from '../use-cases/useCasesService.js'

const initialState = { userId: null, status: 'loading', metrics: null, useCaseCount: 0, error: '' }
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const countFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })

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

    setState({ userId: requestUserId, status: 'loading', metrics: null, useCaseCount: 0, error: '' })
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
      setState({ userId: requestUserId, status: 'ready', metrics, useCaseCount: useCases.length, error: '' })
    }).catch(() => {
      if (!active || renderedUserId.current !== requestUserId) return
      setState({
        userId: requestUserId,
        status: 'error',
        metrics: null,
        useCaseCount: 0,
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
        <p>Weekly savings and AI tool use reported across the organization.</p>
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
              value={numberFormat.format(metrics.inUseHours)}
              unit="hours per week"
            >
              <p className="dashboard-metric__note">Reported by employees for use cases currently in use.</p>
            </DashboardMetric>

            <DashboardMetric
              className="dashboard-metric--status"
              title="Use cases by status"
              scope="All statuses · use cases"
            >
              <table className="dashboard-status-table">
                <caption className="visually-hidden">Use-case counts for all statuses</caption>
                <tbody>
                  {metrics.statuses.map(({ status, count }) => (
                    <tr key={status}>
                      <th scope="row">{status}</th>
                      <td>{countFormat.format(count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DashboardMetric>

            <DashboardMetric
              className="dashboard-metric--department"
              title="Weekly hours by department"
              scope="All statuses · hours per week"
            >
              <DashboardBarList
                items={metrics.departments}
                labelKey="name"
                valueKey="hours"
                maximum={Math.max(0, ...metrics.departments.map(({ hours }) => hours))}
                formatValue={(value) => `${numberFormat.format(value)} h/week`}
              />
            </DashboardMetric>

            <DashboardMetric
              className="dashboard-metric--tools"
              title="Most-used AI tools"
              scope="All statuses · use cases"
            >
              {metrics.mostUsedTools.length > 0 && (
                <p className="dashboard-tools__leaders">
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
