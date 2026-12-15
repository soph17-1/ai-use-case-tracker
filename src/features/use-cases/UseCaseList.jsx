import { useState } from 'react'

function formatHours(value) {
  const number = Number(value)
  return Number.isFinite(number) ? String(number) : String(value)
}

function StatusLabel({ status }) {
  const statusClass = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`use-case-status use-case-status--${statusClass}`}>{status}</span>
}

function UseCaseEntry({ useCase, departmentName, onEdit, onDelete, isBusy }) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function confirmDelete() {
    if (isDeleting) return
    setIsDeleting(true)
    setDeleteError('')
    const result = await onDelete(useCase.id)
    setIsDeleting(false)

    if (result?.ok) {
      setIsConfirmingDelete(false)
      return
    }

    setDeleteError(result?.message || 'This use case was not deleted. Try again.')
  }

  return (
    <li className="use-case-list__item">
      <details className="use-case-entry">
        <summary className="use-case-entry__summary">
          <span className="use-case-entry__title">{useCase.title}</span>
          <span className="use-case-entry__tool">{useCase.ai_tool}</span>
          <span className="use-case-entry__hours" aria-label={`${formatHours(useCase.hours_saved_per_week)} hours saved per week`}>
            {formatHours(useCase.hours_saved_per_week)} <span>hrs/wk</span>
          </span>
          <StatusLabel status={useCase.status} />
          <span className="use-case-entry__disclosure">Details</span>
        </summary>

        <div className="use-case-entry__details">
          <dl className="use-case-entry__facts">
            <div>
              <dt>Problem it solves</dt>
              <dd>{useCase.problem}</dd>
            </div>
            <div>
              <dt>Department</dt>
              <dd>{departmentName || 'Department unavailable'}</dd>
            </div>
            <div>
              <dt>Manager feedback</dt>
              <dd>{useCase.manager_comment?.trim() || 'No manager feedback yet.'}</dd>
            </div>
          </dl>

          {!isConfirmingDelete ? (
            <div className="use-case-entry__actions">
              <button className="use-cases-secondary-action" type="button" onClick={() => onEdit(useCase)} disabled={isBusy}>
                Edit use case
              </button>
              <button className="use-cases-danger-action" type="button" onClick={() => setIsConfirmingDelete(true)} disabled={isBusy}>
                Delete use case
              </button>
            </div>
          ) : (
            <div className="use-case-delete-confirmation" role="group" aria-labelledby={`delete-confirmation-${useCase.id}`}>
              <p id={`delete-confirmation-${useCase.id}`}>Permanently delete “{useCase.title}”?</p>
              <div className="use-case-entry__actions">
                <button
                  className="use-cases-secondary-action"
                  type="button"
                  onClick={() => { setIsConfirmingDelete(false); setDeleteError('') }}
                  disabled={isDeleting}
                >
                  Keep use case
                </button>
                <button className="use-cases-danger-action" type="button" onClick={confirmDelete} disabled={isDeleting}>
                  {isDeleting ? 'Deleting…' : 'Delete permanently'}
                </button>
              </div>
              {deleteError && <p className="use-case-form-error" role="alert">{deleteError}</p>}
            </div>
          )}
        </div>
      </details>
    </li>
  )
}

export default function UseCaseList({
  useCases,
  departmentsById,
  isBusy,
  onEdit,
  onDelete,
  onEmptyCreate,
  canCreate,
}) {
  if (useCases.length === 0) {
    return (
      <section className="use-cases-empty" aria-labelledby="use-cases-empty-title">
        <h2 id="use-cases-empty-title">No use cases yet</h2>
        <p>Add a use case to record a workplace task where you use AI.</p>
        {canCreate && (
          <button className="use-cases-primary-action" type="button" onClick={onEmptyCreate}>
            Add a use case
          </button>
        )}
      </section>
    )
  }

  return (
    <section className="use-cases-list-section" aria-labelledby="use-cases-list-title">
      <div className="use-cases-list-heading">
        <h2 id="use-cases-list-title">Your use cases</h2>
        <p>{useCases.length} {useCases.length === 1 ? 'use case' : 'use cases'}, newest first</p>
      </div>
      <div className="use-case-list-columns" aria-hidden="true">
        <span>Title</span><span>AI tool</span><span>Hours saved</span><span>Status</span><span>More</span>
      </div>
      <ul className="use-case-list">
        {useCases.map((useCase) => (
          <UseCaseEntry
            key={useCase.id}
            useCase={useCase}
            departmentName={departmentsById.get(useCase.department_id)}
            onEdit={onEdit}
            onDelete={onDelete}
            isBusy={isBusy}
          />
        ))}
      </ul>
    </section>
  )
}
