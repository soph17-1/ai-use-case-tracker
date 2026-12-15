import { supabase, supabaseConfigurationError } from '../../lib/supabase.js'
import { getDepartments } from '../auth/authService.js'

const useCaseColumns = 'id, user_id, title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment, created_at, updated_at'

function requireService() {
  if (supabaseConfigurationError || !supabase) {
    throw new Error('The use-case service is unavailable.')
  }
}

function requireUserId(userId) {
  if (typeof userId !== 'string' || userId.length === 0) {
    throw new Error('A signed-in user is required.')
  }
}

export { getDepartments }

export async function getMyUseCases(userId) {
  requireService()
  requireUserId(userId)

  const { data, error } = await supabase
    .from('use_cases')
    .select(useCaseColumns)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function getManagerUseCases(userId, { status = '', departmentId = '' } = {}) {
  requireService()
  requireUserId(userId)

  const { data, error } = await supabase.rpc('manager_list_use_cases', {
    p_status: status || null,
    p_department_id: departmentId || null,
  })

  if (error) throw error
  return data ?? []
}

export async function updateReviewedUseCase(userId, useCaseId, values) {
  requireService()
  requireUserId(userId)

  const { data, error } = await supabase
    .from('use_cases')
    .update({
      status: values.status,
      manager_comment: values.manager_comment,
    })
    .eq('id', useCaseId)
    .select('id, status, manager_comment')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('This review was not saved. The use case may have changed or is no longer available.')
  return data
}

export async function createMyUseCase(userId, values) {
  requireService()
  requireUserId(userId)

  const { data, error } = await supabase
    .from('use_cases')
    .insert({
      user_id: userId,
      title: values.title,
      problem: values.problem,
      ai_tool: values.ai_tool,
      department_id: values.department_id,
      hours_saved_per_week: values.hours_saved_per_week,
    })
    .select(useCaseColumns)
    .single()

  if (error) throw error
  return data
}

export async function updateMyUseCase(userId, useCaseId, values) {
  requireService()
  requireUserId(userId)

  const { data, error } = await supabase
    .from('use_cases')
    .update({
      title: values.title,
      problem: values.problem,
      ai_tool: values.ai_tool,
      department_id: values.department_id,
      hours_saved_per_week: values.hours_saved_per_week,
    })
    .eq('id', useCaseId)
    .eq('user_id', userId)
    .select(useCaseColumns)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('This use case was not updated. It may have been removed or is no longer available.')
  return data
}

export async function deleteMyUseCase(userId, useCaseId) {
  requireService()
  requireUserId(userId)

  const { data, error } = await supabase
    .from('use_cases')
    .delete()
    .eq('id', useCaseId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('This use case was not deleted. It may have been removed or is no longer available.')
  return data.id
}
