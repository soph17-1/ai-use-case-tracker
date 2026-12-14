import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { supabase } from '../../lib/supabase.js'
import { signOutLocal } from './authService.js'

const LogoutContext = createContext(null)
const signOutTimeoutMs = 15000
const confirmationTimeoutMs = 10000

function getSessionIdentifier(session) {
  if (typeof session?.session_id === 'string') return session.session_id

  // This unverified claim is only a lifecycle fingerprint; AuthProvider remains the authorization source.
  const payload = session?.access_token?.split('.')[1]
  if (!payload || typeof atob !== 'function') return null

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const claims = JSON.parse(atob(padded))
    return typeof claims.session_id === 'string' ? claims.session_id : null
  } catch {
    return null
  }
}

export function LogoutProvider({ children }) {
  const auth = useAuth()
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')
  const operationRef = useRef(null)
  const requestGenerationRef = useRef(0)
  const logoutLockRef = useRef(false)
  const mountedRef = useRef(false)
  const authRef = useRef(auth)
  const sessionCycleRef = useRef({ active: false, userId: null, sessionId: null, generation: 0 })
  const outcomeRef = useRef(null)
  authRef.current = auth

  const finishOperation = useCallback((operation, nextStatus, nextMessage) => {
    if (
      operationRef.current?.id !== operation.id
      || requestGenerationRef.current !== operation.id
      || !operation.requestSettled
    ) return

    window.clearTimeout(operation.requestTimeoutId)
    window.clearTimeout(operation.confirmationTimeoutId)
    operationRef.current = null
    logoutLockRef.current = false
    outcomeRef.current = {
      userId: operation.userId,
      sessionGeneration: operation.sessionGeneration,
    }
    setStatus(nextStatus)
    setMessage(nextMessage)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestGenerationRef.current += 1
      const operation = operationRef.current
      if (operation) {
        window.clearTimeout(operation.requestTimeoutId)
        window.clearTimeout(operation.confirmationTimeoutId)
      }
      operationRef.current = null
      logoutLockRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!supabase) return undefined

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const sessionCycle = sessionCycleRef.current

      if (event === 'SIGNED_IN' && session?.user?.id) {
        const sessionId = getSessionIdentifier(session)
        if (!sessionId || !sessionCycle.sessionId || sessionId !== sessionCycle.sessionId) {
          sessionCycle.generation += 1
        }
        sessionCycle.active = true
        sessionCycle.userId = session.user.id
        sessionCycle.sessionId = sessionId
      } else if (event === 'SIGNED_OUT') {
        sessionCycle.active = false
        sessionCycle.userId = null
        sessionCycle.sessionId = null
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const activeUserId = auth.session?.user?.id ?? auth.user?.id ?? null
    const sessionId = getSessionIdentifier(auth.session)
    const sessionCycle = sessionCycleRef.current

    if (activeUserId) {
      if (
        !sessionCycle.active
        || sessionCycle.userId !== activeUserId
        || (sessionId && sessionCycle.sessionId && sessionCycle.sessionId !== sessionId)
      ) {
        sessionCycle.generation += 1
      }
      sessionCycle.active = true
      sessionCycle.userId = activeUserId
      if (sessionId) sessionCycle.sessionId = sessionId
    } else if (auth.status === 'unauthenticated') {
      sessionCycle.active = false
      sessionCycle.userId = null
      sessionCycle.sessionId = null
    }

    const operation = operationRef.current

    if (operation) {
      if (activeUserId && activeUserId !== operation.userId && !operation.accountChanged) {
        operation.accountChanged = true
      }
      if (sessionCycle.generation !== operation.sessionGeneration && !operation.sessionChanged) {
        operation.sessionChanged = true
      }

      if ((operation.accountChanged || operation.sessionChanged) && operation.phase === 'request') {
        setStatus(operation.requestTimedOut ? 'request-timeout' : 'account-changed')
        setMessage(operation.requestTimedOut
          ? 'The sign-out request is still unresolved. The account or session changed while it was pending; its effect on the active session is unknown. Reload to check the session.'
          : 'The account or session changed while sign-out was pending. Its effect on the active session is not yet confirmed.')
      }

      if (operation.phase === 'confirmation') {
        if (
          operation.accountChanged
          || operation.sessionChanged
          || (activeUserId && activeUserId !== operation.userId)
        ) {
          finishOperation(
            operation,
            'error',
            'The account or session changed before sign-out was confirmed. The current session state is unconfirmed; reload to check it.',
          )
        } else if (
          auth.status === 'unauthenticated'
          && !auth.session
          && !auth.user
        ) {
          finishOperation(operation, 'success', 'You are signed out of this browser session.')
        }
      }
      return
    }

    const outcome = outcomeRef.current
    const outcomeIsStale = outcome && activeUserId && (
      activeUserId !== outcome.userId
      || sessionCycle.generation !== outcome.sessionGeneration
    )
    if (outcomeIsStale) {
      outcomeRef.current = null
      setStatus('idle')
      setMessage('')
    }
  }, [auth.status, auth.session, auth.user, finishOperation])

  const handleLogout = useCallback(async () => {
    const startingUserId = authRef.current.session?.user?.id
    if (logoutLockRef.current || !startingUserId) return

    logoutLockRef.current = true
    const id = ++requestGenerationRef.current
    const operation = {
      id,
      userId: startingUserId,
      sessionGeneration: sessionCycleRef.current.generation,
      phase: 'request',
      requestSettled: false,
      accountChanged: false,
      sessionChanged: false,
      requestTimedOut: false,
      requestTimeoutId: null,
      confirmationTimeoutId: null,
    }
    operationRef.current = operation
    outcomeRef.current = null
    setMessage('')
    setStatus('pending')

    operation.requestTimeoutId = window.setTimeout(() => {
      if (operationRef.current?.id !== id || requestGenerationRef.current !== id) return
      if (operation.phase !== 'request' || operation.requestSettled) return
      operation.requestTimedOut = true
      setStatus('request-timeout')
      setMessage(operation.accountChanged || operation.sessionChanged
        ? 'The sign-out request is still unresolved. The account or session changed while it was pending; its effect on the active session is unknown. No second request was started. Reload to check.'
        : 'Sign-out is taking longer than expected. No second request was started. Reload to check the current session.')
    }, signOutTimeoutMs)

    let requestError = null
    try {
      const result = await signOutLocal()
      requestError = result.error
    } catch (error) {
      requestError = error
    }

    if (
      !mountedRef.current
      || operationRef.current?.id !== id
      || requestGenerationRef.current !== id
    ) return

    window.clearTimeout(operation.requestTimeoutId)
    operation.requestTimeoutId = null
    operation.requestSettled = true

    const currentAuth = authRef.current
    const currentUserId = currentAuth.session?.user?.id ?? currentAuth.user?.id ?? null
    if (currentUserId && currentUserId !== operation.userId) operation.accountChanged = true
    if (sessionCycleRef.current.generation !== operation.sessionGeneration) operation.sessionChanged = true

    if (operation.accountChanged || operation.sessionChanged) {
      finishOperation(
        operation,
        'error',
        'The account or session changed while sign-out was pending. Its effect on the active session is not confirmed; reload to check the current state.',
      )
      return
    }

    if (
      currentAuth.status === 'unauthenticated'
      && !currentAuth.session
      && !currentAuth.user
    ) {
      finishOperation(operation, 'success', 'You are signed out of this browser session.')
      return
    }

    if (requestError && currentUserId === operation.userId) {
      finishOperation(operation, 'error', 'We couldn’t sign out this browser session. Check the session and try again.')
      return
    }

    operation.phase = 'confirmation'
    setStatus('confirming')
    setMessage('Sign-out finished. Waiting for the active session to confirm it has cleared.')
    operation.confirmationTimeoutId = window.setTimeout(() => {
      if (
        !mountedRef.current
        || operationRef.current?.id !== id
        || requestGenerationRef.current !== id
        || operation.phase !== 'confirmation'
      ) return

      finishOperation(
        operation,
        'error',
        'Sign-out could not be confirmed by the current session state. Reload to check again.',
      )
    }, confirmationTimeoutMs)
  }, [finishOperation])

  const activeUserId = auth.session?.user?.id ?? auth.user?.id ?? null
  const sessionCycle = sessionCycleRef.current
  const outcome = outcomeRef.current
  const staleOutcome = !operationRef.current
    && Boolean(outcome && activeUserId && (
      activeUserId !== outcome.userId
      || sessionCycle.generation !== outcome.sessionGeneration
    ))
  const visibleStatus = staleOutcome ? 'idle' : status
  const visibleMessage = staleOutcome ? '' : message
  const isPending = Boolean(operationRef.current)

  return createElement(
    LogoutContext.Provider,
    {
      value: {
        status: visibleStatus,
        message: visibleMessage,
        hasSession: Boolean(auth.session?.user?.id),
        isPending,
        handleLogout,
      },
    },
    children,
  )
}

export function useLogout() {
  const value = useContext(LogoutContext)
  if (!value) throw new Error('useLogout must be used within LogoutProvider.')
  return value
}
