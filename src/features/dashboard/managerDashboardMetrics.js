export const DASHBOARD_STATUSES = ['Idea', 'Testing', 'In use', 'Rejected']
export const DASHBOARD_AI_TOOLS = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other']

export function calculateManagerDashboardMetrics(useCases, departments) {
  const departmentNames = new Map(departments.map(({ id, name }) => [id, name]))
  const statusCounts = new Map(DASHBOARD_STATUSES.map((status) => [status, 0]))
  const departmentHours = new Map(departments.map(({ id, name }) => [id, { id, name, hours: 0 }]))
  const toolCounts = new Map(DASHBOARD_AI_TOOLS.map((tool) => [tool, 0]))
  let inUseHours = 0

  for (const useCase of useCases) {
    if (!statusCounts.has(useCase.status)) {
      throw new Error(`Unsupported use-case status: ${useCase.status ?? 'missing'}`)
    }
    if (!toolCounts.has(useCase.ai_tool)) {
      throw new Error(`Unsupported AI tool: ${useCase.ai_tool ?? 'missing'}`)
    }

    const hours = Number(useCase.hours_saved_per_week)
    if (!Number.isFinite(hours) || hours < 0) {
      throw new Error('A use case has an invalid weekly hours value.')
    }

    const department = departmentHours.get(useCase.department_id)
    if (!department) {
      throw new Error(`Department data is missing for ${departmentNames.get(useCase.department_id) ?? useCase.department_id ?? 'a use case'}.`)
    }

    statusCounts.set(useCase.status, statusCounts.get(useCase.status) + 1)
    department.hours += hours
    toolCounts.set(useCase.ai_tool, toolCounts.get(useCase.ai_tool) + 1)
    if (useCase.status === 'In use') inUseHours += hours
  }

  const statuses = DASHBOARD_STATUSES.map((status) => ({ status, count: statusCounts.get(status) }))
  const departmentsByHours = [...departmentHours.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
  const tools = DASHBOARD_AI_TOOLS.map((tool) => ({ tool, count: toolCounts.get(tool) }))
  const highestToolCount = Math.max(0, ...tools.map(({ count }) => count))

  return {
    inUseHours,
    statuses,
    departments: departmentsByHours,
    tools,
    mostUsedTools: highestToolCount === 0
      ? []
      : tools.filter(({ count }) => count === highestToolCount).map(({ tool }) => tool),
  }
}
