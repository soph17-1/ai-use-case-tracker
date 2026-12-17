const hoursFormat = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function StatusLabel({ status }) {
  const statusClass = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`use-case-status use-case-status--${statusClass}`}>{status}</span>
}

function ChevronIcon({ direction = 'right' }) {
  const path = direction === 'left' ? 'm14.5 5-7 7 7 7' : 'm9.5 5 7 7-7 7'
  return <svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18"><path d={path} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
}

function CloseIcon() {
  return <svg aria-hidden="true" fill="none" height="20" viewBox="0 0 24 24" width="20"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" /></svg>
}

function ReviewEditor({
  variant,
  useCase,
  statuses,
  draft,
  isSaving,
  error,
  isSaved,
  onDraftChange,
  onSave,
  onClose,
}) {
  const statusId = `review-status-${variant}-${useCase.id}`
  const commentId = `review-comment-${variant}-${useCase.id}`

  return (
    <form className={`manager-review-editor manager-review-editor--${variant}`} onSubmit={(event) => { event.preventDefault(); onSave(useCase.id) }}>
      <div className="manager-review-editor__field">
        <label htmlFor={statusId}>Update status</label>
        <select
          id={statusId}
          name="status"
          value={draft?.status ?? useCase.status}
          onChange={(event) => onDraftChange(useCase.id, 'status', event.target.value)}
          disabled={isSaving}
        >
          {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
      </div>
      <div className="manager-review-editor__field">
        <label htmlFor={commentId}>Manager feedback</label>
        <textarea
          id={commentId}
          name="manager_comment"
          rows={variant === 'panel' ? 5 : 3}
          value={draft?.manager_comment ?? ''}
          onChange={(event) => onDraftChange(useCase.id, 'manager_comment', event.target.value)}
          disabled={isSaving}
          placeholder="Add feedback for the employee…"
        />
      </div>
      <div className="manager-review-editor__actions">
        {onClose && <button className="manager-review-editor__close" type="button" onClick={onClose}>Close</button>}
        <button className="use-cases-primary-action" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving review…' : 'Save review'}
        </button>
        {isSaved && <span className="manager-review-editor__saved" role="status">Review saved</span>}
      </div>
      {error && <p className="manager-review-editor__error" role="alert">{error}</p>}
    </form>
  )
}

function ReviewPanel({
  useCase,
  departmentName,
  statuses,
  draft,
  isSaving,
  error,
  isSaved,
  onDraftChange,
  onSave,
  onClose,
}) {
  return (
    <aside id="manager-review-panel" className="manager-review-panel" aria-labelledby="manager-review-panel-title">
      <header className="manager-review-panel__header">
        <h3 id="manager-review-panel-title">Review use case</h3>
        <button className="manager-review-panel__dismiss" type="button" onClick={onClose} aria-label="Close review panel">
          <CloseIcon />
        </button>
      </header>
      {!useCase ? (
        <p className="manager-review-panel__empty">Select a use case to review its details and update feedback.</p>
      ) : (
        <>
          <div className="manager-review-panel__identity">
            <h4>{useCase.title}</h4>
            <p>{useCase.author_full_name} <span aria-hidden="true">·</span> {departmentName || 'Department unavailable'} <span aria-hidden="true">·</span> {useCase.ai_tool}</p>
          </div>
          <dl className="manager-review-panel__details">
            <div>
              <dt>Problem</dt>
              <dd>{useCase.problem}</dd>
            </div>
          </dl>
          <div className="manager-review-panel__current-status">
            <span>Current status</span>
            <StatusLabel status={useCase.status} />
          </div>
          <ReviewEditor
            variant="panel"
            useCase={useCase}
            statuses={statuses}
            draft={draft}
            isSaving={isSaving}
            error={error}
            isSaved={isSaved}
            onDraftChange={onDraftChange}
            onSave={onSave}
            onClose={onClose}
          />
        </>
      )}
    </aside>
  )
}

function ReviewCard({
  useCase,
  departmentName,
  statuses,
  drafts,
  savingIds,
  rowErrors,
  savedId,
  onDraftChange,
  onSave,
}) {
  const draft = drafts[useCase.id]
  const isSaving = savingIds.includes(useCase.id)
  const error = rowErrors[useCase.id]
  const isSaved = savedId === useCase.id

  return (
    <li className="manager-review-mobile__item">
      <details className="manager-review-mobile__details">
        <summary className="manager-review-mobile__summary" aria-label={`Review ${useCase.title} by ${useCase.author_full_name}`}>
          <span className="manager-review-mobile__primary">
            <strong>{useCase.title}</strong>
            <span>{useCase.author_full_name}</span>
          </span>
          <span className="manager-review-mobile__quick-facts">
            <StatusLabel status={draft?.status ?? useCase.status} />
            <span>{hoursFormat.format(useCase.hours_saved_per_week)} h/week</span>
          </span>
          <span className="manager-review-mobile__disclosure">Details and review</span>
        </summary>
        <div className="manager-review-mobile__content">
          <dl className="manager-review-mobile__facts">
            <div><dt>Department</dt><dd>{departmentName || 'Department unavailable'}</dd></div>
            <div><dt>AI tool</dt><dd>{useCase.ai_tool}</dd></div>
            <div><dt>Weekly hours saved</dt><dd>{hoursFormat.format(useCase.hours_saved_per_week)} h</dd></div>
            <div><dt>Problem it solves</dt><dd>{useCase.problem}</dd></div>
          </dl>
          <ReviewEditor
            variant="mobile"
            useCase={useCase}
            statuses={statuses}
            draft={draft}
            isSaving={isSaving}
            error={error}
            isSaved={isSaved}
            onDraftChange={onDraftChange}
            onSave={onSave}
          />
        </div>
      </details>
    </li>
  )
}

function Pagination({ pageIndex, pageCount, rangeStart, rangeEnd, totalCount, onPageChange }) {
  if (totalCount === 0) return null
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index)

  return (
    <nav className="manager-review-pagination" aria-label="Use case pages">
      <p aria-live="polite">Showing {rangeStart}–{rangeEnd} of {totalCount} use cases</p>
      {pageCount > 1 && <div className="manager-review-pagination__controls">
          <button type="button" aria-label="Previous page" onClick={() => onPageChange(pageIndex - 1)} disabled={pageIndex === 0}>
            <ChevronIcon direction="left" />
          </button>
          {pageNumbers.map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              aria-label={`Page ${pageNumber + 1}`}
              aria-current={pageNumber === pageIndex ? 'page' : undefined}
              className={pageNumber === pageIndex ? 'is-current' : ''}
              onClick={() => onPageChange(pageNumber)}
            >
              {pageNumber + 1}
            </button>
          ))}
          <button type="button" aria-label="Next page" onClick={() => onPageChange(pageIndex + 1)} disabled={pageIndex >= pageCount - 1}>
            <ChevronIcon />
          </button>
        </div>}
    </nav>
  )
}

export default function ManagerReviewList({
  toolbar,
  useCases,
  totalCount,
  rangeStart,
  rangeEnd,
  pageIndex,
  pageCount,
  selectedUseCase,
  departmentNames,
  statuses,
  drafts,
  savingIds,
  rowErrors,
  savedId,
  hasFilters,
  onPageChange,
  onSelectUseCase,
  onCloseReview,
  onDraftChange,
  onSave,
  saveNotice,
  reviewTriggerRefs,
}) {
  const selectedDraft = selectedUseCase ? drafts[selectedUseCase.id] : null
  const selectedSaving = selectedUseCase ? savingIds.includes(selectedUseCase.id) : false
  const selectedError = selectedUseCase ? rowErrors[selectedUseCase.id] : ''
  const selectedSaved = selectedUseCase ? savedId === selectedUseCase.id : false

  return (
    <div className="manager-review-workspace">
      <div className="manager-review-master">
        {toolbar}
        {saveNotice && <p className="manager-review-save-notice" role="status" aria-live="polite">{saveNotice}</p>}
        {totalCount === 0 ? (
        <section className="manager-review-empty" aria-labelledby="manager-review-empty-title">
          <h3 id="manager-review-empty-title">{hasFilters ? 'No use cases match these filters' : 'No employee use cases yet'}</h3>
          {hasFilters && <p>Reset the filters to see all employee submissions.</p>}
        </section>
      ) : (
        <>
          <div className="manager-review-table-wrap">
              <table className="manager-review-table">
                <caption className="visually-hidden">Employee AI use cases. Select a row to review its details and update its status or manager feedback.</caption>
                <thead>
                  <tr>
                    <th scope="col">Use case / Employee</th>
                    <th scope="col" className="manager-review-table__hours">Hours / week</th>
                    <th scope="col">Status</th>
                    <th scope="col"><span className="visually-hidden">Review action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {useCases.map((useCase) => {
                    const draft = drafts[useCase.id]
                    const isSelected = selectedUseCase?.id === useCase.id
                    return (
                      <tr className={isSelected ? 'is-selected' : ''} key={useCase.id}>
                        <th scope="row" className="manager-review-table__case">
                          <span className="manager-review-table__title">{useCase.title}</span>
                          <span className="manager-review-table__author">{useCase.author_full_name}</span>
                          <span className="manager-review-table__metadata">
                            {departmentNames.get(useCase.department_id) || 'Department unavailable'} <span aria-hidden="true">·</span> {useCase.ai_tool}
                          </span>
                        </th>
                        <td data-label="Hours / week" className="manager-review-table__hours">{hoursFormat.format(useCase.hours_saved_per_week)} h</td>
                        <td data-label="Status"><StatusLabel status={draft?.status ?? useCase.status} /></td>
                        <td className="manager-review-table__action">
                          <button
                            type="button"
                            aria-label={`Review ${useCase.title} by ${useCase.author_full_name}`}
                            aria-pressed={isSelected}
                            aria-controls="manager-review-panel"
                            aria-expanded={isSelected && Boolean(selectedUseCase)}
                            ref={(element) => {
                              if (element) reviewTriggerRefs.current.set(useCase.id, element)
                              else reviewTriggerRefs.current.delete(useCase.id)
                            }}
                            onClick={() => onSelectUseCase(useCase.id)}
                          >
                            <ChevronIcon />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
          </div>
          <ul className="manager-review-mobile" aria-label="Employee use cases">
            {useCases.map((useCase) => (
              <ReviewCard
                key={useCase.id}
                useCase={useCase}
                departmentName={departmentNames.get(useCase.department_id)}
                statuses={statuses}
                drafts={drafts}
                savingIds={savingIds}
                rowErrors={rowErrors}
                savedId={savedId}
                onDraftChange={onDraftChange}
                onSave={onSave}
              />
            ))}
          </ul>
          <Pagination
            pageIndex={pageIndex}
            pageCount={pageCount}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            totalCount={totalCount}
            onPageChange={onPageChange}
          />
        </>
      )}
      </div>
      <ReviewPanel
        useCase={selectedUseCase}
        departmentName={selectedUseCase ? departmentNames.get(selectedUseCase.department_id) : ''}
        statuses={statuses}
        draft={selectedDraft}
        isSaving={selectedSaving}
        error={selectedError}
        isSaved={selectedSaved}
        onDraftChange={onDraftChange}
        onSave={onSave}
        onClose={onCloseReview}
      />
    </div>
  )
}
