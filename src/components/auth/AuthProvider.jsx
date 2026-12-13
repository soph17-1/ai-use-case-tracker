import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, supabaseConfigurationError } from '../../lib/supabase.js'

const AuthContext = createContext(null)

const initialAuthState = {
  status: 'loading',
  session: null,
  user: null,
  profile: null,
  error: null,
}

function clearTimer(pendingProfileRef) {
  if (pendingProfileRef.current?.timerId !== undefined) {
    window.clearTimeout(pendingProfileRef.current.timerId)
  }
  pendingProfileRef.current = null
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(initialAuthState)
  const currentUserIdRef = useRef(null)
  const requestGenerationRef = useRef(0)
  const pendingProfileRef = useRef(null)
  const loadedProfileUserIdRef = useRef(null)
  const latestSessionRef = useRef(null)
  const scheduleProfileRef = useRef(null)

  const retryProfile = useCallback(() => {
    const session = latestSessionRef.current
    const userId = session?.user?.id
    if (!userId || !scheduleProfileRef.current) return

    clearTimer(pendingProfileRef)
    const generation = ++requestGenerationRef.current
    loadedProfileUserIdRef.current = null
    setAuthState({
      status: 'loading',
      session,
      user: session.user,
      profile: null,
      error: null,
    })
    scheduleProfileRef.current(userId, session, generation)
  }, [])

  useEffect(() => {
    let active = true
    let authEventRevision = 0

    if (supabaseConfigurationError || !supabase) {
      setAuthState({
        ...initialAuthState,
        status: 'error',
        error: new Error(supabaseConfigurationError),
      })
      return () => {
        active = false
      }
    }

    const isActive = () => active

    const loadProfile = async (userId, session, generation) => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, department_id, role, created_at')
          .eq('id', userId)
          .maybeSingle()

        if (!isActive() || requestGenerationRef.current !== generation) return

        const validProfile = data
          && data.id === userId
          && typeof data.full_name === 'string'
          && data.full_name.trim().length > 0
          && typeof data.department_id === 'string'
          && ['employee', 'manager'].includes(data.role)

        if (error || !validProfile) {
          loadedProfileUserIdRef.current = null
          setAuthState({
            status: 'profile-error',
            session: latestSessionRef.current ?? session,
            user: (latestSessionRef.current ?? session).user,
            profile: null,
            error: error ?? new Error('The authenticated user profile is missing or invalid.'),
          })
          return
        }

        loadedProfileUserIdRef.current = userId
        setAuthState({
          status: 'authenticated',
          session: latestSessionRef.current ?? session,
          user: (latestSessionRef.current ?? session).user,
          profile: data,
          error: null,
        })
      } catch (error) {
        if (!isActive() || requestGenerationRef.current !== generation) return

        loadedProfileUserIdRef.current = null
        setAuthState({
          status: 'profile-error',
          session: latestSessionRef.current ?? session,
          user: (latestSessionRef.current ?? session).user,
          profile: null,
          error,
        })
      } finally {
        if (pendingProfileRef.current?.generation === generation) {
          pendingProfileRef.current = null
        }
      }
    }

    const scheduleProfile = (userId, session, generation) => {
      const timerId = window.setTimeout(() => {
        if (isActive() && requestGenerationRef.current === generation) {
          void loadProfile(userId, session, generation)
        }
      }, 0)
      pendingProfileRef.current = { generation, timerId }
    }
    scheduleProfileRef.current = scheduleProfile

    const applySession = (session) => {
      if (!active) return

      if (!session?.user?.id) {
        requestGenerationRef.current += 1
        currentUserIdRef.current = null
        latestSessionRef.current = null
        loadedProfileUserIdRef.current = null
        clearTimer(pendingProfileRef)
        setAuthState({ ...initialAuthState, status: 'unauthenticated' })
        return
      }

      const userId = session.user.id
      latestSessionRef.current = session

      if (currentUserIdRef.current !== userId) {
        requestGenerationRef.current += 1
        currentUserIdRef.current = userId
        loadedProfileUserIdRef.current = null
        clearTimer(pendingProfileRef)
        setAuthState({
          status: 'loading',
          session,
          user: session.user,
          profile: null,
          error: null,
        })
      } else {
        setAuthState((current) => ({ ...current, session, user: session.user }))
      }

      const generation = requestGenerationRef.current
      if (
        pendingProfileRef.current?.generation === generation
        || loadedProfileUserIdRef.current === userId
      ) return

      scheduleProfile(userId, session, generation)
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventRevision += 1
      applySession(session)
    })

    const revisionAtSessionRequest = authEventRevision
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventRevision !== revisionAtSessionRequest) return
      if (error) {
        setAuthState({ ...initialAuthState, status: 'error', error })
        return
      }
      applySession(data.session)
    }).catch((error) => {
      if (active && authEventRevision === revisionAtSessionRequest) {
        setAuthState({ ...initialAuthState, status: 'error', error })
      }
    })

    return () => {
      active = false
      requestGenerationRef.current += 1
      clearTimer(pendingProfileRef)
      currentUserIdRef.current = null
      loadedProfileUserIdRef.current = null
      latestSessionRef.current = null
      scheduleProfileRef.current = null
      subscription.unsubscribe()
    }
  }, [])

  const contextValue = { ...authState, retryProfile }

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return context
}
