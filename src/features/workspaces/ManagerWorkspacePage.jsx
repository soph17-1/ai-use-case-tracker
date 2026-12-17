import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { getVerifiedIdentity } from '../auth/identity.js'
import { getDepartments, getManagerUseCases, updateReviewedUseCase } from '../use-cases/useCasesService.js'
import ManagerReviewList from '../manager-review/ManagerReviewList.jsx'

const statuses = ['Idea', 'Testing', 'In use', 'Rejected']
const statusClasses = {
  Idea: 'idea',
  Testing: 'testing',
  'In use': 'in-use',
  Rejected: 'rejected',
}
const pageSize = 10

function StatusSummary({ useCases, hasFilters }) {
  return (
    <section className="manager-review-summary" aria-label="Use-case counts by status">
      <div className="manager-review-summary__scope" aria-live="polite">
        {hasFilters ? 'Counts reflect active filters' : 'All returned results'}
      </div>
      <ul className="manager-review-summary__cards">
        {statuses.map((status) => {
          const count = useCases.filter((useCase) => useCase.status === status).length
          return (
            <li className={`manager-review-summary__card manager-review-summary__card--${statusClasses[status]}`} key={status}>
              <span className="manager-review-summary__label">
                <span className="manager-review-summary__dot" aria-hidden="true" />
                {status}
              </span>
              <span className="manager-review-summary__count">{count}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function ManagerWorkspacePage() {
  const identity = getVerifiedIdentity(useAuth())
  const userId = identity?.id ?? null
  const renderedUserIdRef = useRef(userId)
  const priorUserIdRef = useRef(userId)
  const requestGenerationRef = useRef(0)
  const mutationLocksRef = useRef(new Set())
  const reviewTriggerRefs = useRef(new Map())
  const [filters, setFilters] = useState({ status: '', departmentId: '' })
  const [pageIndex, setPageIndex] = useState(0)
  const [selectedUseCaseId, setSelectedUseCaseId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [workspace, setWorkspace] = useState({ userId: null, status: 'loading', useCases: [], error: '' })
  const [departmentsState, setDepartmentsState] = useState({ userId: null, status: 'loading', departments: [], error: '' })
  const [drafts, setDrafts] = useState({})
  const [savingIds, setSavingIds] = useState([])
  const [rowErrors, setRowErrors] = useState({})
  const [savedId, setSavedId] = useState(null)
  const [saveNotice, setSaveNotice] = useState('')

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
        setSelectedUseCaseId((current) => rows.some((row) => row.id === current) ? current : (rows[0]?.id ?? null))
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
    setSaveNotice('')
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
    setSaveNotice('')

    try {
      const updated = await updateReviewedUseCase(userId, useCaseId, draft)
      if (renderedUserIdRef.current !== userId) return
      const leavesActiveStatusFilter = Boolean(filters.status && filters.status !== updated.status)
      const remainingRows = leavesActiveStatusFilter
        ? workspace.useCases.filter((row) => row.id !== updated.id)
        : workspace.useCases
      setWorkspace((current) => current.userId === userId
        ? { ...current, useCases: current.useCases.map((row) => row.id === updated.id
          ? { ...row, status: updated.status, manager_comment: updated.manager_comment }
          : row) }
        : current)
      if (leavesActiveStatusFilter) {
        setWorkspace((current) => current.userId === userId
          ? { ...current, useCases: current.useCases.filter((row) => row.id !== updated.id) }
          : current)
        const nextPageIndex = Math.min(pageIndex, Math.max(0, Math.ceil(remainingRows.length / pageSize) - 1))
        setPageIndex(nextPageIndex)
        if (selectedUseCaseId === updated.id) {
          setSelectedUseCaseId(remainingRows.slice(nextPageIndex * pageSize, (nextPageIndex + 1) * pageSize)[0]?.id ?? null)
        }
      }
      setDrafts((current) => ({
        ...current,
        [updated.id]: { status: updated.status, manager_comment: updated.manager_comment ?? '' },
      }))
      setSavedId(updated.id)
      setSaveNotice(leavesActiveStatusFilter ? 'Review saved. This use case no longer matches the active filter.' : '')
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
  }, [drafts, filters.status, pageIndex, selectedUseCaseId, userId, workspace.useCases])

  const retryLoading = () => setReloadKey((current) => current + 1)
  const updateFilter = (key, value) => {
    setSaveNotice('')
    setPageIndex(0)
    setFilters((current) => ({ ...current, [key]: value }))
  }
  const departments = departmentsState.userId === userId ? departmentsState.departments : []
  const departmentNames = new Map(departments.map((department) => [department.id, department.name]))
  const visibleWorkspace = workspace.userId === userId
  const useCases = visibleWorkspace && workspace.status === 'ready' ? workspace.useCases : []
  const pageCount = Math.max(1, Math.ceil(useCases.length / pageSize))
  const visiblePageIndex = Math.min(pageIndex, pageCount - 1)
  const pageUseCases = useCases.slice(visiblePageIndex * pageSize, (visiblePageIndex + 1) * pageSize)
  const selectedUseCase = useCases.find((useCase) => useCase.id === selectedUseCaseId) ?? null
  const firstVisibleRecord = useCases.length ? visiblePageIndex * pageSize + 1 : 0
  const lastVisibleRecord = Math.min((visiblePageIndex + 1) * pageSize, useCases.length)
  const closeReview = () => {
    const previousId = selectedUseCaseId
    setSelectedUseCaseId(null)
    requestAnimationFrame(() => {
      const trigger = previousId ? reviewTriggerRefs.current.get(previousId) : null
      ;(trigger ?? document.getElementById('manager-review-list-title'))?.focus()
    })
  }
  const toolbar = (
    <>
      <div className="manager-review__section-heading">
        <h2 id="manager-review-list-title" tabIndex={-1}>All use cases</h2>
        <span className="manager-review__record-total">
          {!visibleWorkspace || workspace.status === 'loading'
            ? 'Loading records…'
            : workspace.status === 'error'
              ? ''
              : `${workspace.useCases.length} ${workspace.useCases.length === 1 ? 'record' : 'records'}`}
        </span>
      </div>
      <form className="manager-review-filters" aria-label="Filter use cases" onSubmit={(event) => event.preventDefault()}>
        <div className="manager-review-filters__field">
          <label htmlFor="review-filter-status">Status</label>
          <select id="review-filter-status" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </div>
        <div className="manager-review-filters__field">
          <label htmlFor="review-filter-department">Department</label>
          <select id="review-filter-department" value={filters.departmentId} onChange={(event) => updateFilter('departmentId', event.target.value)} disabled={departmentsState.status === 'loading' || departmentsState.status === 'error'}>
            <option value="">All departments</option>
            {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </div>
        <button className="manager-review__reset" type="button" onClick={() => { setSaveNotice(''); setPageIndex(0); setFilters({ status: '', departmentId: '' }) }} disabled={!filters.status && !filters.departmentId}>Reset</button>
        {departmentsState.status === 'error' && <div className="manager-review__filter-error" role="alert"><p>{departmentsState.error}</p><button className="manager-review__reset" type="button" onClick={retryLoading}>Try loading departments again</button></div>}
      </form>
    </>
  )

  return (
    <main className="workspace-main manager-review-page" aria-labelledby="manager-workspace-title">
      <div className="workspace-heading">
        <h1 id="manager-workspace-title">Manager Review</h1>
        <p>Review AI use cases and guide employee adoption.</p>
      </div>

      {visibleWorkspace && workspace.status === 'ready' && (
        <StatusSummary useCases={workspace.useCases} hasFilters={Boolean(filters.status || filters.departmentId)} />
      )}

      <section className="manager-review" aria-labelledby="manager-review-list-title">
        {!visibleWorkspace || workspace.status === 'loading' ? (
          <div className="manager-review-master manager-review-master--state">{toolbar}<p className="manager-review__state" role="status" aria-live="polite">Loading use cases…</p></div>
        ) : workspace.status === 'error' ? (
          <div className="manager-review-master manager-review-master--state">{toolbar}<section className="manager-review__state manager-review__state--error" role="alert"><p>{workspace.error}</p><button className="use-cases-secondary-action" type="button" onClick={retryLoading}>Try again</button></section></div>
        ) : (
          <ManagerReviewList
            toolbar={toolbar}
            useCases={pageUseCases}
            totalCount={workspace.useCases.length}
            rangeStart={firstVisibleRecord}
            rangeEnd={lastVisibleRecord}
            pageIndex={visiblePageIndex}
            pageCount={pageCount}
            selectedUseCase={selectedUseCase}
            departmentNames={departmentNames}
            statuses={statuses}
            drafts={drafts}
            savingIds={savingIds}
            rowErrors={rowErrors}
            savedId={savedId}
            hasFilters={Boolean(filters.status || filters.departmentId)}
            onPageChange={setPageIndex}
            onSelectUseCase={(id) => { setSaveNotice(''); setSelectedUseCaseId(id) }}
            onCloseReview={closeReview}
            onDraftChange={handleDraftChange}
            onSave={handleSave}
            saveNotice={saveNotice}
            reviewTriggerRefs={reviewTriggerRefs}
          />
        )}
      </section>
    </main>
  )
}
