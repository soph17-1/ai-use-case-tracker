import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { getVerifiedIdentity } from '../auth/identity.js'
import { getDepartments, getManagerUseCases, updateReviewedUseCase } from '../use-cases/useCasesService.js'
import ManagerReviewList from '../manager-review/ManagerReviewList.jsx'

const statuses = ['Idea', 'Testing', 'In use', 'Rejected']

export default function ManagerWorkspacePage() {
  const identity = getVerifiedIdentity(useAuth())
  const userId = identity?.id ?? null
  const renderedUserIdRef = useRef(userId)
  const priorUserIdRef = useRef(userId)
  const requestGenerationRef = useRef(0)
  const mutationLocksRef = useRef(new Set())
  const [filters, setFilters] = useState({ status: '', departmentId: '' })
  const [reloadKey, setReloadKey] = useState(0)
  const [workspace, setWorkspace] = useState({ userId: null, status: 'loading', useCases: [], error: '' })
  const [departmentsState, setDepartmentsState] = useState({ userId: null, status: 'loading', departments: [], error: '' })
  const [drafts, setDrafts] = useState({})
  const [savingIds, setSavingIds] = useState([])
  const [rowErrors, setRowErrors] = useState({})
  const [savedId, setSavedId] = useState(null)

  renderedUserIdRef.current = userId

  useEffect(() => {
    let active = true
    const generation = ++requestGenerationRef.current
    if (priorUserIdRef.current !== userId) {
      priorUserIdRef.current = userId
      setDrafts({})
      setRowErrors({})
      setSavingIds([])
      setSavedId(null)
      mutationLocksRef.current.clear()
    }

    if (!userId) {
      setWorkspace({ userId: null, status: 'loading', useCases: [], error: '' })
      setDepartmentsState({ userId: null, status: 'loading', departments: [], error: '' })
      return () => { active = false }
    }

    setWorkspace({ userId, status: 'loading', useCases: [], error: '' })
    setDepartmentsState({ userId, status: 'loading', departments: [], error: '' })

    void Promise.allSettled([getManagerUseCases(userId, filters), getDepartments()]).then(([casesResult, departmentsResult]) => {
      if (!active || requestGenerationRef.current !== generation || renderedUserIdRef.current !== userId) return

      if (casesResult.status === 'fulfilled') {
        const rows = casesResult.value
        setWorkspace({ userId, status: 'ready', useCases: rows, error: '' })
        setDrafts((current) => {
          const next = { ...current }
          for (const row of rows) {
            if (!next[row.id]) next[row.id] = { status: row.status, manager_comment: row.manager_comment ?? '' }
          }
          return next
        })
      } else {
        setWorkspace({ userId, status: 'error', useCases: [], error: 'Use cases could not be loaded. Check your connection and try again.' })
      }

      if (departmentsResult.status === 'fulfilled') {
        setDepartmentsState({
          userId,
          status: departmentsResult.value.length ? 'ready' : 'empty',
          departments: departmentsResult.value,
          error: '',
        })
      } else {
        setDepartmentsState({
          userId,
          status: 'error',
          departments: [],
          error: 'Departments could not be loaded. Try again before filtering by department.',
        })
      }
    })

    return () => {
      active = false
      if (requestGenerationRef.current === generation) requestGenerationRef.current += 1
    }
  }, [userId, filters, reloadKey])

  const handleDraftChange = useCallback((useCaseId, field, value) => {
    setSavedId(null)
    setRowErrors((current) => ({ ...current, [useCaseId]: '' }))
    setDrafts((current) => ({
      ...current,
      [useCaseId]: { ...current[useCaseId], [field]: value },
    }))
  }, [])

  const handleSave = useCallback(async (useCaseId) => {
    if (!userId || mutationLocksRef.current.has(useCaseId)) return
    const draft = drafts[useCaseId]
    if (!draft) return

    mutationLocksRef.current.add(useCaseId)
    setSavingIds((current) => [...current, useCaseId])
    setRowErrors((current) => ({ ...current, [useCaseId]: '' }))
    setSavedId(null)

    try {
      const updated = await updateReviewedUseCase(userId, useCaseId, draft)
      if (renderedUserIdRef.current !== userId) return
      setWorkspace((current) => current.userId === userId
        ? { ...current, useCases: current.useCases.map((row) => row.id === updated.id
          ? { ...row, status: updated.status, manager_comment: updated.manager_comment }
          : row) }
        : current)
      if (filters.status && filters.status !== updated.status) {
        setWorkspace((current) => current.userId === userId
          ? { ...current, useCases: current.useCases.filter((row) => row.id !== updated.id) }
          : current)
      }
      setDrafts((current) => ({
        ...current,
        [updated.id]: { status: updated.status, manager_comment: updated.manager_comment ?? '' },
      }))
      setSavedId(updated.id)
    } catch {
      if (renderedUserIdRef.current !== userId) return
      setRowErrors((current) => ({
        ...current,
        [useCaseId]: 'Review was not saved. Your changes are still here; try again.',
      }))
    } finally {
      mutationLocksRef.current.delete(useCaseId)
      if (renderedUserIdRef.current === userId) {
        setSavingIds((current) => current.filter((id) => id !== useCaseId))
      }
    }
  }, [drafts, filters.status, userId])

  const retryLoading = () => setReloadKey((current) => current + 1)
  const departments = departmentsState.userId === userId ? departmentsState.departments : []
  const departmentNames = new Map(departments.map((department) => [department.id, department.name]))
  const visibleWorkspace = workspace.userId === userId

  return (
    <main className="workspace-main" aria-labelledby="manager-workspace-title">
      <div className="workspace-heading">
        <h1 id="manager-workspace-title">Manager Review</h1>
        <p>Review employee AI use cases and share clear next steps.</p>
      </div>

      <section className="manager-review" aria-labelledby="manager-review-list-title">
        <div className="manager-review__section-heading">
          <div>
            <h2 id="manager-review-list-title">All use cases</h2>
            <p>Review status and manager feedback for each submission.</p>
          </div>
        </div>

        <form className="manager-review-filters" aria-label="Filter use cases" onSubmit={(event) => event.preventDefault()}>
          <div className="manager-review-filters__field">
            <label htmlFor="review-filter-status">Status</label>
            <select
              id="review-filter-status"
              value={filters.status}
              onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="">All statuses</option>
              {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </div>
          <div className="manager-review-filters__field">
            <label htmlFor="review-filter-department">Department</label>
            <select
              id="review-filter-department"
              value={filters.departmentId}
              onChange={(event) => setFilters((current) => ({ ...current, departmentId: event.target.value }))}
              disabled={departmentsState.status === 'loading' || departmentsState.status === 'error'}
            >
              <option value="">All departments</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select>
          </div>
          <button
            className="manager-review__reset"
            type="button"
            onClick={() => setFilters({ status: '', departmentId: '' })}
            disabled={!filters.status && !filters.departmentId}
          >
            Reset filters
          </button>
          {departmentsState.status === 'error' && (
            <div className="manager-review__filter-error" role="alert">
              <p>{departmentsState.error}</p>
              <button className="manager-review__reset" type="button" onClick={retryLoading}>Try loading departments again</button>
            </div>
          )}
        </form>

        {!visibleWorkspace || workspace.status === 'loading' ? (
          <p className="manager-review__state" role="status" aria-live="polite">Loading use cases…</p>
        ) : workspace.status === 'error' ? (
          <section className="manager-review__state manager-review__state--error" role="alert">
            <p>{workspace.error}</p>
            <button className="use-cases-secondary-action" type="button" onClick={retryLoading}>Try again</button>
          </section>
        ) : (
          <ManagerReviewList
            useCases={workspace.useCases}
            departmentNames={departmentNames}
            statuses={statuses}
            drafts={drafts}
            savingIds={savingIds}
            rowErrors={rowErrors}
            savedId={savedId}
            hasFilters={Boolean(filters.status || filters.departmentId)}
            onDraftChange={handleDraftChange}
            onSave={handleSave}
          />
        )}
      </section>
    </main>
  )
}
