export const allowedAiTools = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other']

export function validateUseCase(values, departments, departmentStatus) {
  const errors = {}
  if (!values.title.trim()) errors.title = 'Enter a title.'
  if (!values.problem.trim()) errors.problem = 'Describe the problem this use case addresses.'
  if (!allowedAiTools.includes(values.ai_tool)) errors.ai_tool = 'Choose an AI tool from the list.'

  if (departmentStatus !== 'ready') {
    errors.department_id = 'Department options are not available yet. Try loading them again.'
  } else if (!departments.some((department) => department.id === values.department_id)) {
    errors.department_id = 'Choose a department.'
  }

  const rawHours = String(values.hours_saved_per_week ?? '').trim()
  const hours = Number(rawHours)
  if (!rawHours) errors.hours_saved_per_week = 'Enter weekly hours saved.'
  else if (!Number.isFinite(hours)) errors.hours_saved_per_week = 'Enter a finite number of hours.'
  else if (hours < 0) errors.hours_saved_per_week = 'Enter zero or more hours.'

  return {
    errors,
    payload: Object.keys(errors).length === 0
      ? { ...values, title: values.title.trim(), problem: values.problem.trim(), hours_saved_per_week: hours }
      : null,
  }
}
