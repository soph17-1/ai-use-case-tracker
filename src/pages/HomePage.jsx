import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../components/auth/AuthProvider.jsx'
import { signOutLocal } from '../features/auth/authService.js'

const signOutTimeoutMs = 15000

export default function HomePage() {
  const auth = useAuth()
  const [logoutStatus, setLogoutStatus] = useState('idle')
  const [logoutMessage, setLogoutMessage] = useState('')
  const logoutLockRef = useRef(false)
  const operationRef = useRef(null)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(false)
  const authRef = useRef(auth)
  const errorUserIdRef = useRef(null)
  authRef.current = auth

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
    }
  }, [])

  useEffect(() => {
    const operation = operationRef.current
    const activeUserId = auth.session?.user?.id ?? auth.user?.id ?? null

    if (operation && activeUserId && activeUserId !== operation.userId) {
      setLogoutStatus('account-changed')
      setLogoutMessage('The active account changed while sign-out was pending. Check the current session; this account may still be signed in.')
    }

    if (
      ['confirming', 'request-timeout'].includes(logoutStatus)
      && auth.status === 'unauthenticated'
      && !auth.session
      && !auth.user
    ) {
      if (operationRef.current) {
        setLogoutStatus('success')
        setLogoutMessage('You are signed out of this browser session.')
        return
      }
      logoutLockRef.current = false
      setLogoutStatus('success')
      setLogoutMessage('You are signed out of this browser session.')
      return
    }

    if (
      activeUserId
      && errorUserIdRef.current
      && activeUserId !== errorUserIdRef.current
      && logoutStatus === 'error'
    ) {
      errorUserIdRef.current = null
      setLogoutStatus('idle')
      setLogoutMessage('')
    }
  }, [logoutStatus, auth.status, auth.session, auth.user])

  useEffect(() => {
    if (!['pending', 'account-changed'].includes(logoutStatus)) return
    const requestId = requestIdRef.current
    const timer = window.setTimeout(() => {
      if (requestIdRef.current !== requestId || !operationRef.current) return
      setLogoutStatus('request-timeout')
      setLogoutMessage('Sign-out is taking longer than expected. No second sign-out was started. Reload to check the current session.')
    }, signOutTimeoutMs)
    return () => window.clearTimeout(timer)
  }, [logoutStatus])

  useEffect(() => {
    if (logoutStatus !== 'confirming') return
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return
      logoutLockRef.current = false
      operationRef.current = null
      errorUserIdRef.current = authRef.current.session?.user?.id ?? null
      setLogoutStatus('error')
      setLogoutMessage('Sign-out could not be confirmed by the current session state. Reload to check again.')
    }, 10000)
    return () => window.clearTimeout(timer)
  }, [logoutStatus])

  async function handleLogout() {
    if (logoutLockRef.current || !auth.session?.user?.id) return
    logoutLockRef.current = true
    const requestId = ++requestIdRef.current
    const operation = { id: requestId, userId: auth.session.user.id }
    operationRef.current = operation
    setLogoutMessage('')
    setLogoutStatus('pending')

    try {
      const { error } = await signOutLocal()
      if (!mountedRef.current || requestIdRef.current !== requestId) return
      if (error) throw error
      operationRef.current = null

      const activeUserId = authRef.current.session?.user?.id ?? authRef.current.user?.id ?? null
      if (activeUserId && activeUserId !== operation.userId) {
        logoutLockRef.current = false
        errorUserIdRef.current = activeUserId
        setLogoutStatus('error')
        setLogoutMessage('The active account changed during sign-out. This account may still be signed in; check before continuing.')
        return
      }

      setLogoutStatus('confirming')
    } catch {
      if (!mountedRef.current || requestIdRef.current !== requestId) return
      operationRef.current = null
      const currentAuth = authRef.current
      if (currentAuth.status === 'unauthenticated' && !currentAuth.session && !currentAuth.user) {
        setLogoutStatus('confirming')
        return
      }
      logoutLockRef.current = false
      errorUserIdRef.current = auth.session?.user?.id ?? null
      setLogoutStatus('error')
      setLogoutMessage('We couldn’t sign out this browser session. Check the session and try again.')
    }
  }

  const hasSession = Boolean(auth.session?.user?.id)
  const profileIsVerified = auth.status === 'authenticated'
    && auth.profile?.id === auth.session?.user?.id
    && auth.user?.id === auth.session?.user?.id
  const logoutPending = Boolean(operationRef.current)
    || ['pending', 'account-changed', 'request-timeout', 'confirming'].includes(logoutStatus)

  return (
    <main className="signup-page">
      <section className="signup-panel text-center" aria-labelledby="home-title">
        <p className="mb-5 text-sm font-semibold text-[var(--color-ink-muted)]">AI Implementers Academy</p>
        <h1 id="home-title" className="signup-title">AI Use-Case Tracker</h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--color-ink-muted)]">Project setup is ready.</p>

        {auth.status === 'loading' && <p className="mt-6 text-sm text-[var(--color-ink-muted)]" role="status">Checking your account…</p>}
        {hasSession && !profileIsVerified && (
          <p className="mt-6 text-sm text-[var(--color-ink-muted)]" role="status">
            A browser session is active, but the profile has not been verified.
          </p>
        )}
        {profileIsVerified && (
          <p className="mt-6 text-sm text-[var(--color-ink-muted)]" role="status">
            Signed in as {auth.profile.full_name} ({auth.profile.role}).
          </p>
        )}

        {hasSession ? (
          <div className="mt-6">
            <button className="signup-button" type="button" onClick={handleLogout} disabled={logoutPending}>
              {logoutPending ? 'Signing out…' : 'Sign out'}
            </button>
            {logoutMessage && logoutStatus !== 'success' && <p className={`mt-4 text-sm ${logoutStatus === 'error' ? 'text-[var(--color-error)]' : 'text-[var(--color-ink-muted)]'}`} role={logoutStatus === 'error' ? 'alert' : 'status'}>{logoutMessage}</p>}
            {logoutStatus === 'request-timeout' && <button className="signup-text-button mt-3" type="button" onClick={() => window.location.reload()}>Reload to check session</button>}
          </div>
        ) : auth.status === 'unauthenticated' ? (
          <>
            {logoutMessage && <p className={`mt-6 text-sm ${logoutStatus === 'error' ? 'text-[var(--color-error)]' : 'text-[var(--color-ink-muted)]'}`} role={logoutStatus === 'error' ? 'alert' : 'status'}>{logoutMessage}</p>}
            <p className="signup-panel__footer"><Link to="/login">Sign in</Link> or <Link to="/signup">create an account</Link>.</p>
          </>
        ) : auth.status === 'error' ? (
          <div className="mt-6">
            <p className="text-sm text-[var(--color-error)]" role="alert">We couldn’t check whether a session is active. Reload the page to check again before signing in.</p>
            <button className="signup-button signup-button--secondary" type="button" onClick={() => window.location.reload()}>Reload project home</button>
          </div>
        ) : null}
      </section>
    </main>
  )
}
