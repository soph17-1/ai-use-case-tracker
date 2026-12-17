import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { getVerifiedIdentity } from '../auth/identity.js'
import {
  createMyUseCase,
  deleteMyUseCase,
  getDepartments,
  getMyUseCases,
  updateMyUseCase,
} from '../use-cases/useCasesService.js'
import UseCaseForm from '../use-cases/UseCaseForm.jsx'
import UseCaseList from '../use-cases/UseCaseList.jsx'

const initialState = {
  userId: null,
  status: 'loading',
  useCases: [],
  error: '',
  departments: [],
  departmentStatus: 'loading',
  departmentError: '',
}

export default function EmployeeWorkspacePage() {
  const auth = useAuth()
  const identity = getVerifiedIdentity(auth)
  const userId = identity?.id ?? null
  const renderedUserIdRef = useRef(userId)
  const requestGenerationRef = useRef(0)
  const departmentGenerationRef = useRef(0)
  const mutationLockRef = useRef(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [isMutationBusy, setIsMutationBusy] = useState(false)
  const [workspace, setWorkspace] = useState(initialState)
  const [formMode, setFormMode] = useState(null)

  renderedUserIdRef.current = userId

  const loadWorkspace = useCallback(async (activeUserId, generation, departmentGeneration, isActive) => {
    const [useCaseResult, departmentResult] = await Promise.allSettled([
      getMyUseCases(activeUserId),
      getDepartments(),
    ])

    if (!isActive() || requestGenerationRef.current !== generation) return

    setWorkspace((current) => ({
      ...current,
      userId: activeUserId,
      status: useCaseResult.status === 'fulfilled' ? 'ready' : 'error',
      useCases: useCaseResult.status === 'fulfilled' ? useCaseResult.value : [],
      error: useCaseResult.status === 'rejected'
        ? 'Your use cases could not be loaded. Check your connection and try again.'
        : '',
      ...(departmentGenerationRef.current === departmentGeneration ? {
        departmentStatus: departmentResult.status === 'fulfilled'
          ? (departmentResult.value.length ? 'ready' : 'empty')
          : 'error',
        departments: departmentResult.status === 'fulfilled' ? departmentResult.value : [],
        departmentError: departmentResult.status === 'rejected'
          ? 'Departments could not be loaded. Try again before creating or editing a use case.'
          : '',
      } : {}),
    }))
  }, [])

  useEffect(() => {
    const generation = ++requestGenerationRef.current
    const departmentGeneration = ++departmentGenerationRef.current
    let active = true

    setFormMode(null)

    if (!userId) {
      setWorkspace(initialState)
      return () => {
        active = false
      }
    }

    setWorkspace({ ...initialState, userId, status: 'loading' })
    void loadWorkspace(userId, generation, departmentGeneration, () => active)

    return () => {
      active = false
      if (requestGenerationRef.current === generation) {
        requestGenerationRef.current += 1
      }
    }
  }, [userId, loadWorkspace, reloadKey])

  const runMutation = useCallback(async (operation) => {
    if (!userId || mutationLockRef.current) {
      throw new Error('Another update is already in progress. Wait for it to finish and try again.')
    }

    mutationLockRef.current = true
    setIsMutationBusy(true)
    const generation = requestGenerationRef.current
    const ownerId = userId

    try {
      const result = await operation(ownerId)
      if (renderedUserIdRef.current !== ownerId || requestGenerationRef.current !== generation) {
        return { result, isCurrent: false }
      }
      return { result, isCurrent: true }
    } finally {
      mutationLockRef.current = false
      setIsMutationBusy(false)
    }
  }, [userId])

  const handleCreate = useCallback(async (values) => {
    const { result: created, isCurrent } = await runMutation((ownerId) => createMyUseCase(ownerId, values))
    if (!isCurrent) throw new Error('Your account changed while saving. Check the current list before trying again.')
    if (isCurrent && renderedUserIdRef.current === created.user_id) {
      setWorkspace((current) => current.userId === created.user_id
        ? { ...current, useCases: [created, ...current.useCases] }
        : current)
      setFormMode(null)
    }
    return created
  }, [runMutation])

  const handleUpdate = useCallback(async (useCaseId, values) => {
    const { result: updated, isCurrent } = await runMutation((ownerId) => updateMyUseCase(ownerId, useCaseId, values))
    if (!isCurrent) throw new Error('Your account changed while saving. Check the current list before trying again.')
    if (isCurrent && renderedUserIdRef.current === updated.user_id) {
      setWorkspace((current) => current.userId === updated.user_id
        ? {
            ...current,
            useCases: current.useCases.map((item) => item.id === updated.id ? updated : item),
          }
        : current)
      setFormMode(null)
    }
    return updated
  }, [runMutation])

  const handleDelete = useCallback(async (useCaseId) => {
    const { result: deletedId, isCurrent } = await runMutation((ownerId) => deleteMyUseCase(ownerId, useCaseId))
    if (!isCurrent) throw new Error('Your account changed while deleting. Check the current list before trying again.')
    if (isCurrent && renderedUserIdRef.current === userId) {
      setWorkspace((current) => current.userId === userId
        ? { ...current, useCases: current.useCases.filter((item) => item.id !== deletedId) }
        : current)
    }
  }, [runMutation, userId])

  const retryLoading = () => {
    if (!userId) return
    setWorkspace((current) => ({ ...current, status: 'loading', error: '', useCases: [] }))
    setReloadKey((current) => current + 1)
  }

  const retryDepartments = async () => {
    if (!userId) return
    const generation = ++departmentGenerationRef.current
    setWorkspace((current) => ({ ...current, departmentStatus: 'loading', departmentError: '' }))
    try {
      const departments = await getDepartments()
      if (renderedUserIdRef.current !== userId || departmentGenerationRef.current !== generation) return
      setWorkspace((current) => current.userId === userId
        ? {
            ...current,
            departments,
            departmentStatus: departments.length ? 'ready' : 'empty',
            departmentError: '',
          }
        : current)
    } catch {
      if (renderedUserIdRef.current !== userId || departmentGenerationRef.current !== generation) return
      setWorkspace((current) => current.userId === userId
        ? {
            ...current,
            departmentStatus: 'error',
            departmentError: 'Departments could not be loaded. Try again before creating or editing a use case.',
          }
        : current)
    }
  }

  const departmentsById = new Map(workspace.departments.map((department) => [department.id, department.name]))
  const visibleWorkspace = workspace.userId === userId

  return (
    <main className={`workspace-main employee-workspace${formMode ? ' has-form' : ''}`} aria-labelledby="employee-workspace-title">
      <div className="workspace-heading use-cases-heading">
        <div>
          <h1 id="employee-workspace-title">My use cases</h1>
          <p>Track how you use AI in your daily work.</p>
        </div>
        {!formMode && visibleWorkspace && workspace.status === 'ready' && (
          <button className="use-cases-primary-action" type="button" aria-label="Add a use case" onClick={() => setFormMode({ mode: 'create' })}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg> Add use case
          </button>
        )}
      </div>

      {!visibleWorkspace || workspace.status === 'loading' ? (
        <p className="use-cases-state" role="status" aria-live="polite">Loading your use cases…</p>
      ) : workspace.status === 'error' ? (
        <section className="use-cases-state use-cases-state--error" role="alert">
          <p>{workspace.error}</p>
          <button className="use-cases-secondary-action" type="button" onClick={retryLoading}>Try again</button>
        </section>
      ) : (
        <div className={`employee-workspace__content${formMode ? ' employee-workspace__content--form-open' : ''}`}>
          <div className="employee-workspace__list">
            <UseCaseList
              useCases={workspace.useCases}
              departmentsById={departmentsById}
              isBusy={isMutationBusy}
              onEdit={(useCase) => setFormMode({ mode: 'edit', useCase })}
              onDelete={async (useCaseId) => {
                try {
                  await handleDelete(useCaseId)
                  return { ok: true }
                } catch {
                  return { ok: false, message: 'This use case was not deleted. Check your connection and try again.' }
                }
              }}
              onEmptyCreate={() => setFormMode({ mode: 'create' })}
              canCreate
            />
          </div>
          {formMode && (
            <div className="employee-workspace__form">
            <UseCaseForm
              key={formMode.useCase?.id ?? 'new'}
              mode={formMode.mode}
              useCase={formMode.useCase}
              departments={workspace.departments}
              departmentStatus={workspace.departmentStatus}
              departmentError={workspace.departmentError}
              onRetryDepartments={retryDepartments}
              onSubmit={formMode.mode === 'edit'
                ? (values) => handleUpdate(formMode.useCase.id, values)
                : handleCreate}
              onCancel={() => setFormMode(null)}
            />
            </div>
          )}

          {workspace.departmentError && !formMode && (
            <p className="use-cases-feedback use-cases-feedback--error" role="status">{workspace.departmentError}</p>
          )}

        </div>
      )}
    </main>
  )
}
