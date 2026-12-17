import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../components/auth/AuthProvider.jsx'
import { signInWithPassword } from './authService.js'
import GuestOnlyRoute from '../../components/auth/GuestOnlyRoute.jsx'
import { useAuthOperation, useLogout } from './useLogout.js'
import AuthLayout from './AuthLayout.jsx'

const verificationTimeoutMs = 15000
const publicDemoManagerEmail = "jordan.lee.manager.demo@example.com"
const publicDemoManagerPassword = "EKhG-FpH6crf_bQ4E1kJQMb2Dgq6n5Sa1i9r6RrVNvwDr_bd"

function Message({ title, children, action, error = false }) {
  return (
    <section
      className={`signup-message${error ? ' signup-message--error' : ''}`}
      aria-labelledby="login-message-title"
      role={error ? 'alert' : 'status'}
    >
      <h1 id="login-message-title" className="signup-title">{title}</h1>
      <div className="signup-message__body">{children}</div>
      {action}
    </section>
  )
}

export default function LoginPage() {
  const auth = useAuth()
  const logout = useLogout()
  const authOperation = useAuthOperation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [attempt, setAttempt] = useState({ status: 'idle', userId: null })
  const [focusTarget, setFocusTarget] = useState('')
  const [demoCopyStatus, setDemoCopyStatus] = useState('')
  const mountedRef = useRef(false)
  const requestIdRef = useRef(0)
  const submitLockRef = useRef(false)
  const fieldRefs = useRef({})

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
    }
  }, [])

  useEffect(() => {
    if (!focusTarget) return
    fieldRefs.current[focusTarget]?.focus()
    setFocusTarget('')
  }, [focusTarget])

  useEffect(() => {
    if (attempt.status !== 'submitting') return
    // Keep the submission lock: the Supabase request may complete after this UI timeout.
    const timer = window.setTimeout(() => {
      setAttempt((current) => current.status === 'submitting'
        ? { status: 'request-timeout', userId: null }
        : current)
    }, verificationTimeoutMs)
    return () => window.clearTimeout(timer)
  }, [attempt.status])

  useEffect(() => {
    if (attempt.status !== 'verifying' || !attempt.userId) return
    const expectedUserId = attempt.userId

    if (
      (auth.session?.user?.id && auth.session.user.id !== expectedUserId)
      || (auth.user?.id && auth.user.id !== expectedUserId)
    ) {
      submitLockRef.current = false
      setAttempt({ status: 'session-mismatch', userId: expectedUserId })
      return
    }

    if (auth.status === 'error') {
      submitLockRef.current = false
      setAttempt({ status: 'auth-error', userId: expectedUserId })
      return
    }

    if (auth.status === 'unauthenticated') {
      const timer = window.setTimeout(() => {
        setAttempt((current) => current.status === 'verifying' && current.userId === expectedUserId
          ? { status: 'session-lost', userId: expectedUserId }
          : current)
        submitLockRef.current = false
      }, 900)
      return () => window.clearTimeout(timer)
    }

    if (auth.status === 'profile-error') {
      submitLockRef.current = false
      setAttempt({ status: 'profile-error', userId: expectedUserId })
      return
    }

    if (auth.status !== 'authenticated') return

    const identityMatches = auth.session?.user?.id === expectedUserId
      && auth.user?.id === expectedUserId
      && auth.profile?.id === expectedUserId
    const roleIsValid = ['employee', 'manager'].includes(auth.profile?.role)

    if (!identityMatches || !roleIsValid) {
      submitLockRef.current = false
      setAttempt({ status: 'profile-error', userId: expectedUserId })
      return
    }

    submitLockRef.current = false
    setPassword('')
    navigate('/', { replace: true })
  }, [attempt, auth.status, auth.session, auth.user, auth.profile, navigate])

  useEffect(() => {
    if (attempt.status !== 'verifying' || !attempt.userId) return
    const expectedUserId = attempt.userId
    const timer = window.setTimeout(() => {
      setAttempt((current) => current.status === 'verifying' && current.userId === expectedUserId
        ? { status: 'timeout', userId: expectedUserId }
        : current)
      submitLockRef.current = false
    }, verificationTimeoutMs)
    return () => window.clearTimeout(timer)
  }, [attempt.status, attempt.userId])

  function validate() {
    const errors = {}
    if (!email) errors.email = 'Enter your email address.'
    else if (fieldRefs.current.email?.validity.typeMismatch) errors.email = 'Enter an email address in a valid format.'
    if (password.length === 0) errors.password = 'Enter your password.'
    setFieldErrors(errors)
    const firstInvalid = errors.email ? 'email' : errors.password ? 'password' : ''
    setFocusTarget(firstInvalid)
    return Object.keys(errors).length === 0
  }

  async function copyDemoCredential(label, value) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(value)
      setDemoCopyStatus(`${label} copied.`)
    } catch {
      setDemoCopyStatus(`Could not copy ${label.toLowerCase()}. Select and copy the displayed value instead.`)
    }
  }

  function canRetryProfile() {
    return Boolean(
      attempt.userId
      && ['profile-error', 'timeout'].includes(attempt.status)
      && auth.session?.user?.id === attempt.userId
      && auth.user?.id === attempt.userId
      && ['loading', 'authenticated', 'profile-error'].includes(auth.status)
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (logout.isPending || authOperation.isPending || submitLockRef.current || attempt.status !== 'idle' || auth.status !== 'unauthenticated') return
    if (!authOperation.isLockSupported) {
      setFormError('Sign-in is unavailable because this browser cannot coordinate authentication safely across tabs. Open the app in a supported browser over HTTPS. If a session may already be active, use session recovery to check it.')
      return
    }
    if (!validate()) return

    const operationId = authOperation.begin('login')
    if (operationId === null) return

    submitLockRef.current = true
    const requestId = ++requestIdRef.current
    setFormError('')
    setAttempt({ status: 'submitting', userId: null })

    try {
      const mutation = await authOperation.run(
        operationId,
        () => signInWithPassword({ email, password }),
      )
      if (!mutation.acquired) {
        if (!mountedRef.current || requestIdRef.current !== requestId) return
        submitLockRef.current = false
        setAttempt({ status: 'idle', userId: null })
        setFormError(mutation.reason === 'contended'
          ? 'Another tab is completing an authentication action. No sign-in request was sent. Wait for it to finish, then try again.'
          : 'Sign-in could not be coordinated safely. No request was sent. Reload to check the current session or open the app in a supported browser over HTTPS.')
        return
      }
      if (mutation.error) throw mutation.error
      const { data, error } = mutation.value
      if (error) {
        authOperation.complete(operationId)
        throw error
      }
      const returnedUserId = data.user?.id
      const sessionUserId = data.session?.user?.id
      if (!data.session) {
        authOperation.complete(operationId)
        if (!mountedRef.current || requestIdRef.current !== requestId) return
        submitLockRef.current = false
        setAttempt({ status: 'no-session', userId: returnedUserId ?? null })
        return
      }
      if (!returnedUserId || returnedUserId !== sessionUserId) {
        authOperation.complete(operationId)
        if (!mountedRef.current || requestIdRef.current !== requestId) return
        submitLockRef.current = false
        setAttempt({ status: 'session-mismatch', userId: returnedUserId ?? null })
        return
      }
      authOperation.complete(operationId, returnedUserId)
      if (!mountedRef.current || requestIdRef.current !== requestId) return

      setPassword('')
      setAttempt({ status: 'verifying', userId: returnedUserId })
    } catch {
      authOperation.complete(operationId)
      if (!mountedRef.current || requestIdRef.current !== requestId) return
      submitLockRef.current = false
      setAttempt({ status: 'idle', userId: null })
      setFormError('We couldn’t sign you in. Check your email and password, then try again.')
    }
  }

  function retryProfile() {
    const expectedUserId = attempt.userId
    if (!canRetryProfile()) return
    submitLockRef.current = true
    setAttempt({ status: 'verifying', userId: expectedUserId })
    auth.retryProfile()
  }

  if (logout.isPending) {
    const requestTimedOut = logout.status === 'request-timeout'
    return (
      <AuthLayout page="login" compact>
        <Message title={requestTimedOut ? 'Sign-out is still pending.' : 'Checking sign-out before continuing.'}>
          <p>
            {requestTimedOut
              ? 'The original sign-out request has not returned. No sign-in request was sent. Reload to check the current session; sign-in will not be retried automatically.'
              : logout.message || 'Wait for sign-out and local session confirmation before starting another authentication request.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {requestTimedOut && <button className="signup-button signup-button--secondary" type="button" onClick={() => window.location.reload()}>Reload to check session</button>}
            <Link className="signup-text-button" to="/recovery">Open session recovery</Link>
          </div>
        </Message>
      </AuthLayout>
    )
  }

  if (authOperation.isPending) {
    const timedOut = ['request-timeout', 'verification-timeout', 'verification-error'].includes(authOperation.operation.status)
    return (
      <AuthLayout page="login" compact>
        <Message title={timedOut ? 'Authentication is still being checked.' : 'Authentication is in progress.'} error={timedOut}>
          <p>{timedOut
            ? 'The original authentication operation may still affect this browser session. No second request was sent. Reload to check the current session before trying again.'
            : 'Wait for the current authentication operation and account verification to finish before starting another one.'}</p>
          {timedOut && <button className="signup-button signup-button--secondary mt-6" type="button" onClick={() => window.location.reload()}>Reload to check session</button>}
        </Message>
      </AuthLayout>
    )
  }

  if (auth.status === 'loading' && attempt.status === 'idle') {
    return <AuthLayout page="login" compact><Message title="Checking your session…"><p>Sign in will be available when the current session check is complete.</p></Message></AuthLayout>
  }

  if (auth.status === 'authenticated' && attempt.status === 'idle') {
    return <GuestOnlyRoute />
  }

  if (auth.status === 'profile-error' && attempt.status === 'idle') {
    const matchingSession = Boolean(auth.session?.user?.id && auth.session.user.id === auth.user?.id)
    return (
      <AuthLayout page="login" compact>
        <Message title="We couldn’t verify your profile." error action={matchingSession ? <div className="mt-6 flex flex-wrap items-center gap-4"><button className="signup-button" type="button" onClick={auth.retryProfile}>Retry profile check</button><Link className="signup-text-button" to="/">Project home</Link></div> : <Link className="signup-button signup-button--secondary" to="/">Project home</Link>}>
          <p>Sign in is unavailable until the current account profile can be verified. {matchingSession ? 'Retry the profile check or return home.' : 'Return home to check the current account state.'}</p>
        </Message>
      </AuthLayout>
    )
  }

  if (auth.status === 'error' && attempt.status === 'idle') {
    return <AuthLayout page="login" compact><Message title="We couldn’t check your session." error><p>Reload this page to check your sign-in state before continuing.</p><button className="signup-button signup-button--secondary" type="button" onClick={() => window.location.reload()}>Reload login</button></Message></AuthLayout>
  }

  if (attempt.status === 'request-timeout') {
    return (
      <AuthLayout page="login" compact>
        <Message title="Sign-in is taking longer than expected." error action={<div className="mt-6 flex flex-wrap items-center gap-4"><Link className="signup-button signup-button--secondary" to="/">Check project home</Link><button className="signup-text-button" type="button" onClick={() => window.location.reload()}>Reload login</button></div>}>
          <p>The sign-in request may still be completing. No second request was sent. Visit project home to check the current session, or reload this page before trying again.</p>
        </Message>
      </AuthLayout>
    )
  }

  if (attempt.status === 'profile-error' || attempt.status === 'timeout' || attempt.status === 'auth-error' || attempt.status === 'session-lost' || attempt.status === 'session-mismatch' || attempt.status === 'no-session') {
    const showRetry = canRetryProfile()
    const title = attempt.status === 'timeout'
      ? 'Profile verification is taking longer than expected.'
      : attempt.status === 'profile-error'
        ? 'We couldn’t verify your profile.'
        : attempt.status === 'session-mismatch'
          ? 'The active account changed during sign in.'
          : attempt.status === 'no-session'
            ? 'No active sign-in session was returned.'
          : attempt.status === 'auth-error'
            ? 'We couldn’t confirm the current session.'
            : 'The sign-in session is no longer available.'
    return (
      <AuthLayout page="login" compact>
        <Message title={title} error action={showRetry ? <div className="mt-6 flex flex-wrap items-center gap-4"><button className="signup-button" type="button" onClick={retryProfile}>Retry profile check</button><Link className="signup-text-button" to="/">Project home</Link></div> : <Link className="signup-button signup-button--secondary" to="/">Project home</Link>}>
          <p>{showRetry ? 'Retry checks the profile for this same session. Sign in will not be repeated.' : attempt.status === 'no-session' ? 'This page will not treat the account as signed in. No request was automatically repeated. Return home to check the current session before trying again.' : 'No request was automatically repeated. Return home to check the current account state, then try again if needed.'}</p>
        </Message>
      </AuthLayout>
    )
  }

  if (attempt.status === 'submitting' || attempt.status === 'verifying') {
    return <AuthLayout page="login" compact><Message title={attempt.status === 'submitting' ? 'Signing you in…' : 'Verifying your profile…'}><p aria-live="polite">{attempt.status === 'submitting' ? 'Please wait while your account is checked.' : 'Access is ready after your employee or manager profile is confirmed.'}</p></Message></AuthLayout>
  }

  return (
    <AuthLayout page="login">
      <section className="auth-form-card" aria-labelledby="login-title">
        <header className="signup-panel__header">
          <h1 id="login-title" className="signup-title">Welcome back</h1>
          <p>Sign in to your workspace.</p>
        </header>
        <form className="signup-form" onSubmit={handleSubmit} noValidate>
          <div className="signup-field">
            <label htmlFor="login-email">Email address</label>
            <input
              autoComplete="email"
              id="login-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              ref={(element) => { fieldRefs.current.email = element }}
              value={email}
              onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: '' })); setFormError('') }}
              required
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            />
            {fieldErrors.email && <p className="signup-field__error" id="login-email-error">{fieldErrors.email}</p>}
          </div>
          <div className="signup-field">
            <label htmlFor="login-password">Password</label>
            <input
              autoComplete="current-password"
              id="login-password"
              name="password"
              type="password"
              placeholder="Enter your password"
              ref={(element) => { fieldRefs.current.password = element }}
              value={password}
              onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => ({ ...current, password: '' })); setFormError('') }}
              required
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
            />
            {fieldErrors.password && <p className="signup-field__error" id="login-password-error">{fieldErrors.password}</p>}
          </div>
          {!authOperation.isLockSupported && <p className="signup-form__error" role="alert">Cross-tab authentication safety requires a supported browser and a secure page context. Sign in is disabled here. If a session may already be active, open <Link to="/recovery">session recovery</Link> or use the app in a supported browser over HTTPS.</p>}
          {formError && <p className="signup-form__error" role="alert">{formError}</p>}
          <button className="signup-button" type="submit" disabled={!authOperation.isLockSupported || logout.isPending || authOperation.isPending || attempt.status !== 'idle' || auth.status !== 'unauthenticated'}>
            {attempt.status === 'submitting' ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <section className="demo-credentials" aria-labelledby="demo-credentials-title">
          <h2 id="demo-credentials-title">Explore the demo</h2>
          <p className="demo-credentials__intro">Public Demo Manager credentials</p>
          <p className="demo-credentials__notice">
            These credentials are public. Anyone can use manager features and view all use cases. Use only fictional or test data.
          </p>
          <dl className="demo-credentials__list">
            <div className="demo-credentials__row">
              <div>
                <dt>Email</dt>
                <dd className="demo-credentials__value">{publicDemoManagerEmail}</dd>
              </div>
              <button className="signup-button signup-button--secondary demo-credentials__copy" type="button" onClick={() => copyDemoCredential('Email', publicDemoManagerEmail)}>
                Copy demo email
              </button>
            </div>
            <div className="demo-credentials__row">
              <div>
                <dt>Password</dt>
                <dd className="demo-credentials__value">{publicDemoManagerPassword}</dd>
              </div>
              <button className="signup-button signup-button--secondary demo-credentials__copy" type="button" onClick={() => copyDemoCredential('Password', publicDemoManagerPassword)}>
                Copy demo password
              </button>
            </div>
          </dl>
          <p className="demo-credentials__copy-status" role="status" aria-live="polite">{demoCopyStatus}</p>
        </section>
        <p className="signup-panel__footer">Need an account? <Link to="/signup">Create an account</Link>. <Link to="/">Project home</Link></p>
      </section>
    </AuthLayout>
  )
}
