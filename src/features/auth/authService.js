import { supabase, supabaseConfigurationError } from '../../lib/supabase.js'

export async function getDepartments() {
  if (supabaseConfigurationError || !supabase) {
    throw new Error('The department service is unavailable.')
  }

  const { data, error } = await supabase
    .from('departments')
    .select('id, name')
    .order('name')

  if (error) throw error
  return data ?? []
}

export async function signUpEmployee({ fullName, email, password, departmentId }) {
  if (supabaseConfigurationError || !supabase) {
    throw new Error('The signup service is unavailable.')
  }

  return supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        department_id: departmentId,
      },
    },
  })
}

export async function signInWithPassword({ email, password }) {
  if (supabaseConfigurationError || !supabase) {
    throw new Error('The sign-in service is unavailable.')
  }

  return supabase.auth.signInWithPassword({ email, password })
}

export async function signOutLocal() {
  if (supabaseConfigurationError || !supabase) {
    throw new Error('The sign-out service is unavailable.')
  }

  return supabase.auth.signOut({ scope: 'local' })
}
