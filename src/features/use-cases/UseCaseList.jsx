import { useEffect, useRef, useState } from 'react'

function formatHours(value) {
  const number = Number(value)
  return Number.isFinite(number) ? String(number) : String(value)
}

function StatusLabel({ status }) {
  const statusClass = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`use-case-status use-case-status--${statusClass}`}>{status}</span>
}

function UseCaseActions({ useCase, onEdit, onDelete, onRequestDesktopDelete, isBusy, placement }) {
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
    <div className={`use-case-entry__actions use-case-entry__actions--${placement}`} role="group" aria-label={`Actions for ${useCase.title}`}>
      {!isConfirmingDelete ? (
        <>
          <button className="use-case-icon-action" type="button" onClick={() => onEdit(useCase)} disabled={isBusy} aria-label={`Edit use case: ${useCase.title}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4 4 16.5Z" /><path d="m14.8 5.7 3.5 3.5" /></svg>
            <span>Edit</span>
          </button>
          <button className="use-case-icon-action use-case-icon-action--danger" type="button" onClick={() => placement === 'desktop' ? onRequestDesktopDelete(useCase) : setIsConfirmingDelete(true)} disabled={isBusy} aria-label={`Delete use case: ${useCase.title}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5" /></svg>
            <span>Delete</span>
          </button>
        </>
      ) : (
        <div className="use-case-delete-confirmation" role="group" aria-labelledby={`delete-confirmation-${placement}-${useCase.id}`}>
          <p id={`delete-confirmation-${placement}-${useCase.id}`}>Permanently delete “{useCase.title}”?</p>
          <button className="use-cases-secondary-action" type="button" onClick={() => { setIsConfirmingDelete(false); setDeleteError('') }} disabled={isDeleting}>Keep use case</button>
          <button className="use-cases-danger-action" type="button" onClick={confirmDelete} disabled={isDeleting}>{isDeleting ? 'Deleting…' : 'Delete permanently'}</button>
          {deleteError && <p className="use-case-form-error" role="alert">{deleteError}</p>}
        </div>
      )}
    </div>
  )
}

function MobileUseCaseCard({ useCase, departmentName, onEdit, onDelete, isBusy }) {
  const feedback = useCase.manager_comment?.trim()

  return (
    <li className="use-case-entry__mobile-item">
      <article className="use-case-entry use-case-entry--mobile">
        <div className="use-case-entry__mobile-summary">
          <h3 className="use-case-entry__title">{useCase.title}</h3>
          <StatusLabel status={useCase.status} />
          <span className="use-case-entry__tool">{useCase.ai_tool}</span>
          <span className="use-case-entry__hours" aria-label={`${formatHours(useCase.hours_saved_per_week)} hours saved per week`}>
            {formatHours(useCase.hours_saved_per_week)} <span>h</span>
          </span>
        </div>
        <details className="use-case-entry__details">
          <summary>View details and actions for {useCase.title}</summary>
          <dl className="use-case-entry__facts">
            <div><dt>Problem description</dt><dd>{useCase.problem}</dd></div>
            <div><dt>Department</dt><dd>{departmentName || 'Department unavailable'}</dd></div>
            <div><dt>Manager feedback</dt><dd>{feedback || 'No manager feedback yet.'}</dd></div>
          </dl>
          <UseCaseActions useCase={useCase} onEdit={onEdit} onDelete={onDelete} isBusy={isBusy} placement="mobile" />
        </details>
      </article>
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
  const [pendingDesktopDelete, setPendingDesktopDelete] = useState(null)
  const [desktopDeleteBusy, setDesktopDeleteBusy] = useState(false)
  const [desktopDeleteError, setDesktopDeleteError] = useState('')
  const desktopDeleteDialog = useRef(null)
  const desktopDeleteCancel = useRef(null)
  const deleteTrigger = useRef(null)

  useEffect(() => {
    const dialog = desktopDeleteDialog.current
    if (!dialog) return
    if (pendingDesktopDelete && !dialog.open) {
      dialog.showModal()
      desktopDeleteCancel.current?.focus()
    } else if (!pendingDesktopDelete && dialog.open) {
      dialog.close()
    }
  }, [pendingDesktopDelete])

  function requestDesktopDelete(useCase) {
    deleteTrigger.current = document.activeElement
    setDesktopDeleteError('')
    setPendingDesktopDelete(useCase)
  }

  function closeDesktopDelete() {
    if (desktopDeleteBusy) return
    setPendingDesktopDelete(null)
    setDesktopDeleteError('')
    requestAnimationFrame(() => {
      if (deleteTrigger.current?.isConnected) deleteTrigger.current.focus()
      else focusWorkspaceFallback()
    })
  }

  function focusWorkspaceFallback() {
    const fallback = document.getElementById('use-cases-list-title') || document.getElementById('employee-workspace-title')
    if (!fallback) return
    fallback.setAttribute('tabindex', '-1')
    fallback.focus()
  }

  async function confirmDesktopDelete() {
    if (desktopDeleteBusy || !pendingDesktopDelete) return
    setDesktopDeleteBusy(true)
    setDesktopDeleteError('')
    const result = await onDelete(pendingDesktopDelete.id)
    setDesktopDeleteBusy(false)
    if (result?.ok) {
      setPendingDesktopDelete(null)
      requestAnimationFrame(focusWorkspaceFallback)
    } else {
      setDesktopDeleteError(result?.message || 'This use case was not deleted. Try again.')
    }
  }

  if (useCases.length === 0) {
    return (
      <section className="use-cases-empty" aria-labelledby="use-cases-empty-title">
        <h2 id="use-cases-empty-title">No use cases yet</h2>
        <p>Record a workplace task where AI helps you save time. You can update it as your process evolves.</p>
        {canCreate && (
          <button className="use-cases-primary-action" type="button" aria-label="Add a use case" onClick={onEmptyCreate}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg> Add use case
          </button>
        )}
      </section>
    )
  }

  return (
    <section className="use-cases-list-section" aria-labelledby="use-cases-list-title">
      <div className="use-cases-list-heading">
        <h2 id="use-cases-list-title">My use cases <span>({useCases.length})</span></h2>
        <p>Newest first</p>
      </div>
      <div className="use-case-table-wrap">
        <table className="use-case-table">
          <caption className="visually-hidden">Your AI use cases, newest first. Each row includes its department, status, feedback, and available actions.</caption>
          <colgroup>
            <col className="use-case-table__col--identity" />
            <col className="use-case-table__col--tool" />
            <col className="use-case-table__col--hours" />
            <col className="use-case-table__col--status" />
            <col className="use-case-table__col--feedback" />
            <col className="use-case-table__col--actions" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Use case</th>
              <th scope="col">AI tool</th>
              <th scope="col" className="use-case-table__hours">Hours / week</th>
              <th scope="col">Status</th>
              <th scope="col">Manager feedback</th>
              <th scope="col" className="use-case-table__actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {useCases.map((useCase) => {
              const feedback = useCase.manager_comment?.trim()
              const departmentName = departmentsById.get(useCase.department_id)
              return (
                <tr key={useCase.id}>
                  <th scope="row" className="use-case-table__identity">
                    <span className="use-case-entry__title">{useCase.title}</span>
                    <span className="use-case-entry__problem">{useCase.problem}</span>
                    <span className="use-case-entry__department">{departmentName || 'Department unavailable'}</span>
                  </th>
                  <td>{useCase.ai_tool}</td>
                  <td className="use-case-table__hours" aria-label={`${formatHours(useCase.hours_saved_per_week)} hours saved per week`}>
                    {formatHours(useCase.hours_saved_per_week)} h
                  </td>
                  <td><StatusLabel status={useCase.status} /></td>
                  <td className="use-case-table__feedback">{feedback || <span aria-label="No manager feedback yet">—</span>}</td>
                  <td>
                    <UseCaseActions useCase={useCase} onEdit={onEdit} onDelete={onDelete} onRequestDesktopDelete={requestDesktopDelete} isBusy={isBusy} placement="desktop" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <ul className="use-case-mobile-list" aria-label="My use cases">
        {useCases.map((useCase) => (
          <MobileUseCaseCard
            key={useCase.id}
            useCase={useCase}
            departmentName={departmentsById.get(useCase.department_id)}
            onEdit={onEdit}
            onDelete={onDelete}
            isBusy={isBusy}
          />
        ))}
      </ul>
      <dialog
        ref={desktopDeleteDialog}
        className="use-case-delete-dialog"
        aria-labelledby="desktop-delete-title"
        aria-describedby="desktop-delete-record desktop-delete-warning"
        onCancel={(event) => { event.preventDefault(); closeDesktopDelete() }}
        onClick={(event) => { if (event.target === desktopDeleteDialog.current) closeDesktopDelete() }}
      >
        {pendingDesktopDelete && <>
          <button className="use-case-delete-dialog__close" type="button" aria-label="Close delete confirmation" onClick={closeDesktopDelete} disabled={desktopDeleteBusy}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
          <div className="use-case-delete-dialog__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5" /></svg>
          </div>
          <h2 id="desktop-delete-title">Delete use case?</h2>
          <p className="use-case-delete-dialog__lead">Are you sure you want to permanently delete</p>
          <p id="desktop-delete-record" className="use-case-delete-dialog__record">{pendingDesktopDelete.title}?</p>
          <p id="desktop-delete-warning" className="use-case-delete-dialog__warning">This action cannot be undone.</p>
          {desktopDeleteError && <p className="use-case-form-error" role="alert">{desktopDeleteError}</p>}
          <div className="use-case-delete-dialog__footer">
            <button ref={desktopDeleteCancel} className="use-cases-secondary-action" type="button" onClick={closeDesktopDelete} disabled={desktopDeleteBusy}>Cancel</button>
            <button className="use-cases-danger-action" type="button" onClick={confirmDesktopDelete} disabled={desktopDeleteBusy}>{desktopDeleteBusy ? 'Deleting…' : 'Delete permanently'}</button>
          </div>
        </>}
      </dialog>
    </section>
  )
}
