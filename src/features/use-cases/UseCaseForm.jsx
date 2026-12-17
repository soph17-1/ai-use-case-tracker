import { useRef, useState } from 'react'
import { allowedAiTools, validateUseCase } from './useCaseValidation.js'

function initialValues(useCase) {
  if (!useCase) {
    return {
      title: '',
      problem: '',
      ai_tool: '',
      department_id: '',
      hours_saved_per_week: '',
    }
  }

  return {
    title: useCase.title,
    problem: useCase.problem,
    ai_tool: useCase.ai_tool,
    department_id: useCase.department_id,
    hours_saved_per_week: String(useCase.hours_saved_per_week),
  }
}

function getSubmissionError(error) {
  if (error?.code === '42501') return 'Your change was blocked by the database permissions. Refresh the list and try again.'
  if (error?.message?.includes('not updated') || error?.message?.includes('account changed')) return error.message
  return 'Your use case could not be saved. Check your connection and try again.'
}

export default function UseCaseForm({
  mode,
  useCase,
  departments,
  departmentStatus,
  departmentError,
  onRetryDepartments,
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => initialValues(useCase))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitLockRef = useRef(false)
  const fieldRefs = useRef({})
  const isEditing = mode === 'edit'

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitLockRef.current) return

    const validation = validateUseCase(values, departments, departmentStatus)
    setErrors(validation.errors)
    setFormError('')
    const firstInvalidField = Object.keys(validation.errors)[0]
    if (firstInvalidField) {
      fieldRefs.current[firstInvalidField]?.focus()
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
      await onSubmit(validation.payload)
    } catch (error) {
      setFormError(getSubmissionError(error))
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  const title = isEditing ? 'Edit use case' : 'Add a use case'
  const departmentUnavailable = departmentStatus !== 'ready'

  return (
    <section className="use-case-form-panel" aria-labelledby="use-case-form-title">
      <h2 id="use-case-form-title">{title}</h2>
      <form className="use-case-form" onSubmit={handleSubmit} noValidate>
        <div className="use-case-field">
          <label htmlFor="use-case-title">Title <span>(required)</span></label>
          <input
            ref={(node) => { fieldRefs.current.title = node }}
            id="use-case-title"
            name="title"
            value={values.title}
            onChange={updateField}
            autoFocus
            required
            autoComplete="off"
            placeholder="Enter a short, clear title…"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'use-case-title-error' : undefined}
          />
          {errors.title && <p className="use-case-field-error" id="use-case-title-error">{errors.title}</p>}
        </div>

        <div className="use-case-field">
          <label htmlFor="use-case-problem">Problem it solves <span>(required)</span></label>
          <textarea
            ref={(node) => { fieldRefs.current.problem = node }}
            id="use-case-problem"
            name="problem"
            value={values.problem}
            onChange={updateField}
            rows={5}
            required
            placeholder="Describe the task, challenge, or process you want to improve with AI…"
            aria-invalid={Boolean(errors.problem)}
            aria-describedby={errors.problem ? 'use-case-problem-error' : undefined}
          />
          {errors.problem && <p className="use-case-field-error" id="use-case-problem-error">{errors.problem}</p>}
        </div>

        <div className="use-case-form-grid">
          <div className="use-case-field">
            <label htmlFor="use-case-ai-tool">AI tool</label>
            <select
              ref={(node) => { fieldRefs.current.ai_tool = node }}
              id="use-case-ai-tool"
              name="ai_tool"
              value={values.ai_tool}
              onChange={updateField}
              required
              aria-invalid={Boolean(errors.ai_tool)}
              aria-describedby={errors.ai_tool ? 'use-case-ai-tool-error' : undefined}
            >
              <option value="">Choose a tool</option>
              {allowedAiTools.map((tool) => <option key={tool} value={tool}>{tool}</option>)}
            </select>
            {errors.ai_tool && <p className="use-case-field-error" id="use-case-ai-tool-error">{errors.ai_tool}</p>}
          </div>

          <div className="use-case-field">
            <label htmlFor="use-case-department">Department</label>
            <select
              ref={(node) => { fieldRefs.current.department_id = node }}
              id="use-case-department"
              name="department_id"
              value={values.department_id}
              onChange={updateField}
              required
              disabled={departmentUnavailable || isSubmitting}
              aria-invalid={Boolean(errors.department_id)}
              aria-describedby={errors.department_id ? 'use-case-department-error' : undefined}
            >
              <option value="">
                {departmentStatus === 'loading' ? 'Loading departments…' : 'Choose a department'}
              </option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>{department.name}</option>
              ))}
            </select>
            {departmentStatus === 'error' && departmentError && (
              <div className="use-case-field__unavailable">
                <p className="use-case-field-hint" role="status">{departmentError}</p>
                <button className="use-cases-secondary-action" type="button" onClick={onRetryDepartments} disabled={isSubmitting}>
                  Retry department list
                </button>
              </div>
            )}
            {errors.department_id && <p className="use-case-field-error" id="use-case-department-error">{errors.department_id}</p>}
          </div>
        </div>

        <div className="use-case-field use-case-field--hours">
          <label htmlFor="use-case-hours">Hours saved per week</label>
          <input
            ref={(node) => { fieldRefs.current.hours_saved_per_week = node }}
            id="use-case-hours"
            name="hours_saved_per_week"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="e.g. 2.5"
            value={values.hours_saved_per_week}
            onChange={updateField}
            required
            aria-invalid={Boolean(errors.hours_saved_per_week)}
            aria-describedby={errors.hours_saved_per_week ? 'use-case-hours-error' : undefined}
          />
          <p className="use-case-field-hint">Use 0 if you do not have an estimate yet. Decimal values are accepted.</p>
          {errors.hours_saved_per_week && <p className="use-case-field-error" id="use-case-hours-error">{errors.hours_saved_per_week}</p>}
        </div>

        {formError && <p className="use-case-form-error" role="alert">{formError}</p>}

        <div className="use-case-form-actions">
          <button className="use-cases-primary-action" type="submit" disabled={isSubmitting || departmentUnavailable}>
            {isSubmitting ? 'Saving…' : isEditing ? 'Save changes' : 'Save use case'}
          </button>
          <button className="use-cases-secondary-action" type="button" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}
