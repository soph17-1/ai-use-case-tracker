function StatusLabel({ status }) {
  const statusClass = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`use-case-status use-case-status--${statusClass}`}>{status}</span>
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
}) {
  const statusId = `review-status-${variant}-${useCase.id}`
  const commentId = `review-comment-${variant}-${useCase.id}`

  return (
    <form className="manager-review-editor" onSubmit={(event) => { event.preventDefault(); onSave(useCase.id) }}>
      <div className="manager-review-editor__field">
        <label htmlFor={statusId}>Status</label>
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
        <label htmlFor={commentId}>Manager comment</label>
        <textarea
          id={commentId}
          name="manager_comment"
          rows="3"
          value={draft?.manager_comment ?? ''}
          onChange={(event) => onDraftChange(useCase.id, 'manager_comment', event.target.value)}
          disabled={isSaving}
          placeholder="Add a short note for the employee"
        />
      </div>
      <div className="manager-review-editor__actions">
        <button className="use-cases-primary-action" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving review…' : 'Save review'}
        </button>
        {isSaved && <span className="manager-review-editor__saved" role="status">Review saved</span>}
      </div>
      {error && <p className="manager-review-editor__error" role="alert">{error}</p>}
    </form>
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
            <span>{useCase.hours_saved_per_week} hrs/wk</span>
          </span>
          <span className="manager-review-mobile__disclosure">Details and review</span>
        </summary>
        <div className="manager-review-mobile__content">
          <dl className="manager-review-mobile__facts">
            <div><dt>Department</dt><dd>{departmentName || 'Department unavailable'}</dd></div>
            <div><dt>AI tool</dt><dd>{useCase.ai_tool}</dd></div>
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

export default function ManagerReviewList({
  useCases,
  departmentNames,
  statuses,
  drafts,
  savingIds,
  rowErrors,
  savedId,
  hasFilters,
  onDraftChange,
  onSave,
}) {
  if (!useCases.length) {
    return (
      <section className="manager-review-empty" aria-labelledby="manager-review-empty-title">
        <h3 id="manager-review-empty-title">{hasFilters ? 'No use cases match these filters' : 'No employee use cases yet'}</h3>
        {hasFilters && <p>Reset the filters to see all employee submissions.</p>}
      </section>
    )
  }

  return (
    <>
      <div className="manager-review-table-wrap">
        <table className="manager-review-table">
          <caption className="visually-hidden">Employee AI use cases awaiting or receiving manager review</caption>
          <thead>
            <tr>
              <th scope="col">Use case</th>
              <th scope="col">Author</th>
              <th scope="col">Department</th>
              <th scope="col">AI tool</th>
              <th scope="col" className="manager-review-table__hours">Hours saved</th>
              <th scope="col">Review</th>
            </tr>
          </thead>
          <tbody>
            {useCases.map((useCase) => {
              const draft = drafts[useCase.id]
              const isSaving = savingIds.includes(useCase.id)
              return (
                <tr key={useCase.id}>
                  <th scope="row" className="manager-review-table__case">
                    <span>{useCase.title}</span>
                    <span className="manager-review-table__current-status"><StatusLabel status={draft?.status ?? useCase.status} /></span>
                  </th>
                  <td data-label="Author">{useCase.author_full_name}</td>
                  <td data-label="Department">{departmentNames.get(useCase.department_id) || 'Department unavailable'}</td>
                  <td data-label="AI tool">{useCase.ai_tool}</td>
                  <td data-label="Hours saved" className="manager-review-table__hours">{useCase.hours_saved_per_week}</td>
                  <td className="manager-review-table__review">
                    <ReviewEditor
                      variant="desktop"
                      useCase={useCase}
                      statuses={statuses}
                      draft={draft}
                      isSaving={isSaving}
                      error={rowErrors[useCase.id]}
                      isSaved={savedId === useCase.id}
                      onDraftChange={onDraftChange}
                      onSave={onSave}
                    />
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
    </>
  )
}
